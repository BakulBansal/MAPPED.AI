"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import { ArrowUpRight, ExternalLink, MapPin, Search, ShieldAlert, Sparkles, UsersRound } from "lucide-react";
import TrackStartupButton from "@/components/TrackStartupButton";
import MatchBreakdown from "@/components/MatchBreakdown";
import { matchStartup } from "@/lib/matching";
import { startups } from "@/lib/startups";
import { getProfileSnapshot, getServerProfileSnapshot, parseProfile, subscribeProfile } from "@/lib/storage";

const industries = ["All industries", ...Array.from(new Set(startups.map((startup) => startup.industry))).sort()];
const locations = ["All locations", ...Array.from(new Set(startups.map((startup) => startup.location.split(",")[0]))).sort()];
const stages = ["All stages", ...Array.from(new Set(startups.map((startup) => startup.stage))).sort()];

export default function DiscoverPage() {
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("All industries");
  const [location, setLocation] = useState("All locations");
  const [stage, setStage] = useState("All stages");
  const profileSnapshot = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const profile = useMemo(() => parseProfile(profileSnapshot), [profileSnapshot]);

  const filtered = useMemo(() => startups
    .map((startup) => ({ startup, match: matchStartup(profile, startup) }))
    .filter(({ startup }) => {
      const searchText = `${startup.name} ${startup.website} ${startup.industry} ${startup.location} ${startup.founderName} ${startup.founderRole} ${startup.description} ${startup.relevantSkills.join(" ")} ${startup.whyWork}`.toLowerCase();
      return searchText.includes(query.trim().toLowerCase()) &&
        (industry === "All industries" || startup.industry === industry) &&
        (location === "All locations" || startup.location.startsWith(location)) &&
        (stage === "All stages" || startup.stage === stage);
    })
    .sort((a, b) => b.match.score - a.match.score || a.startup.id.localeCompare(b.startup.id)),
  [industry, location, profile, query, stage]);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">India&apos;s startup ecosystem</p><h1>Discover startups</h1><p className="page-subtitle">Ranked by your profile using a deterministic, explainable 100-point match.</p></div>
        <span className="tag"><Sparkles size={12} style={{ marginRight: 5, color: "#6a5be7" }} /> {startups.length} startup records</span>
      </div>
      <div className="filter-row">
        <label className="input-wrap"><Search size={15} /><input aria-label="Search startups, founders, websites, and skills" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search startups, founders, skills..." /></label>
        <select className="select-control" aria-label="Filter by industry" value={industry} onChange={(event) => setIndustry(event.target.value)}>
          {industries.map((option) => <option key={option}>{option}</option>)}
        </select>
        <select className="select-control" aria-label="Filter by location" value={location} onChange={(event) => setLocation(event.target.value)}>
          {locations.map((option) => <option key={option}>{option}</option>)}
        </select>
        <select className="select-control" aria-label="Filter by company stage" value={stage} onChange={(event) => setStage(event.target.value)}>
          {stages.map((option) => <option key={option}>{option}</option>)}
        </select>
        <span className="page-subtitle">{filtered.length} startups</span>
      </div>
      <div className="discover-grid">
        {filtered.map(({ startup, match }) => (
          <article className="surface-card startup-card" key={startup.id}>
            <div className="startup-card-top">
              <span className="startup-logo" style={{ backgroundColor: `${startup.color}12`, color: startup.color }}>{startup.logo}</span>
              <span className="match-label"><Sparkles size={10} /> {match.score}% match</span>
            </div>
            <Link href={`/startups/${startup.id}`}><h3>{startup.name}</h3></Link>
            <div className="category">{startup.industry} <span>·</span> <MapPin size={10} style={{ verticalAlign: "-1px" }} /> {startup.location}</div>
            <p className="description">{startup.description}</p>
            <MatchBreakdown result={match} />
            <div className="tag-row">{startup.relevantSkills.map((skill) => <span className="tag" key={skill}>{skill}</span>)}</div>
            <div className="startup-card-meta"><span><UsersRound size={12} /> {startup.founderName}</span><span>{startup.stage}</span></div>
            <div className="founder-profile-line">
              <span>{startup.founderRole}</span>
              {startup.founderProfileUrl
                ? <a href={startup.founderProfileUrl} target="_blank" rel="noreferrer">{startup.founderProfileStatus === "Verified" ? "Public founder profile" : "Profile URL (unverified)"} <ExternalLink size={10} /></a>
                : <span className="unverified-label"><ShieldAlert size={10} /> Founder profile unverified</span>}
            </div>
            <div className="unverified-label founder-contact-warning"><ShieldAlert size={10} /> Founder contact unverified · no email listed</div>
            <div className="work-reason"><Sparkles size={12} /><span><strong>Why work here</strong>{startup.whyWork}</span></div>
            <div className="card-actions">
              <Link className="primary-button" href={`/startups/${startup.id}`}>View startup <ArrowUpRight size={13} /></Link>
              <TrackStartupButton startup={startup} />
            </div>
          </article>
        ))}
        {filtered.length === 0 && <div className="empty-state"><Search size={19} /><strong>No startups found</strong>Try a different search or remove a filter.</div>}
      </div>
    </>
  );
}
