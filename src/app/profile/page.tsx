"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, CheckCircle2, Link2, Sparkles, UserRound } from "lucide-react";
import { getProfileSnapshot, getServerProfileSnapshot, parseProfile, subscribeProfile, type UserProfile, writeProfile } from "@/lib/storage";

export default function ProfilePage() {
  const snapshot = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const profile = parseProfile(snapshot);
  const [saved, setSaved] = useState(false);

  function update(field: keyof UserProfile, value: string) {
    writeProfile({ ...profile, [field]: value });
    setSaved(false);
  }

  function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaved(true);
  }

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">Your workspace</p><h1>My profile</h1><p className="page-subtitle">A little context helps us make every introduction feel personal.</p></div>
      </div>
      <div className="profile-layout">
        <section className="panel profile-card">
          <div className="profile-intro">
            <span className="profile-big-avatar">{profile.name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "AM"}</span>
            <div><h2>Personal information</h2><p>Your details are only used to personalize your outreach.</p></div>
          </div>
          <form onSubmit={saveProfile}>
            <div className="form-grid">
              <Field label="Full name"><input required value={profile.name} onChange={(event) => update("name", event.target.value)} placeholder="Your name" /></Field>
              <Field label="Role"><input value={profile.role} onChange={(event) => update("role", event.target.value)} placeholder="e.g. Founder" /></Field>
              <Field label="Company"><input value={profile.company} onChange={(event) => update("company", event.target.value)} placeholder="Your company" /></Field>
              <Field label="Work email"><input type="email" required value={profile.email} onChange={(event) => update("email", event.target.value)} placeholder="you@company.com" /></Field>
              <Field label="LinkedIn profile" full><input value={profile.linkedin} onChange={(event) => update("linkedin", event.target.value)} placeholder="linkedin.com/in/yourprofile" /></Field>
              <Field label="What are you hoping to achieve?" full><textarea value={profile.goal} onChange={(event) => update("goal", event.target.value)} placeholder="Tell founders why you are reaching out..." /></Field>
            </div>
            <div className="form-actions">
              {saved && <span className="saved-note"><Check size={14} /> Changes saved</span>}
              <button className="primary-button" type="submit"><Check size={14} /> Save changes</button>
            </div>
          </form>
        </section>
        <aside>
          <div className="tip-card">
            <h3><Sparkles size={15} color="#6a5be7" /> Profile strength</h3>
            <p>Your profile is looking good. Add a specific goal to help our email writer create more relevant introductions.</p>
            <div className="profile-progress"><span /></div>
            <div className="progress-caption"><span>Profile completeness</span><strong>82%</strong></div>
          </div>
          <div className="panel">
            <div className="panel-header"><div className="panel-heading"><UserRound size={15} color="#7566d8" /><h2>How your profile is used</h2></div></div>
            <div className="panel-body">
              <div className="activity-list">
                <ActivityLine icon={<CheckCircle2 size={15} />} title="Personalized emails" detail="Your role and company are included in email drafts." />
                <ActivityLine icon={<Link2 size={15} />} title="Warm introductions" detail="Your LinkedIn helps founders learn more about you." />
              </div>
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}

function Field({ label, full, children }: { label: string; full?: boolean; children: React.ReactNode }) {
  return <div className={`form-field ${full ? "full" : ""}`}><label>{label}</label>{children}</div>;
}

function ActivityLine({ icon, title, detail }: { icon: React.ReactNode; title: string; detail: string }) {
  return <div className="activity-item"><span className="activity-marker">{icon}</span><div className="activity-copy"><strong>{title}</strong><p>{detail}</p></div></div>;
}
