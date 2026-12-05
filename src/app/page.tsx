"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Clock3,
  Mail,
  MessageCircle,
  Sparkles,
  Target,
  TrendingUp,
  UsersRound,
} from "lucide-react";
import { startups } from "@/lib/startups";
import { matchStartup } from "@/lib/matching";
import { getProfileSnapshot, getServerProfileSnapshot, parseProfile, subscribeProfile } from "@/lib/storage";

export default function DashboardPage() {
  const profileSnapshot = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const profile = useMemo(() => parseProfile(profileSnapshot), [profileSnapshot]);
  const recommendations = useMemo(() => startups
    .map((startup) => ({ startup, match: matchStartup(profile, startup) }))
    .sort((a, b) => b.match.score - a.match.score || a.startup.id.localeCompare(b.startup.id)),
  [profile]);

  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">YOUR OUTREACH OVERVIEW</p>
          <h1>Welcome back, Aarav <span aria-hidden="true">✦</span></h1>
          <p className="page-subtitle">Here&apos;s what&apos;s happening with your outreach this week.</p>
        </div>
        <Link href="/discover" className="primary-button"><Sparkles size={15} /> Discover startups</Link>
      </div>
      <section className="stat-grid" aria-label="Outreach overview">
        <StatCard label="Startups discovered" value="128" change="+12.8%" note="vs. last month" icon={<UsersRound size={15} />} tone="violet" />
        <StatCard label="Emails sent" value="24" change="+8.2%" note="this month" icon={<Mail size={15} />} tone="blue" />
        <StatCard label="Replies received" value="8" change="+2.4%" note="33% reply rate" icon={<MessageCircle size={15} />} tone="green" />
        <StatCard label="Active conversations" value="5" change="2 new" note="since last week" icon={<TrendingUp size={15} />} tone="orange" />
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
              <Activity icon={<MessageCircle size={14} />} tone="green" title="Reply from Riya at Sarvam AI" detail="“Thanks for reaching out, let's connect…”" time="2 hours ago" />
              <Activity icon={<Mail size={14} />} tone="" title="Email sent to Pocket FM" detail="Partnership opportunity · Follow-up in 3 days" time="Yesterday" />
              <Activity icon={<UsersRound size={14} />} tone="orange" title="Added Zepto to your list" detail="Matched your Consumer & Commerce interests" time="Jun 11, 2024" />
            </div>
          </div>
        </section>
      </div>
      <div className="signal-strip">
        <div className="signal-left">
          <span className="signal-icon"><BarChart3 size={16} /></span>
          <div><strong>Your outreach is gaining momentum</strong><p>You&apos;re getting 33% more replies than the average founder this month.</p></div>
        </div>
        <Link href="/tracker" className="text-link">View insights <ArrowRight size={13} /></Link>
      </div>
    </>
  );
}

function StatCard({ label, value, change, note, icon, tone }: { label: string; value: string; change: string; note: string; icon: React.ReactNode; tone: string }) {
  return (
    <article className="stat-card">
      <div className="stat-label"><span>{label}</span><span className={`stat-icon ${tone}`}>{icon}</span></div>
      <div className="stat-value"><strong>{value}</strong><span className="stat-change">{change}</span></div>
      <div className="stat-foot">{note}</div>
    </article>
  );
}

function Activity({ icon, tone, title, detail, time }: { icon: React.ReactNode; tone: string; title: string; detail: string; time: string }) {
  return (
    <div className="activity-item">
      <span className={`activity-marker ${tone}`}>{icon}</span>
      <div className="activity-copy"><strong>{title}</strong><p>{detail}</p><div className="activity-time">{time}</div></div>
    </div>
  );
}
