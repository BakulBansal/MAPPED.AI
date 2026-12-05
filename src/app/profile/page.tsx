"use client";

import { useState, useSyncExternalStore } from "react";
import {
  Check,
  CheckCircle2,
  FileText,
  Link2,
  LoaderCircle,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import {
  getProfileSnapshot,
  getServerProfileSnapshot,
  parseProfile,
  subscribeProfile,
  type UserProfile,
  writeProfile,
} from "@/lib/storage";
import { extractResumeText, validateResumeText } from "@/lib/resume";

const MAX_RESUME_BYTES = 5 * 1024 * 1024;

export default function ProfilePage() {
  const snapshot = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const profile = parseProfile(snapshot);
  const [saved, setSaved] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [error, setError] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");

  function persist(nextProfile: UserProfile) {
    try {
      writeProfile(nextProfile);
      setSaved(false);
      setError("");
      return true;
    } catch {
      setError("Your changes could not be saved in this browser. Check local storage is available and try again.");
      return false;
    }
  }

  function update<K extends keyof UserProfile>(field: K, value: UserProfile[K]) {
    persist({ ...profile, [field]: value });
  }

  function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (profile.name.trim().length < 2) {
      setSaved(false);
      setError("Enter a name with at least two non-space characters.");
      return;
    }
    try {
      writeProfile({ ...profile, name: profile.name.trim() });
      setSaved(true);
      setError("");
    } catch {
      setSaved(false);
      setError("Your profile could not be saved. Check local storage is available and try again.");
    }
  }

  async function handleResumeUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setError("");
    setUploadMessage("");
    const extension = file.name.toLowerCase().split(".").pop();
    const supportedType = extension === "pdf" || extension === "txt"
      || file.type === "application/pdf" || file.type === "text/plain";
    if (!supportedType) {
      setError("Unsupported file type. Upload a PDF or TXT resume.");
      input.value = "";
      return;
    }
    if (file.size === 0) {
      setError("This file is empty. Choose a PDF or TXT resume with readable content.");
      input.value = "";
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      setError("Resume must be 5 MB or smaller.");
      input.value = "";
      return;
    }

    setIsExtracting(true);
    try {
      const text = validateResumeText(await extractResumeText(file));
      const stored = persist({
        ...profile,
        resume: {
          fileName: file.name,
          text,
          extractedAt: new Date().toISOString(),
        },
      });
      if (stored) setUploadMessage("Resume text extracted and saved to your profile.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The resume could not be read. Try another PDF or TXT file.");
    } finally {
      setIsExtracting(false);
      input.value = "";
    }
  }

  function removeResume() {
    update("resume", { fileName: "", text: "", extractedAt: "" });
    setUploadMessage("");
  }

  const completedSections = [
    profile.name.trim(),
    profile.education.trim(),
    profile.university.trim(),
    profile.skills.length > 0,
    profile.interests.length > 0,
    profile.preferredLocations.length > 0,
    profile.experience.trim(),
    profile.projects.trim(),
    profile.resume.text.trim(),
  ].filter(Boolean).length;
  const completeness = Math.round((completedSections / 9) * 100);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Your workspace</p><h1>My profile</h1><p className="page-subtitle">Build a richer profile to make every introduction feel personal.</p></div>
      </div>
      <div className="profile-layout">
        <section className="panel profile-card">
          <div className="profile-intro">
            <span className="profile-big-avatar">{getInitials(profile.name)}</span>
            <div><h2>Your professional profile</h2><p>Your information stays in this browser and helps personalize outreach.</p></div>
          </div>
          <form onSubmit={saveProfile}>
            <div className="profile-section-heading"><span>01</span><strong>About you</strong></div>
            <div className="form-grid">
              <Field label="Full name"><input required minLength={2} maxLength={100} value={profile.name} onChange={(event) => update("name", event.target.value)} placeholder="Your full name" autoComplete="name" /></Field>
              <Field label="Role"><input maxLength={100} value={profile.role} onChange={(event) => update("role", event.target.value)} placeholder="e.g. Founder" /></Field>
              <Field label="Company"><input maxLength={120} value={profile.company} onChange={(event) => update("company", event.target.value)} placeholder="Your company" autoComplete="organization" /></Field>
              <Field label="Work email"><input type="email" maxLength={254} value={profile.email} onChange={(event) => update("email", event.target.value)} placeholder="you@company.com" autoComplete="email" /></Field>
              <Field label="LinkedIn profile" full><input type="url" maxLength={300} value={profile.linkedin} onChange={(event) => update("linkedin", event.target.value)} placeholder="https://linkedin.com/in/yourprofile" /></Field>
              <Field label="What are you hoping to achieve?" full><textarea maxLength={1500} value={profile.goal} onChange={(event) => update("goal", event.target.value)} placeholder="Tell founders why you are reaching out..." /></Field>
            </div>

            <div className="profile-section-heading"><span>02</span><strong>Education</strong></div>
            <div className="form-grid">
              <Field label="Degree or education"><input maxLength={160} value={profile.education} onChange={(event) => update("education", event.target.value)} placeholder="e.g. B.Tech in Computer Science" /></Field>
              <Field label="University or institution"><input maxLength={160} value={profile.university} onChange={(event) => update("university", event.target.value)} placeholder="e.g. IIT Bombay" /></Field>
            </div>

            <div className="profile-section-heading"><span>03</span><strong>Skills & interests</strong></div>
            <div className="form-grid">
              <TagField label="Technical skills" value={profile.skills} placeholder="e.g. TypeScript" onChange={(skills) => update("skills", skills)} />
              <TagField label="Interests" value={profile.interests} placeholder="e.g. Climate tech" onChange={(interests) => update("interests", interests)} />
            </div>

            <div className="profile-section-heading"><span>04</span><strong>Experience & projects</strong></div>
            <div className="form-grid">
              <Field label="Previous experience" full><textarea maxLength={5000} value={profile.experience} onChange={(event) => update("experience", event.target.value)} placeholder="Role, organization, dates, and the work you did..." /></Field>
              <Field label="Projects" full><textarea maxLength={5000} value={profile.projects} onChange={(event) => update("projects", event.target.value)} placeholder="Project name and a short description for each..." /></Field>
            </div>

            <div className="profile-section-heading"><span>05</span><strong>Resume</strong></div>
            <div className="resume-upload-panel">
              <div className="resume-upload-copy">
                <span className="resume-icon"><FileText size={17} /></span>
                <span><strong>{profile.resume.fileName || "Upload your resume"}</strong><small>PDF or TXT · Up to 5 MB · Extracted locally on your device</small></span>
              </div>
              <label className={`secondary-button resume-upload-button ${isExtracting ? "is-loading" : ""}`}>
                {isExtracting ? <LoaderCircle size={14} className="spin-icon" /> : <Upload size={14} />}
                {isExtracting ? "Extracting…" : profile.resume.fileName ? "Replace" : "Choose file"}
                <input type="file" accept=".pdf,.txt,application/pdf,text/plain" onChange={handleResumeUpload} disabled={isExtracting} />
              </label>
            </div>
            <p className="resume-privacy">The original file is not uploaded or saved. Only its extracted text and filename are stored in your profile.</p>
            {isExtracting && <p className="profile-status" role="status"><LoaderCircle size={13} className="spin-icon" /> Reading your resume. This may take a moment…</p>}
            {uploadMessage && <p className="profile-status success" role="status"><CheckCircle2 size={13} /> {uploadMessage}</p>}
            {profile.resume.text && (
              <div className="form-field resume-text-field">
                <label htmlFor="resume-text">Extracted resume text <span>Editable</span></label>
                <textarea id="resume-text" maxLength={100000} value={profile.resume.text} onChange={(event) => update("resume", { ...profile.resume, text: event.target.value })} />
                <small>{profile.resume.text.length.toLocaleString()} / 100,000 characters · You can correct extraction mistakes here.</small>
              </div>
            )}
            {profile.resume.fileName && <button className="quiet-button remove-resume" type="button" onClick={removeResume}><Trash2 size={13} /> Remove resume and extracted text</button>}

            <div className="profile-section-heading"><span>06</span><strong>Matching preferences</strong></div>
            <div className="form-grid">
              <TagField label="Preferred startup locations" value={profile.preferredLocations} placeholder="e.g. Bengaluru" onChange={(locations) => update("preferredLocations", locations)} />
            </div>
            <p className="field-hint">Used only to calculate location-fit points in your startup matches.</p>

            {error && <p className="profile-error" role="alert">{error}</p>}
            <div className="form-actions">
              {saved && <span className="saved-note"><Check size={14} /> Changes saved</span>}
              <button className="primary-button" type="submit"><Check size={14} /> Save changes</button>
            </div>
          </form>
        </section>
        <aside>
          <div className="tip-card">
            <h3><Sparkles size={15} color="#6a5be7" /> Profile strength</h3>
            <p>Complete more sections to help founders quickly understand your background and make outreach more relevant.</p>
            <div className="profile-progress"><span style={{ width: `${completeness}%` }} /></div>
            <div className="progress-caption"><span>Profile completeness</span><strong>{completeness}%</strong></div>
          </div>
          <section className="panel profile-snapshot">
            <div className="panel-header"><div className="panel-heading"><UserRound size={15} color="#7566d8" /><h2>Profile snapshot</h2></div></div>
            <div className="panel-body">
              <div className="snapshot-person"><span className="profile-big-avatar">{getInitials(profile.name)}</span><div><strong>{profile.name || "Your name"}</strong><small>{[profile.role, profile.company].filter(Boolean).join(" at ") || "Add your role and company"}</small></div></div>
              <SnapshotRow label="Education" value={[profile.education, profile.university].filter(Boolean).join(" · ")} />
              <SnapshotRow label="Preferred locations" value={profile.preferredLocations.join(", ")} />
              <SnapshotRow label="Experience" value={profile.experience} />
              <SnapshotRow label="Projects" value={profile.projects} />
              <SnapshotRow label="Resume" value={profile.resume.fileName ? `${profile.resume.fileName} · ${profile.resume.text.length.toLocaleString()} chars extracted` : ""} />
              <div className="snapshot-list"><strong>Technical skills</strong><div className="tag-row">{profile.skills.length ? profile.skills.map((skill) => <span className="tag" key={skill}>{skill}</span>) : <small>None added yet</small>}</div></div>
              <div className="snapshot-list"><strong>Interests</strong><div className="tag-row">{profile.interests.length ? profile.interests.map((interest) => <span className="tag" key={interest}>{interest}</span>) : <small>None added yet</small>}</div></div>
            </div>
          </section>
          <div className="panel" style={{ marginTop: 12 }}>
            <div className="panel-header"><div className="panel-heading"><Sparkles size={15} color="#7566d8" /><h2>How your profile is used</h2></div></div>
            <div className="panel-body">
              <div className="activity-list">
                <ActivityLine icon={<CheckCircle2 size={15} />} title="Personalized emails" detail="Your background and interests help make email drafts more relevant." />
                <ActivityLine icon={<Link2 size={15} />} title="Private by default" detail="Your profile and extracted resume text stay in local browser storage." />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}

function Field({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
  return <label className={`form-field ${full ? "full" : ""}`}><span>{label}</span>{children}</label>;
}

function TagField({ label, value, placeholder, onChange }: { label: string; value: string[]; placeholder: string; onChange: (value: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const inputId = `tag-field-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  function addTag() {
    const next = draft.trim().replace(/,$/, "");
    if (!next || value.some((item) => item.toLowerCase() === next.toLowerCase())) return;
    onChange([...value, next]);
    setDraft("");
  }

  return (
    <div className="form-field">
      <label htmlFor={inputId}>{label}</label>
      <div className="tag-editor">
        {value.length > 0 && <div className="tag-editor-list">{value.map((item) => (
          <span className="editable-tag" key={item}>{item}<button type="button" aria-label={`Remove ${item}`} onClick={() => onChange(value.filter((current) => current !== item))}>×</button></span>
        ))}</div>}
        <div className="tag-editor-input"><input id={inputId} maxLength={80} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === ",") { event.preventDefault(); addTag(); } }} placeholder={placeholder} /><button type="button" onClick={addTag} disabled={!draft.trim()} aria-label={`Add ${label.toLowerCase()}`}><Plus size={14} /></button></div>
      </div>
      <small className="field-hint">Press Enter or use the + button to add.</small>
    </div>
  );
}

function SnapshotRow({ label, value }: { label: string; value: string }) {
  return <div className="snapshot-row"><span>{label}</span><strong>{value || "Not added yet"}</strong></div>;
}

function ActivityLine({ icon, title, detail }: { icon: React.ReactNode; title: string; detail: string }) {
  return <div className="activity-item"><span className="activity-marker">{icon}</span><div className="activity-copy"><strong>{title}</strong><p>{detail}</p></div></div>;
}

function getInitials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "OI";
}
