import os
import unittest
from uuid import uuid4
from types import SimpleNamespace

os.environ.setdefault("APP_API_TOKEN", "unit-test-token-with-at-least-thirty-two-characters")

from backend.clay_service import ClayService
from backend.company_discovery import discover_companies, normalize_domain
from backend.email_enrichment import _store_contact
from backend.hunter_service import HunterService
from backend.models import EmailAddress, VerificationResult
from backend.provider_utils import ProviderError
from backend.schemas import CompanyInput


class FakeSession:
    def __init__(self):
        self.added = []

    async def scalar(self, _query):
        return None

    def add(self, instance):
        self.added.append(instance)

    async def flush(self):
        for instance in self.added:
            if hasattr(instance, "id") and instance.id is None:
                instance.id = str(uuid4())


class HunterPrivacyBlocked:
    settings = SimpleNamespace(mock_mode=False)

    async def verify_email(self, _email, _session):
        raise ProviderError("hunter", "Address cannot be processed", 451)


class HunterCompanySearch:
    async def discover(self, company_name, industry, country, _session):
        self.criteria = (company_name, industry, country)
        return {"data": [
            {"organization": "Example Software", "domain": "example-software.com"},
            {"organization": "Another Software", "domain": "another-software.com"},
        ]}


class EnrichmentTests(unittest.IsolatedAsyncioTestCase):
    def test_domain_normalization_accepts_website_urls(self):
        self.assertEqual(normalize_domain("https://WWW.Example.com/about"), "example.com")

    def test_industry_and_country_are_valid_standalone_searches(self):
        self.assertEqual(CompanyInput(industry="Software").industry, "Software")
        self.assertEqual(CompanyInput(country="US").country, "US")

    async def test_industry_search_returns_all_discovered_companies(self):
        hunter = HunterCompanySearch()
        companies = await discover_companies(
            {"industry": "Software", "country": "US"},
            {},
            hunter,
            None,
        )
        self.assertEqual(
            [company["domain"] for company in companies],
            ["example-software.com", "another-software.com"],
        )
        self.assertEqual(hunter.criteria, (None, "Software", "US"))

    async def test_mock_clay_resolves_founder_only_input(self):
        clay = ClayService()
        clay.settings.mock_mode = True
        results = await clay.enrich_batch([{"founder_name": "Jane Founder"}])
        self.assertEqual(results["0"]["company_domain"], "mock-company.example.invalid")
        companies = await discover_companies(
            {"founder_name": "Jane Founder"},
            results["0"],
            HunterCompanySearch(),
            None,
        )
        self.assertEqual(companies[0]["domain"], "mock-company.example.invalid")
        self.assertEqual(companies[0]["source"], "clay")
        await clay.close()

    async def test_mocked_inferred_email_is_never_marked_verified(self):
        hunter = HunterService()
        hunter.settings.mock_mode = True
        session = FakeSession()
        company = type("CompanyRef", (), {"id": "company-id"})()

        await _store_contact(
            session,
            company,
            {
                "email": "jane@example.invalid",
                "full_name": "Jane Founder",
                "position": "Founder",
                "provenance": "inferred",
                "confidence": 82,
            },
            "hunter",
            hunter,
            {"jane founder"},
        )
        email = next(item for item in session.added if isinstance(item, EmailAddress))
        verification = next(item for item in session.added if isinstance(item, VerificationResult))
        self.assertEqual(email.provenance, "inferred")
        self.assertEqual(email.confidence_score, 82)
        self.assertEqual(email.verification_status, "mocked")
        self.assertEqual(verification.status, "mocked")
        await hunter.close()

    async def test_privacy_blocked_address_is_not_persisted(self):
        session = FakeSession()
        company = type("CompanyRef", (), {"id": "company-id"})()

        await _store_contact(
            session,
            company,
            {"email": "restricted@example.com", "full_name": "Restricted Person"},
            "hunter",
            HunterPrivacyBlocked(),
            set(),
        )
        self.assertEqual(session.added, [])
