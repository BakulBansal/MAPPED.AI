"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, CalendarClock, FileText, Mail, MessageCircle, Plus, Search, Send, Trash2, UsersRound } from "lucide-react";
import { startups } from "@/lib/startups";
import {
  getOutreachSnapshot,
  getServerOutreachSnapshot,
  parseOutreach,
  subscribeOutreach,
  writeOutreach,
  type OutreachItem,
  type OutreachStatus,
} from "@/lib/storage";

const statuses: OutreachStatus[] = ["Draft", "Ready to Send", "Test Sent", "Replied", "No Response"];
const founderNames = new Map(startups.map((startup) => [startup.id, startup.founderName]));

export default function TrackerPage() {
  const snapshot = useSyncExternalStore(subscribeOutreach, getOutreachSnapshot, getServerOutreachSnapshot);
  const items = parseOutreach(snapshot);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All statuses");
  const [message, setMessage] = useState("");
  const discoveredCount = new Set(items.map((item) => item.startupId)).size;
  const emailCount = items.filter((item) => item.draft.trim()).length;
  const draftCount = items.filter((item) => item.status === "Draft" && item.draft.trim()).length;
  const testSentCount = items.filter((item) => item.status === "Test Sent").length;
  const replyCount = items.filter((item) => item.status === "Replied").length;

  const filtered = useMemo(() => items
    .filter((item) => (
      `${item.startupName} ${getFounderName(item)} ${item.subject} ${item.draft} ${item.status}`.toLowerCase().includes(query.trim().toLowerCase()) &&
      (statusFilter === "All statuses" || item.status === statusFilter)
    ))
    .sort((a, b) => timestamp(b.updatedAt) - timestamp(a.updatedAt)),
  [items, query, statusFilter]);

  function updateItem(id: string, changes: Partial<OutreachItem>) {
    try {
      writeOutreach(items.map((item) => item.id === id
        ? { ...item, ...changes, updatedAt: new Date().toISOString() }
        : item));
      setMessage("");
    } catch {
      setMessage("Your tracker change could not be saved in local storage.");
    }
  }

  function removeItem(id: string) {
    try {
      writeOutreach(items.filter((item) => item.id !== id));
      setMessage("");
    } catch {
      setMessage("This startup could not be removed from local storage.");
    }
  }

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Your relationship pipeline</p><h1>Outreach tracker</h1><p className="page-subtitle">Track founders, email drafts, statuses, and follow-up dates in this browser.</p></div>
        <Link href="/discover" className="primary-button"><Plus size={16} /> Add a startup</Link>
      </div>
      <div className="stat-grid stat-grid-five tracker-stat-grid" style={{ marginTop: 18 }}>
        <MiniStat label="Startups discovered" value={discoveredCount} icon={<UsersRound size={17} />} />
        <MiniStat label="Emails generated" value={emailCount} icon={<Mail size={17} />} />
        <MiniStat label="Drafts" value={draftCount} icon={<FileText size={17} />} />
        <MiniStat label="Test emails" value={testSentCount} icon={<Send size={17} />} />
        <MiniStat label="Replies" value={replyCount} icon={<MessageCircle size={17} />} />
      </div>
      <div className="tracker-note"><CalendarClock size={15} /> “Test Sent” is a manual status only; OutreachIQ never sends email.</div>
      <div className="tracker-toolbar">
        <label className="input-wrap" style={{ flex: "1 1 220px" }}><Search size={16} /><input aria-label="Search startups, founders, or subjects" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search startups, founders, or subjects..." /></label>
        <select className="select-control" aria-label="Filter by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option>All statuses</option>{statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
        <span className="page-subtitle">{filtered.length} {filtered.length === 1 ? "startup" : "startups"}</span>
      </div>
      {message && <p className="tracker-error" role="alert">{message}</p>}
      <div className="tracker-table-wrap">
        {filtered.length ? (
          <table className="tracker-table">
            <thead><tr><th>Startup</th><th>Founder</th><th>Email subject</th><th>Date created</th><th>Status</th><th>Follow-up date</th><th>Actions</th></tr></thead>
            <tbody>{filtered.map((item) => {
              const founderName = getFounderName(item);
              return (
                <tr key={item.id}>
                  <td><Link href={`/startups/${item.startupId}`} className="startup-info"><span className="startup-logo" style={{ width: 34, height: 34, flexBasis: 34, background: "#f2efff", color: "#6a5be7" }}>{item.startupName[0]}</span><span><strong>{item.startupName}</strong></span></Link></td>
                  <td>{founderName}</td>
                  <td><span className="subject-cell">{item.subject || "No subject added"}{item.draft && item.status === "Draft" && <small>Saved draft</small>}</span></td>
                  <td>{formatDate(item.createdAt)}</td>
                  <td><span className={`status-pill ${item.status.toLowerCase().replaceAll(" ", "-")}`}><select className="status-select" aria-label={`Status for ${item.startupName}`} value={item.status} onChange={(event) => { if (isOutreachStatus(event.target.value)) updateItem(item.id, { status: event.target.value }); }}>{statuses.map((status) => <option key={status}>{status}</option>)}</select></span></td>
                  <td><input className="follow-up-date" type="date" aria-label={`Follow-up date for ${item.startupName}`} value={item.followUpDate} onChange={(event) => updateItem(item.id, { followUpDate: event.target.value })} /></td>
                  <td><div className="row-actions"><Link href={`/generator?startup=${item.startupId}`} className="table-icon-button" aria-label={`Write email to ${item.startupName}`}><Mail size={16} /></Link><Link href={`/startups/${item.startupId}`} className="table-icon-button" aria-label={`View ${item.startupName}`}><ArrowUpRight size={16} /></Link><button className="table-icon-button" aria-label={`Remove ${item.startupName}`} onClick={() => removeItem(item.id)}><Trash2 size={16} /></button></div></td>
                </tr>
              );
            })}</tbody>
          </table>
        ) : (
          <div className="tracker-empty"><span className="stat-icon violet" style={{ margin: "0 auto" }}><Mail size={18} /></span><strong>{items.length ? "No matching outreach" : "Your pipeline starts here"}</strong><p>{items.length ? "Try changing the search or status filter." : "Track a startup to organize its founder, email subject, status, and follow-up date."}</p>{items.length === 0 && <Link href="/discover" className="primary-button"><Plus size={15} /> Discover startups</Link>}</div>
        )}
      </div>
    </>
  );
}

function isOutreachStatus(status: string): status is OutreachStatus {
  return statuses.some((candidate) => candidate === status);
}

function getFounderName(item: OutreachItem) {
  return item.founderName || founderNames.get(item.startupId) || "Founder not listed";
}

function timestamp(value: string) {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatDate(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function MiniStat({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return <article className="stat-card tracker-mini-stat"><div className="stat-label"><span>{label}</span><span className="stat-icon violet">{icon}</span></div><div className="stat-value"><strong>{value}</strong></div></article>;
}
