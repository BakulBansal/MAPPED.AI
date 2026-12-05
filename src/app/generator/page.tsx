"use client";

import Link from "next/link";
import { Suspense, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Check, Copy, Mail, RefreshCw, Save, Sparkles } from "lucide-react";
import {
  getOutreachSnapshot,
  getProfileSnapshot,
  getServerOutreachSnapshot,
  getServerProfileSnapshot,
  parseOutreach,
  parseProfile,
  subscribeOutreach,
  subscribeProfile,
  writeOutreach,
} from "@/lib/storage";
import { countEmailWords, generateGroundedEmail } from "@/lib/email";
import { matchStartup } from "@/lib/matching";
import { startups } from "@/lib/startups";

export default function GeneratorPage() {
  return <Suspense fallback={<div className="empty-state">Loading email writer…</div>}><GeneratorContent /></Suspense>;
}

function GeneratorContent() {
  const searchParams = useSearchParams();
  const initialId = startups.some((item) => item.id === searchParams.get("startup")) ? searchParams.get("startup")! : "";
  const [startupId, setStartupId] = useState(initialId);
  const [editedDraft, setEditedDraft] = useState<{ startupId: string; subject: string; body: string } | null>(null);
  const [generation, setGeneration] = useState(0);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const profileSnapshot = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const outreachSnapshot = useSyncExternalStore(subscribeOutreach, getOutreachSnapshot, getServerOutreachSnapshot);
  const profile = useMemo(() => parseProfile(profileSnapshot), [profileSnapshot]);
  const startup = useMemo(() => startups.find((item) => item.id === startupId), [startupId]);
  const match = useMemo(() => startup ? matchStartup(profile, startup) : undefined, [profile, startup]);
  const savedDraft = useMemo(
    () => parseOutreach(outreachSnapshot).find((item) => item.startupId === startupId && item.draft),
    [outreachSnapshot, startupId],
  );
  const currentDraft = editedDraft?.startupId === startupId
    ? editedDraft
    : { startupId, subject: savedDraft?.subject ?? "", body: savedDraft?.draft ?? "" };
  const subject = currentDraft.subject;
  const draft = currentDraft.body;
  const wordCount = countEmailWords(`${subject} ${draft}`);
  const withinWordLimit = wordCount <= 120;

  function generateEmail(nextGeneration = generation) {
    if (!startup || !match) {
      setMessage("Choose a startup to personalize your draft.");
      return;
    }
    if (!profile.name.trim()) {
      setMessage("Add your name to your profile before generating a grounded introduction.");
      return;
    }
    if (match.reasons.length === 0) {
      setMessage("No genuine profile overlap was found. Add relevant skills, interests, projects, experience, or preferred locations first.");
      return;
    }
    if (match.commonSkills.length === 0 && match.projectMatches.length === 0 && match.experienceMatches.length === 0) {
      setMessage("Add at least one matching skill, project, or experience so the email can cite real relevant work.");
      return;
    }

    const generated = generateGroundedEmail(profile, startup, match, nextGeneration);
    if (!generated) {
      setMessage("A grounded email could not be generated. Check your profile details and match evidence.");
      return;
    }
    if (generated.wordCount > 120) {
      setMessage("This profile contains too much text to produce a draft under 120 words. Shorten your name or role in your profile and try again.");
      return;
    }
    setEditedDraft({ startupId: startup.id, subject: generated.subject, body: generated.body });
    setGeneration(nextGeneration);
    setCopied(false);
    setMessage("");
  }

  async function copyDraft() {
    if (!draft || !withinWordLimit) {
      setMessage("Keep the subject and email to 120 words or fewer before copying.");
      return;
    }
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${draft}`);
      setCopied(true);
      setMessage("Email copied to clipboard.");
    } catch {
      setMessage("Clipboard access was unavailable. Select and copy the draft instead.");
    }
  }

  function saveDraft() {
    if (!startup || !subject.trim() || !draft.trim() || !withinWordLimit) {
      setMessage("Add a subject and email of 120 words or fewer before saving.");
      return;
    }
    try {
      const items = parseOutreach(getOutreachSnapshot());
      const existing = items.find((item) => item.startupId === startup.id);
      const now = new Date().toISOString();
      const next = {
        id: existing?.id ?? crypto.randomUUID(),
        startupId: startup.id,
        startupName: startup.name,
        founderName: startup.founderName,
        subject: subject.trim(),
        email: "",
        draft: draft.trim(),
        status: existing?.status ?? "Draft",
        createdAt: existing?.createdAt || now,
        followUpDate: existing?.followUpDate ?? "",
        updatedAt: now,
      };
      writeOutreach(existing
        ? items.map((item) => item.startupId === startup.id ? next : item)
        : [next, ...items]);
      setMessage("Draft saved to your outreach tracker. No email was sent.");
    } catch {
      setMessage("Your draft could not be saved in this browser. Check local storage and try again.");
    }
  }

  const canGenerate = Boolean(startup && match);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Thoughtful by design</p><h1>Email generator</h1><p className="page-subtitle">Create a profile-grounded introduction. Review and edit it yourself—nothing is sent.</p></div>
      </div>
      <div className="generator-grid">
        <section className="panel generator-card">
          <div className="panel-heading" style={{ marginBottom: 16 }}><span className="stat-icon violet"><Sparkles size={15} /></span><div><h2>Build a genuine connection</h2><p className="page-subtitle" style={{ marginTop: 4 }}>Only facts from your profile and the startup record are used.</p></div></div>
          <div className="form-grid">
            <Field label="Startup and founder">
            <select value={startupId} onChange={(event) => { setStartupId(event.target.value); setGeneration(0); setCopied(false); setMessage(""); }}>
                <option value="">Choose a startup</option>
                {startups.map((item) => <option value={item.id} key={item.id}>{item.name} · {item.founderName}</option>)}
              </select>
            </Field>
          </div>
          {startup && match && (
            <div className="generator-match-summary">
              <div><strong>{match.score}% profile match</strong><span>{startup.founderName} · {startup.founderRole}</span></div>
              <p>{match.reasons.length === 0
                ? "No profile overlap found yet. Add relevant details to generate a genuine, grounded email."
                : match.commonSkills.length === 0 && match.projectMatches.length === 0 && match.experienceMatches.length === 0
                  ? `${match.reasons.join(" ")} Add a matching skill, project, or experience to ground the email in relevant work.`
                  : match.reasons.join(" ")}</p>
              {(match.reasons.length === 0 || (match.commonSkills.length === 0 && match.projectMatches.length === 0 && match.experienceMatches.length === 0)) && <Link href="/profile" className="text-link">Update your profile <ArrowRight size={12} /></Link>}
            </div>
          )}
          <div className="form-actions"><span className="saved-note" style={{ color: "#9096a5" }}><Sparkles size={13} /> Deterministic · no invented connections</span><button className="primary-button" onClick={() => generateEmail()} disabled={!canGenerate}><Sparkles size={14} /> Generate email</button></div>
          {message && <p className="page-subtitle" role="status" style={{ marginTop: 10, color: /could not|unavailable|no genuine|add your name|add at least one|too much text|120 words|add a subject/i.test(message) ? "#b45345" : "#21865f" }}>{message}</p>}
        </section>
        <section className="generator-output">
          {draft ? (
            <>
              <div className="output-header"><strong>{savedDraft?.draft === draft && savedDraft.subject === subject ? "Saved draft · editable" : "Your editable draft"}</strong><div className="output-actions"><button className="quiet-button" onClick={() => generateEmail((generation + 1) % 3)}><RefreshCw size={12} /> Regenerate</button><button className="quiet-button" onClick={copyDraft} disabled={!withinWordLimit}>{copied ? <Check size={12} /> : <Copy size={12} />}{copied ? "Copied" : "Copy"}</button></div></div>
              <div className="output-editor">
                <Field label="Subject"><input value={subject} onChange={(event) => { setEditedDraft({ ...currentDraft, subject: event.target.value }); setCopied(false); }} maxLength={180} /></Field>
                <Field label="Email"><textarea value={draft} onChange={(event) => { setEditedDraft({ ...currentDraft, body: event.target.value }); setCopied(false); }} maxLength={5000} /></Field>
                <div className={`word-count ${withinWordLimit ? "" : "over-limit"}`} aria-live="polite">{wordCount} / 120 words</div>
              </div>
              <div className="output-footer"><span><Sparkles size={11} style={{ verticalAlign: "-2px" }} /> Draft only · nothing is sent</span><button className="text-link" onClick={saveDraft} disabled={!withinWordLimit}><Save size={12} /> Save as draft</button></div>
            </>
          ) : (
            <div className="generator-empty"><div><span className="empty-icon"><Mail size={20} /></span><strong>Your email will appear here</strong><p>Choose a startup with a real overlap in your profile to create a grounded introduction.</p></div></div>
          )}
        </section>
      </div>
      <div className="signal-strip" style={{ marginTop: 16 }}>
        <div className="signal-left"><span className="signal-icon"><Sparkles size={16} /></span><div><strong>Good outreach starts with a real connection</strong><p>Review and edit your draft. OutreachIQ never sends email.</p></div></div>
        <Link href="/profile" className="text-link">Edit your profile <ArrowRight size={13} /></Link>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="form-field"><span>{label}</span>{children}</label>;
}
