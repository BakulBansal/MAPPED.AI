import { Sparkles } from "lucide-react";
import { matchWeights, type StartupMatch } from "@/lib/matching";

const categories = [
  ["Skills overlap", "skills"],
  ["Industry interest", "industryInterest"],
  ["Project relevance", "projectRelevance"],
  ["Experience relevance", "experienceRelevance"],
  ["Location preference", "locationPreference"],
] as const;

export default function MatchBreakdown({ result }: { result: StartupMatch }) {
  return (
    <section className="match-breakdown" aria-label="Startup match details">
      <div className="match-breakdown-heading">
        <strong><Sparkles size={12} /> Why this startup matches</strong>
        <span aria-label="Match percentage">{result.score}%</span>
      </div>
      <p>{result.reasons.join(" ") || "No direct overlap found in your saved profile yet."}</p>
      <div className="match-breakdown-row"><strong>Common technical skills</strong><span>{result.commonSkills.join(", ") || "No direct skills overlap listed"}</span></div>
      <div className="match-breakdown-row"><strong>Relevant project</strong><span>{result.relevantProject || "No relevant project details found in your profile"}</span></div>
      <div className="match-breakdown-row"><strong>Relevant experience</strong><span>{result.relevantExperience || "No relevant experience details found in your profile"}</span></div>
      <div className="match-breakdown-row"><strong>Suggested reason to contact the founder</strong><span>{result.suggestedContactReason}</span></div>
      <details className="match-score-details">
        <summary>Explain the score</summary>
        <p>Skills use shared unique skills divided by all unique profile and startup skills. Industry interest earns its weight on an interest/focus phrase match, and location on an exact city match; project and experience points scale with case-insensitive phrase matches. Category points are rounded to whole numbers; ties sort by startup ID.</p>
        <ul>
          {categories.map(([label, key]) => (
            <li key={key}><span>{label}</span><strong>{result.breakdown[key]} / {matchWeights[key]}</strong></li>
          ))}
        </ul>
      </details>
    </section>
  );
}
