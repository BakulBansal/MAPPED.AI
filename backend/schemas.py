from pydantic import BaseModel, Field, HttpUrl, model_validator


class CompanyInput(BaseModel):
    name: str | None = Field(default=None, max_length=255)
    website: HttpUrl | None = None
    domain: str | None = Field(default=None, max_length=253)
    industry: str | None = Field(default=None, max_length=255)
    country: str | None = Field(default=None, max_length=100)
    founder_name: str | None = Field(default=None, max_length=255)

    @model_validator(mode="after")
    def require_company_or_founder(self):
        if not any((
            self.name,
            self.domain,
            self.website,
            self.founder_name,
            self.industry,
            self.country,
        )):
            raise ValueError("Provide a company, founder, industry, or country search value")
        return self


class EnrichmentRequest(BaseModel):
    companies: list[CompanyInput] = Field(min_length=1, max_length=100)


class JobCreated(BaseModel):
    job_id: str
    status: str
    total: int

