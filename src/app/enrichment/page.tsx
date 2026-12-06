"use client";

import { ChangeEvent, FormEvent, useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Building2,
  Download,
  LogOut,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Upload,
} from "lucide-react";

type CompanyInput = {
  name?: string;
  website?: string;
  domain?: string;
  industry?: string;
  country?: string;
  founder_name?: string;
};

type Lead = {
  id: string;
  company: string;
  domain: string | null;
  website: string | null;
  industry: string | null;
  country: string | null;
  name: string;
  title: string | null;
  lead_source: string;
  founder: boolean;
  email: string | null;
  email_source: string | null;
  provenance: string | null;
  confidence_score: number | null;
  verification_status: string;
  discovered_at: string;
};

type Job = {
  job_id: string;
  status: string;
  total: number;
  processed: number;
  error?: string | null;
};

type ApiConfig = {
  mock_mode: boolean;
  hunter_configured: boolean;
  clay_configured: boolean;
};

const API_URL = (process.env.NEXT_PUBLIC_ENRICHMENT_API_URL || "http://localhost:8000").replace(/\/$/, "");
const TOKEN_EVENT = "outreachiq-enrichment-token-change";
const TOKEN_KEY = "outreachiq-enrichment-token";
const emptyCompany: CompanyInput = { name: "", website: "", domain: "", industry: "", country: "", founder_name: "" };

function subscribeToToken(callback: () => void) {
  window.addEventListener(TOKEN_EVENT, callback);
  return () => window.removeEventListener(TOKEN_EVENT, callback);
}

function getTokenSnapshot() {
  return window.sessionStorage.getItem(TOKEN_KEY) || "";
}

function getServerTokenSnapshot() {
  return "";
}

async function request<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null;
    throw new Error(body?.detail || `Request failed (${response.status})`);
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}

function parseCsv(text: string): CompanyInput[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const input = text.replace(/^\uFEFF/, "");
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (quoted) {
      if (char === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field.trim());
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && input[index + 1] === "\n") index += 1;
      row.push(field.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (quoted) throw new Error("CSV contains an unclosed quoted field.");
  row.push(field.trim());
  if (row.some(Boolean)) rows.push(row);
  if (rows.length < 2) throw new Error("CSV must include a header row and at least one company.");

  const headers = rows[0].map((header) => header.toLowerCase().replace(/[\s_-]+/g, ""));
  const column = (...names: string[]) => headers.findIndex((header) => names.includes(header));
  const fields = {
    name: column("company", "companyname", "name"),
    website: column("website", "companywebsite", "url"),
    domain: column("domain", "companydomain"),
    industry: column("industry"),
    country: column("country"),
    founder_name: column("founder", "foundername", "personname"),
  };
  const companies = rows.slice(1).map((cells) => Object.fromEntries(
    Object.entries(fields).flatMap(([key, position]) => {
      const value = position >= 0 ? cells[position]?.trim() : "";
      return value ? [[key, value]] : [];
    }),
  ) as CompanyInput).filter((company) =>
    company.name || company.domain || company.website || company.founder_name || company.industry || company.country,
  );
  if (!companies.length) throw new Error("No usable company, founder, industry, or country rows were found.");
  if (companies.length > 100) throw new Error("A bulk job can contain at most 100 records.");
  return companies;
}

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export default function EnrichmentPage() {
  const token = useSyncExternalStore(subscribeToToken, getTokenSnapshot, getServerTokenSnapshot);
  const [tokenInput, setTokenInput] = useState("");
  const [config, setConfig] = useState<ApiConfig | null>(null);
  const [draft, setDraft] = useState<CompanyInput>(emptyCompany);
  const [batch, setBatch] = useState<CompanyInput[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [job, setJob] = useState<Job | null>(null);
  const [query, setQuery] = useState("");
  const [verificationFilter, setVerificationFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadLeads = useCallback(async (apiToken: string) => {
    const rows = await request<Lead[]>(apiToken, "/api/leads");
    setLeads(rows);
  }, []);

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([
      request<ApiConfig>(token, "/api/config"),
      request<Lead[]>(token, "/api/leads"),
    ]).then(([nextConfig, nextLeads]) => {
      if (active) {
        setConfig(nextConfig);
        setLeads(nextLeads);
        setError("");
      }
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Could not connect to the enrichment API.");
    });
    return () => { active = false; };
  }, [token]);

  useEffect(() => {
    const jobId = job?.job_id;
    if (!token || !jobId || !["queued", "running"].includes(job?.status || "")) return;
    let active = true;
    let polling = false;
    const poll = async () => {
      if (polling) return;
      polling = true;
      try {
        const nextJob = await request<Job>(token, `/api/jobs/${jobId}`);
        if (!active) return;
        setJob(nextJob);
        if (!["queued", "running"].includes(nextJob.status)) {
          window.clearInterval(timer);
          await loadLeads(token);
        }
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : "Could not refresh job status.");
      } finally {
        polling = false;
      }
    };
    const timer = window.setInterval(() => { void poll(); }, 2000);
    void poll();
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [job?.job_id, job?.status, loadLeads, token]);

  const filteredLeads = useMemo(() => leads.filter((lead) => {
    const text = `${lead.company} ${lead.domain || ""} ${lead.name} ${lead.title || ""} ${lead.email || ""}`.toLowerCase();
    return text.includes(query.trim().toLowerCase()) &&
      (verificationFilter === "all" || lead.verification_status === verificationFilter);
  }), [leads, query, verificationFilter]);

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextToken = tokenInput.trim();
    if (!nextToken) return;
    setBusy(true);
    setError("");
    try {
      const nextConfig = await request<ApiConfig>(nextToken, "/api/config");
      window.sessionStorage.setItem(TOKEN_KEY, nextToken);
      window.dispatchEvent(new Event(TOKEN_EVENT));
      setConfig(nextConfig);
      await loadLeads(nextToken);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not connect.");
    } finally {
      setBusy(false);
    }
  }

  function disconnect() {
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.dispatchEvent(new Event(TOKEN_EVENT));
    setConfig(null);
    setLeads([]);
    setJob(null);
  }

  function addCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (batch.length >= 100) {
      setError("A bulk job can contain at most 100 records.");
      return;
    }
    if (!draft.name && !draft.domain && !draft.website && !draft.founder_name && !draft.industry && !draft.country) {
      setError("Enter a company, founder, industry, or country search value.");
      return;
    }
    setBatch((current) => [...current, draft]);
    setDraft(emptyCompany);
    setError("");
  }

  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("CSV files must be 2 MB or smaller.");
      const companies = parseCsv(await file.text());
      setBatch(companies);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not read the CSV file.");
    } finally {
      event.target.value = "";
    }
  }

  async function startEnrichment() {
    if (!token || !batch.length) return;
    setBusy(true);
    setError("");
    try {
      const created = await request<Job>(token, "/api/jobs", {
        method: "POST",
        body: JSON.stringify({ companies: batch }),
      });
      setJob({ ...created, processed: 0 });
      setBatch([]);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not start enrichment.");
    } finally {
      setBusy(false);
    }
  }

  function exportLeads() {
    const headers = ["Company", "Domain", "Name", "Title", "Founder", "Email", "Source", "Provenance", "Confidence", "Verification status", "Discovered at"];
    const body = filteredLeads.map((lead) => [
      lead.company, lead.domain, lead.name, lead.title, lead.founder ? "Yes" : "No",
      lead.email, lead.email_source, lead.provenance, lead.confidence_score,
      lead.verification_status, lead.discovered_at,
    ].map(csvCell).join(","));
    const blob = new Blob([[headers.map(csvCell).join(","), ...body].join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "outreachiq-enriched-leads.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  if (!token) {
    return (
      <section className="enrichment-connect surface-card">
        <div className="enrichment-icon"><ShieldCheck size={23} /></div>
        <p className="eyebrow">Private workspace</p>
        <h1>Connect to enrichment</h1>
        <p className="page-subtitle">Enter the workspace access token configured for your FastAPI service. Provider API keys stay on the server.</p>
        <form className="enrichment-connect-form" onSubmit={connect}>
          <label className="form-field"><span>Workspace access token</span><input type="password" autoComplete="current-password" value={tokenInput} onChange={(event) => setTokenInput(event.target.value)} required /></label>
          <button className="primary-button" disabled={busy}>{busy ? "Connecting..." : "Connect workspace"}</button>
        </form>
        {error && <p className="profile-error" role="alert">{error}</p>}
      </section>
    );
  }

  return (
    <>
      <div className="page-heading enrichment-heading">
        <div>
          <p className="eyebrow">Public professional information</p>
          <h1>Company &amp; founder enrichment</h1>
          <p className="page-subtitle">Discover company domains, identify founder contacts, find work emails, and verify each address.</p>
        </div>
        <button className="secondary-button" onClick={disconnect}><LogOut size={15} /> Disconnect</button>
      </div>

      <div className="enrichment-provider-strip" role="status">
        <span className={config?.mock_mode ? "provider-indicator mock" : "provider-indicator"} />
        <span>{config?.mock_mode ? "Mock mode — sample values are marked unverified" : "Live provider mode"}</span>
        <span>Hunter {config?.mock_mode ? "mock" : config?.hunter_configured ? "connected" : "not configured"}</span>
        <span>Clay {config?.mock_mode ? "mock" : config?.clay_configured ? "connected" : "not configured"}</span>
      </div>

      <section className="surface-card enrichment-form-card">
        <div className="enrichment-section-heading">
          <div><Building2 size={17} /><div><h2>Search companies and founders</h2><p>Add records individually or upload a CSV for batch enrichment (up to 100). Industry or country can be used as standalone search filters.</p></div></div>
          <label className="secondary-button enrichment-upload">
            <Upload size={15} /> Import CSV
            <input type="file" accept=".csv,text/csv" onChange={importCsv} />
          </label>
        </div>
        <form className="enrichment-input-grid" onSubmit={addCompany}>
          <label className="form-field"><span>Company name</span><input value={draft.name || ""} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Acme Inc." /></label>
          <label className="form-field"><span>Company website</span><input value={draft.website || ""} onChange={(event) => setDraft({ ...draft, website: event.target.value })} placeholder="https://example.com" /></label>
          <label className="form-field"><span>Company domain</span><input value={draft.domain || ""} onChange={(event) => setDraft({ ...draft, domain: event.target.value })} placeholder="example.com" /></label>
          <label className="form-field"><span>Founder name</span><input value={draft.founder_name || ""} onChange={(event) => setDraft({ ...draft, founder_name: event.target.value })} placeholder="Optional" /></label>
          <label className="form-field"><span>Industry</span><input value={draft.industry || ""} onChange={(event) => setDraft({ ...draft, industry: event.target.value })} placeholder="Software" /></label>
          <label className="form-field"><span>Country (ISO code)</span><input value={draft.country || ""} onChange={(event) => setDraft({ ...draft, country: event.target.value })} placeholder="US" maxLength={2} /></label>
          <button className="secondary-button enrichment-add-button" type="submit"><Plus size={15} /> Add to batch</button>
        </form>
        {batch.length > 0 && (
          <div className="enrichment-batch-row">
            <span><strong>{batch.length}</strong> record{batch.length === 1 ? "" : "s"} ready</span>
            <button className="quiet-button" onClick={() => setBatch([])}>Clear batch</button>
            <button className="primary-button" onClick={startEnrichment} disabled={busy}>{busy ? "Starting..." : "Enrich batch"}</button>
          </div>
        )}
      </section>

      {job && (
        <section className="enrichment-job panel" aria-live="polite">
          <div><strong>Enrichment job</strong><span>{job.status.replaceAll("_", " ")}</span></div>
          <progress value={job.processed} max={Math.max(job.total, 1)} />
          <small>{job.processed} / {job.total} companies processed</small>
          {job.error && <p className="profile-error">{job.error}</p>}
        </section>
      )}

      {error && <p className="profile-error" role="alert">{error}</p>}

      <section className="enrichment-results">
        <div className="enrichment-results-heading">
          <div><p className="eyebrow">Saved to PostgreSQL</p><h2>Enriched leads <span>{filteredLeads.length}</span></h2></div>
          <button className="secondary-button" onClick={exportLeads} disabled={!filteredLeads.length}><Download size={15} /> Export CSV</button>
        </div>
        <div className="tracker-toolbar enrichment-toolbar">
          <label className="input-wrap"><Search size={15} /><input aria-label="Search leads" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search companies, founders, or emails..." /></label>
          <select className="select-control" aria-label="Filter by verification status" value={verificationFilter} onChange={(event) => setVerificationFilter(event.target.value)}>
            <option value="all">All verification statuses</option>
            <option value="valid">Valid</option>
            <option value="accept_all">Accept-all</option>
            <option value="invalid">Invalid</option>
            <option value="unknown">Unknown</option>
            <option value="unverified">Unverified</option>
            <option value="mocked">Mocked</option>
          </select>
        </div>
        <div className="tracker-table-wrap">
          <table className="tracker-table enrichment-table">
            <thead><tr><th>Company</th><th>Founder / lead</th><th>Professional email</th><th>Confidence</th><th>Verification</th><th>Source</th></tr></thead>
            <tbody>
              {filteredLeads.map((lead) => (
                <tr key={lead.id}>
                  <td><strong>{lead.company}</strong><small>{lead.domain || "Domain not found"}</small></td>
                  <td><strong>{lead.name}</strong><small>{lead.title || "Title unavailable"}{lead.founder ? " · Founder" : ""}</small></td>
                  <td>{lead.email || <span className="enrichment-muted">Not found</span>}</td>
                  <td>{lead.confidence_score == null ? "—" : <span className="enrichment-confidence">{lead.confidence_score}%</span>}</td>
                  <td><span className={`enrichment-verification ${lead.verification_status}`} >
                    {lead.verification_status === "valid" ? <ShieldCheck size={13} /> : <ShieldAlert size={13} />}
                    {lead.verification_status.replaceAll("_", " ")}
                  </span></td>
                  <td>{lead.email_source || lead.lead_source}{lead.provenance ? <small>{lead.provenance}</small> : null}</td>
                </tr>
              ))}
              {!filteredLeads.length && <tr><td colSpan={6} className="enrichment-empty">No enriched leads match this search yet. Add a company above to get started.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="enrichment-disclaimer">Only emails returned by a provider are stored. “Valid” is shown only after a live Hunter verification; mock results are never marked verified.</p>
      </section>
    </>
  );
}
