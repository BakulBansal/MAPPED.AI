import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Building2, CalendarDays, ExternalLink, MapPin, ShieldAlert, Sparkles } from "lucide-react";
import TrackStartupButton from "@/components/TrackStartupButton";
import StartupMatchPanel from "@/components/StartupMatchPanel";
import { startups } from "@/lib/startups";

export function generateStaticParams() {
  return startups.map(({ id }) => ({ id }));
}

export default async function StartupProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const startup = startups.find((item) => item.id === id);
  if (!startup) notFound();

  return (
    <>
      <div className="page-heading">
        <div><Link href="/discover" className="text-link" style={{ marginBottom: 13 }}><ArrowLeft size={13} /> Back to discover</Link><p className="eyebrow">Startup profile</p><p className="page-subtitle">A closer look at a company worth knowing.</p></div>
      </div>
      <section className="detail-hero">
        <div className="detail-top">
          <span className="startup-logo" style={{ backgroundColor: `${startup.color}12`, color: startup.color }}>{startup.logo}</span>
          <div className="detail-title"><h1>{startup.name}</h1><span className="category">{startup.industry} <span>·</span> <MapPin size={11} style={{ verticalAlign: "-1px" }} /> {startup.location}</span></div>
          <div className="detail-actions"><TrackStartupButton startup={startup} /><Link className="primary-button" href={`/generator?startup=${startup.id}`}><Sparkles size={14} /> Write an email</Link></div>
        </div>
        <p className="detail-description">{startup.description}</p>
        <div className="detail-tags">{startup.relevantSkills.map((skill) => <span className="tag" key={skill}>{skill}</span>)}</div>
      </section>
      <StartupMatchPanel startup={startup} />
      <div className="detail-stats">
        <div className="detail-stat"><span>Total funding</span><strong>{startup.funding}</strong></div>
        <div className="detail-stat"><span>Company stage</span><strong>{startup.stage}</strong></div>
        <div className="detail-stat"><span>Team size</span><strong>{startup.employees}</strong></div>
        <div className="detail-stat"><span>Founded</span><strong>{startup.founded}</strong></div>
      </div>
      <div className="detail-columns">
        <section className="panel">
          <div className="panel-header"><div className="panel-heading"><Building2 size={15} color="#7566d8" /><h2>About {startup.name}</h2></div></div>
          <div className="panel-body">
            <p className="page-subtitle" style={{ lineHeight: 1.8 }}>{startup.description} {startup.name} is based in {startup.location.split(",")[0]} and is building for a new generation of Indian consumers and businesses.</p>
            <div className="info-row"><span><MapPin size={13} style={{ verticalAlign: "-2px" }} /> Headquarters</span><strong>{startup.location}</strong></div>
            <div className="info-row"><span><CalendarDays size={13} style={{ verticalAlign: "-2px" }} /> Founded</span><strong>{startup.founded}</strong></div>
            <div className="info-row"><span><ExternalLink size={13} style={{ verticalAlign: "-2px" }} /> Website</span><a className="text-link" href={`https://${startup.website}`} target="_blank" rel="noreferrer">{startup.website} <ArrowUpRight size={12} /></a></div>
            <div className="info-row"><span>Founder</span><strong>{startup.founderName}</strong></div>
            <div className="info-row"><span>Founder role</span><strong>{startup.founderRole}</strong></div>
            <div className="info-row"><span>Public profile</span>{startup.founderProfileUrl ? <a className="text-link" href={startup.founderProfileUrl} target="_blank" rel="noreferrer">{startup.founderProfileStatus === "Verified" ? "View founder profile" : "Unverified profile URL"} <ArrowUpRight size={12} /></a> : <strong className="unverified-label"><ShieldAlert size={11} /> Not verified</strong>}</div>
            <div className="info-row"><span>Founder contact</span><strong className="unverified-label"><ShieldAlert size={11} /> Unverified — no email provided</strong></div>
          </div>
        </section>
        <section className="panel">
          <div className="panel-header"><div className="panel-heading"><Sparkles size={15} color="#7566d8" /><h2>Why work here?</h2></div></div>
          <div className="panel-body">
            <div className="activity-item"><span className="activity-marker"><Sparkles size={14} /></span><div className="activity-copy"><strong>What makes it interesting</strong><p>{startup.whyWork}</p></div></div>
            <div className="contact-card"><span className="contact-avatar"><ShieldAlert size={14} /></span><span><strong>Founder contact not verified</strong><small>No founder email is listed. Use the company&apos;s official website.</small></span></div>
            <a className="secondary-button" href={`https://${startup.website}`} target="_blank" rel="noreferrer" style={{ width: "100%", marginTop: 12 }}>Visit official website <ExternalLink size={13} /></a>
            <Link href={`/generator?startup=${startup.id}`} className="primary-button" style={{ width: "100%", marginTop: 12 }}>Generate personalized email <ArrowUpRight size={13} /></Link>
          </div>
        </section>
      </div>
    </>
  );
}
