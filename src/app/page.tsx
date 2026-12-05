"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Clock3,
  FileText,
  Mail,
  MessageCircle,
  Send,
  Sparkles,
  Target,
  UsersRound,
} from "lucide-react";
import { startups } from "@/lib/startups";
import { matchStartup } from "@/lib/matching";
import {
  getOutreachSnapshot,
  getProfileSnapshot,
  getServerOutreachSnapshot,
  getServerProfileSnapshot,
  parseOutreach,
  parseProfile,
  subscribeOutreach,
  subscribeProfile,
} from "@/lib/storage";

export default function DashboardPage() {
  const profileSnapshot = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const outreachSnapshot = useSyncExternalStore(subscribeOutreach, getOutreachSnapshot, getServerOutreachSnapshot);
  const profile = useMemo(() => parseProfile(profileSnapshot), [profileSnapshot]);
  const outreach = useMemo(() => parseOutreach(outreachSnapshot), [outreachSnapshot]);
  const recommendations = useMemo(() => startups
    .map((startup) => ({ startup, match: matchStartup(profile, startup) }))
    .sort((a, b) => b.match.score - a.match.score || a.startup.id.localeCompare(b.startup.id)),
  [profile]);
  const recentOutreach = useMemo(() => [...outreach]
    .sort((a, b) => timestamp(b.updatedAt) - timestamp(a.updatedAt))
    .slice(0, 4), [outreach]);
  const discoveredCount = new Set(outreach.map((item) => item.startupId)).size;
  const generatedCount = outreach.filter((item) => item.draft.trim()).length;
  const draftCount = outreach.filter((item) => item.status === "Draft" && item.draft.trim()).length;
  const testSentCount = outreach.filter((item) => item.status === "Test Sent").length;
  const replyCount = outreach.filter((item) => item.status === "Replied").length;
  const firstName = profile.name.trim().split(/\s+/)[0] || "there";

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR OUTREACH OVERVIEW</p>
          <h1>{profile.name.trim() ? `Welcome back, ${firstName}` : "Welcome to OutreachIQ"} <span aria-hidden="true">✦</span></h1>
          <p className="page-subtitle">Your outreach pipeline and saved startup matches.</p>
        </div>
        <Link href="/discover" className="primary-button"><Sparkles size={15} /> Discover startups</Link>
      </div>
      <section className="stat-grid stat-grid-five" aria-label="Outreach overview">
        <StatCard label="Total startups discovered" value={discoveredCount} note="Added to your tracker" icon={<UsersRound size={17} />} tone="violet" />
        <StatCard label="Emails generated" value={generatedCount} note="Saved email drafts" icon={<Mail size={17} />} tone="blue" />
        <StatCard label="Drafts" value={draftCount} note="Ready for review" icon={<FileText size={17} />} tone="orange" />
        <StatCard label="Test emails" value={testSentCount} note="Marked test sent" icon={<Send size={17} />} tone="violet" />
        <StatCard label="Replies" value={replyCount} note="Marked replied" icon={<MessageCircle size={17} />} tone="green" />
      </section>
      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-header">
            <div className="panel-heading"><div className="stat-icon violet"><Target size={15} /></div><div><h2>Recommended for you</h2><p>Ranked from your saved profile and match reasons</p></div></div>
            <Link href="/discover" className="text-link">View all <ArrowRight size={13} /></Link>
          </div>
          <div className="startup-list">
            {(recommendations[0]?.match.score ?? 0) > 0 ? recommendations.slice(0, 4).map(({ startup, match }) => (
              <Link className="startup-row" href={`/startups/${startup.id}`} key={startup.id}>
                <div className="startup-info">
                  <span className="startup-logo" style={{ backgroundColor: `${startup.color}12`, color: startup.color }}>{startup.logo}</span>
                  <span><strong>{startup.name}</strong><small>{startup.industry} · {startup.location.split(",")[0]}</small></span>
                </div>
                <span className="score-pill"><Sparkles size={10} /> {match.score}%</span>
                <span className="row-col"><strong>{startup.funding}</strong>raised</span>
                <span className="row-more"><ArrowUpRight size={15} /></span>
              </Link>
            )) : <div className="dashboard-match-empty"><p>Add skills, interests, projects, experience, or preferred locations to see ranked startup matches.</p><Link href="/profile" className="text-link">Complete your profile <ArrowRight size={13} /></Link></div>}
          </div>
        </section>
        <section className="panel">
          <div className="panel-header">
            <div className="panel-heading"><div className="stat-icon green"><Clock3 size={15} /></div><div><h2>Recent activity</h2><p>Your latest outreach updates</p></div></div>
            <Link href="/tracker" className="text-link">See tracker <ArrowRight size={13} /></Link>
          </div>
          <div className="panel-body">
            <div className="activity-list">
              {recentOutreach.length > 0 ? recentOutreach.map((item) => (
                <Activity
                  key={item.id}
                  icon={item.status === "Replied" ? <MessageCircle size={16} /> : item.status === "Test Sent" ? <Send size={16} /> : <Mail size={16} />}
                  tone={item.status === "Replied" ? "green" : item.status === "Draft" ? "orange" : ""}
                  title={`${item.startupName} · ${item.status}`}
                  detail={item.subject || "No email subject added"}
                  time={formatDate(item.updatedAt)}
                />
              )) : <div className="dashboard-match-empty"><p>Your tracked startups and status changes will appear here.</p><Link href="/discover" className="text-link">Discover startups <ArrowRight size={14} /></Link></div>}
            </div>
          </div>
        </section>
      </div>
      <div className="signal-strip">
        <div className="signal-left">
          <span className="signal-icon"><BarChart3 size={16} /></span>
          <div><strong>Keep your pipeline up to date</strong><p>Set follow-up dates and update each startup&apos;s status in your tracker.</p></div>
        </div>
        <Link href="/tracker" className="text-link">Open tracker <ArrowRight size={14} /></Link>
      </div>
    </>
  );
}

function StatCard({ label, value, note, icon, tone }: { label: string; value: number; note: string; icon: React.ReactNode; tone: string }) {
  return (
    <article className="stat-card">
      <div className="stat-label"><span>{label}</span><span className={`stat-icon ${tone}`}>{icon}</span></div>
      <div className="stat-value"><strong>{value}</strong></div>
      <div className="stat-foot">{note}</div>
    </article>
  );
}

function timestamp(value: string) {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function formatDate(value: string) {
  const parsed = timestamp(value);
  return parsed === 0
    ? "Date unavailable"
    : new Date(parsed).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function Activity({ icon, tone, title, detail, time }: { icon: React.ReactNode; tone: string; title: string; detail: string; time: string }) {
  return (
    <div className="activity-item">
      <span className={`activity-marker ${tone}`}>{icon}</span>
      <div className="activity-copy"><strong>{title}</strong><p>{detail}</p><div className="activity-time">{time}</div></div>
    </div>
  );
}
