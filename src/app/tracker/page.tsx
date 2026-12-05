"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, Mail, Plus, Search, ShieldAlert, Trash2 } from "lucide-react";
import { getOutreachSnapshot, getServerOutreachSnapshot, parseOutreach, subscribeOutreach, writeOutreach, type OutreachStatus } from "@/lib/storage";

const statuses: OutreachStatus[] = ["Draft", "Sent", "Replied", "Follow-up"];

export default function TrackerPage() {
  const snapshot = useSyncExternalStore(subscribeOutreach, getOutreachSnapshot, getServerOutreachSnapshot);
  const items = parseOutreach(snapshot);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");

  const filtered = useMemo(() => items.filter((item) => (
    `${item.startupName} ${item.subject} ${item.draft} ${item.email}`.toLowerCase().includes(query.toLowerCase()) &&
    (statusFilter === "All statuses" || item.status === statusFilter)
  )), [items, query, statusFilter]);

  function updateStatus(id: string, status: OutreachStatus) {
    const updated = items.map((item) => item.id === id ? { ...item, status, updatedAt: new Date().toISOString() } : item);
    writeOutreach(updated);
  }

  function removeItem(id: string) {
    const updated = items.filter((item) => item.id !== id);
    writeOutreach(updated);
  }

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Your relationship pipeline</p><h1>Outreach tracker</h1><p className="page-subtitle">Keep track of every introduction, follow-up, and new conversation.</p></div>
        <Link href="/discover" className="primary-button"><Plus size={14} /> Add a startup</Link>
      </div>
      <div className="stat-grid" style={{ marginTop: 18 }}>
        <MiniStat label="Total tracked" value={items.length} />
        <MiniStat label="Drafts" value={items.filter((item) => item.status === "Draft").length} />
        <MiniStat label="Sent" value={items.filter((item) => item.status === "Sent").length} />
        <MiniStat label="Replies" value={items.filter((item) => item.status === "Replied").length} />
      </div>
      <div className="tracker-toolbar">
        <label className="input-wrap" style={{ flex: "1 1 220px" }}><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search your outreach..." /></label>
        <select className="select-control" aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option>All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
        <span className="page-subtitle">{filtered.length} {filtered.length === 1 ? "conversation" : "conversations"}</span>
      </div>
      <div className="tracker-table-wrap">
        {filtered.length ? (
          <table className="tracker-table">
            <thead><tr><th>Startup</th><th>Founder contact</th><th>Last updated</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{filtered.map((item) => (
              <tr key={item.id}>
                <td><Link href={`/startups/${item.startupId}`} className="startup-info"><span className="startup-logo" style={{ width: 29, height: 29, flexBasis: 29, background: "#f2efff", color: "#6a5be7" }}>{item.startupName[0]}</span><span><strong>{item.startupName}</strong><small>{item.draft ? "Draft saved · " : ""}{item.subject}</small></span></Link></td>
                <td>{item.email || <span className="unverified-label"><ShieldAlert size={11} /> Not verified · use official site</span>}</td>
                <td>{new Date(item.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</td>
                <td><span className={`status-pill ${item.status.toLowerCase().replace(" ", "-")}`}><select className="status-select" aria-label={`Status for ${item.startupName}`} value={item.status} onChange={(event) => updateStatus(item.id, event.target.value as OutreachStatus)}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></span></td>
                <td><div className="row-actions"><Link href={`/generator?startup=${item.startupId}`} className="table-icon-button" aria-label={`Write email to ${item.startupName}`}><Mail size={14} /></Link><Link href={`/startups/${item.startupId}`} className="table-icon-button" aria-label={`View ${item.startupName}`}><ArrowUpRight size={14} /></Link><button className="table-icon-button" aria-label={`Remove ${item.startupName}`} onClick={() => removeItem(item.id)}><Trash2 size={14} /></button></div></td>
              </tr>
            ))}</tbody>
          </table>
        ) : (
          <div className="tracker-empty"><span className="stat-icon violet" style={{ margin: "0 auto" }}><Mail size={16} /></span><strong>{items.length ? "No matching outreach" : "Your pipeline starts here"}</strong><p>{items.length ? "Try changing the search or status filter." : "Save a startup to your tracker and keep every conversation organized."}</p>{items.length === 0 && <Link href="/discover" className="primary-button"><Plus size={13} /> Discover startups</Link>}</div>
        )}
      </div>
    </>
  );
}

function MiniStat({ label, value }: { label: string; value: number }) {
  return <article className="stat-card" style={{ minHeight: 85 }}><div className="stat-label">{label}</div><div className="stat-value"><strong>{value}</strong></div></article>;
}
