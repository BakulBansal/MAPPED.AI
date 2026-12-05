"use client";

import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Check, Copy, Mail, RefreshCw, Sparkles } from "lucide-react";
import startups from "@/data/startups.json";
import { defaultProfile, readProfile, readOutreach, writeOutreach, type UserProfile } from "@/lib/storage";

export default function GeneratorPage() {
  return <Suspense fallback={<div className="empty-state">Loading email writer…</div>}><GeneratorContent /></Suspense>;
}

function GeneratorContent() {
  const searchParams = useSearchParams();
  const initialId = startups.some((item) => item.id === searchParams.get("startup")) ? searchParams.get("startup")! : "";
  const [startupId, setStartupId] = useState(initialId);
  const [goal, setGoal] = useState("Explore a potential partnership and learn more about the team’s work.");
  const [tone, setTone] = useState("Warm & thoughtful");
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const startup = useMemo(() => startups.find((item) => item.id === startupId), [startupId]);

  function generateEmail() {
    if (!startup) {
      setMessage("Choose a startup to personalize your draft.");
      return;
    }
    let profile: UserProfile = defaultProfile;
    try { profile = readProfile(); } catch { setMessage("Could not load your profile. Please try again."); return; }
    const greeting = tone === "Warm & thoughtful" ? `Hi ${startup.name} team,` : `Hello ${startup.name} team,`;
    const closing = tone === "Confident & professional" ? "Best," : "Warmly,";
    const context = `I’m ${profile.name}, ${profile.role.toLowerCase()} at ${profile.company}. ${goal.trim()}`;
    const body = tone === "Direct & concise"
      ? `I’m reaching out because ${startup.name}’s work in ${startup.category.toLowerCase()} caught my attention. ${context}\n\nWould you be open to a 15-minute conversation next week?`
      : `I’ve been following ${startup.name} and was especially interested in how you’re ${startup.signal.toLowerCase()}. The work you’re doing in ${startup.category.toLowerCase()} really resonates with me.\n\n${context}\n\nWould you be open to a brief 15-minute conversation sometime next week? I’d love to learn more about what you’re building and see if there’s a way we can be helpful to one another.`;
    setDraft(`${greeting}\n\n${body}\n\n${closing}\n${profile.name}`);
    setMessage("");
    setCopied(false);
  }

  async function copyDraft() {
    if (!draft) return;
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      setMessage("Email copied to clipboard.");
    } catch {
      setMessage("Clipboard access was unavailable. Select and copy the draft instead.");
    }
  }

  function addToTracker() {
    if (!startup || !draft) return;
    const items = readOutreach();
    const existing = items.find((item) => item.startupId === startup.id);
    const next = {
      id: existing?.id ?? crypto.randomUUID(),
      startupId: startup.id,
      startupName: startup.name,
      subject: `Introduction to ${startup.name}`,
      email: startup.email,
      status: "Draft" as const,
      updatedAt: new Date().toISOString(),
    };
    writeOutreach(existing ? items.map((item) => item.startupId === startup.id ? next : item) : [next, ...items]);
    setMessage("Draft added to your outreach tracker.");
  }

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Thoughtful by design</p><h1>Email generator</h1><p className="page-subtitle">Create a personal first draft—no templates that sound like everyone else.</p></div>
      </div>
      <div className="generator-grid">
        <section className="panel generator-card">
          <div className="panel-heading" style={{ marginBottom: 16 }}><span className="stat-icon violet"><Sparkles size={15} /></span><div><h2>Tell us what you have in mind</h2><p className="page-subtitle" style={{ marginTop: 4 }}>A little context makes a much better introduction.</p></div></div>
          <div className="form-grid">
            <Field label="Who would you like to reach out to?">
              <select value={startupId} onChange={(event) => { setStartupId(event.target.value); setDraft(""); setMessage(""); }}>
                <option value="">Choose a startup</option>
                {startups.map((item) => <option value={item.id} key={item.id}>{item.name} · {item.category}</option>)}
              </select>
            </Field>
            <Field label="What are you hoping to achieve?">
              <textarea value={goal} onChange={(event) => setGoal(event.target.value)} />
            </Field>
            <Field label="Tone">
              <select value={tone} onChange={(event) => setTone(event.target.value)}>
                <option>Warm & thoughtful</option><option>Direct & concise</option><option>Confident & professional</option>
              </select>
            </Field>
          </div>
          <div className="form-actions"><span className="saved-note" style={{ color: "#9096a5" }}><Sparkles size={13} /> Personalized using your profile</span><button className="primary-button" onClick={generateEmail}><Sparkles size={14} /> Generate email</button></div>
          {message && <p className="page-subtitle" role="status" style={{ marginTop: 10, color: message.includes("unavailable") || message.includes("Could not") ? "#b45345" : "#21865f" }}>{message}</p>}
        </section>
        <section className="generator-output">
          {draft ? (
            <>
              <div className="output-header"><strong>Your first draft</strong><div className="output-actions"><button className="quiet-button" onClick={generateEmail}><RefreshCw size={12} /> Regenerate</button><button className="quiet-button" onClick={copyDraft}>{copied ? <Check size={12} /> : <Copy size={12} />}{copied ? "Copied" : "Copy"}</button></div></div>
              <div className="output-content">{draft}</div>
              <div className="output-footer"><span><Sparkles size={11} style={{ verticalAlign: "-2px" }} /> Your draft is ready for a human touch</span><button className="text-link" onClick={addToTracker}>Add to tracker <ArrowRight size={12} /></button></div>
            </>
          ) : (
            <div className="generator-empty"><div><span className="empty-icon"><Mail size={20} /></span><strong>Your email will appear here</strong><p>Choose a startup and add a little context to get a personal first draft.</p></div></div>
          )}
        </section>
      </div>
      <div className="signal-strip" style={{ marginTop: 16 }}>
        <div className="signal-left"><span className="signal-icon"><Sparkles size={16} /></span><div><strong>Good outreach starts with you</strong><p>We use local, editable templates. Always review your draft before sending.</p></div></div>
        <Link href="/profile" className="text-link">Edit your profile <ArrowRight size={13} /></Link>
      </div>
    </>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="form-field"><label>{label}</label>{children}</div>;
}
