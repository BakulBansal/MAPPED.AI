"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, MapPin, Search, Sparkles, UsersRound } from "lucide-react";
import startups from "@/data/startups.json";
import TrackStartupButton from "@/components/TrackStartupButton";

const categories = ["All categories", ...Array.from(new Set(startups.map((startup) => startup.category)))];

export default function DiscoverPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [location, setLocation] = useState("All locations");

  const filtered = useMemo(() => startups.filter((startup) => {
    const searchText = `${startup.name} ${startup.category} ${startup.location} ${startup.tags.join(" ")}`.toLowerCase();
    return searchText.includes(query.toLowerCase()) &&
      (category === "All categories" || startup.category === category) &&
      (location === "All locations" || startup.location.includes(location));
  }), [category, location, query]);

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">India&apos;s startup ecosystem</p><h1>Discover startups</h1><p className="page-subtitle">Find your next great connection. Curated companies and fresh signals, all in one place.</p></div>
        <span className="tag"><Sparkles size={12} style={{ marginRight: 5, color: "#6a5be7" }} /> Updated this week</span>
      </div>
      <div className="filter-row">
        <label className="input-wrap"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search companies, industries..." /></label>
        <select className="select-control" aria-label="Filter by industry" value={category} onChange={(event) => setCategory(event.target.value)}>
          {categories.map((option) => <option key={option}>{option}</option>)}
        </select>
        <select className="select-control" aria-label="Filter by city" value={location} onChange={(event) => setLocation(event.target.value)}>
          <option>All locations</option><option>Bengaluru</option><option>Mumbai</option><option>Noida</option><option>Gurugram</option>
        </select>
        <span className="page-subtitle">{filtered.length} startups</span>
      </div>
      <div className="discover-grid">
        {filtered.map((startup) => (
          <article className="surface-card startup-card" key={startup.id}>
            <div className="startup-card-top">
              <span className="startup-logo" style={{ backgroundColor: `${startup.color}12`, color: startup.color }}>{startup.logo}</span>
              <span className="match-label"><Sparkles size={10} /> {startup.score}% match</span>
            </div>
            <Link href={`/startups/${startup.id}`}><h3>{startup.name}</h3></Link>
            <div className="category">{startup.category} <span>·</span> <MapPin size={10} style={{ verticalAlign: "-1px" }} /> {startup.location.split(",")[0]}</div>
            <p className="description">{startup.description}</p>
            <div className="tag-row">{startup.tags.map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div>
            <div className="startup-card-meta"><span><UsersRound size={12} /> {startup.employees}</span><span>{startup.stage} · {startup.funding}</span></div>
            <div className="signal-note"><Sparkles size={11} /> {startup.signal}</div>
            <div className="card-actions">
              <Link className="primary-button" href={`/startups/${startup.id}`}>View profile <ArrowUpRight size={13} /></Link>
              <TrackStartupButton startup={startup} />
            </div>
          </article>
        ))}
        {filtered.length === 0 && <div className="empty-state"><Search size={19} /><strong>No startups found</strong>Try a different search or remove a filter.</div>}
      </div>
    </>
  );
}
