import type { UserProfile } from "@/lib/storage";
import type { StartupRecord } from "@/lib/startups";

export type StartupMatch = {
  score: number;
  breakdown: {
    skills: number;
    industryInterest: number;
    projectRelevance: number;
    experienceRelevance: number;
    locationPreference: number;
  };
  commonSkills: string[];
  interestMatches: string[];
  projectMatches: string[];
  experienceMatches: string[];
  locationMatches: string[];
  relevantProject: string;
  relevantExperience: string;
  reasons: string[];
  suggestedContactReason: string;
};

const SCORE_WEIGHTS = {
  skills: 40,
  industryInterest: 20,
  projectRelevance: 20,
  experienceRelevance: 10,
  locationPreference: 10,
} as const;

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function containsPhrase(text: string, phrase: string) {
  const normalizedText = normalize(text);
  const normalizedPhrase = normalize(phrase);
  return Boolean(normalizedPhrase) && ` ${normalizedText} `.includes(` ${normalizedPhrase} `);
}

function uniqueTerms(values: string[]) {
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = normalize(value);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function findEvidence(text: string, terms: string[]) {
  if (!text.trim() || terms.length === 0) return "";
  const passage = text
    .split(/\n|(?<=[.!?;])\s+/)
    .find((line) => terms.some((term) => containsPhrase(line, term)));
  const evidence = passage?.trim() ?? "";
  return evidence.length > 240 ? `${evidence.slice(0, 237).trimEnd()}…` : evidence;
}

function pointsForOverlap(weight: number, matched: number, total: number) {
  return total > 0 ? Math.round((weight * matched) / total) : 0;
}

function joinTerms(values: string[]) {
  if (values.length < 2) return values[0] ?? "";
  if (values.length === 2) return `${values[0]} and ${values[1]}`;
  return `${values.slice(0, -1).join(", ")}, and ${values.at(-1)}`;
}

export function matchStartup(profile: UserProfile, startup: StartupRecord): StartupMatch {
  const profileSkills = uniqueTerms(profile.skills);
  const profileSkillKeys = new Set(profileSkills.map(normalize));
  const startupSkills = uniqueTerms(startup.relevantSkills);
  const commonSkills = uniqueTerms(startup.relevantSkills.filter((skill) =>
    profileSkillKeys.has(normalize(skill)),
  ));
  const skillUnion = new Set([...profileSkills, ...startupSkills].map(normalize)).size;
  const skillPoints = pointsForOverlap(
    SCORE_WEIGHTS.skills,
    commonSkills.length,
    skillUnion,
  );

  const focusTerms = uniqueTerms([startup.industry, ...startup.tags]);
  const interestMatches = profile.interests.filter((interest) =>
    focusTerms.some(
      (focus) => containsPhrase(interest, focus) || containsPhrase(focus, interest),
    ),
  );
  const industryInterestPoints = interestMatches.length > 0 ? SCORE_WEIGHTS.industryInterest : 0;

  const relevanceTerms = uniqueTerms([
    startup.industry,
    ...startup.tags,
    ...startup.relevantSkills,
  ]);
  const projectMatches = relevanceTerms.filter((term) => containsPhrase(profile.projects, term));
  const experienceText = [profile.experience, profile.resume.text].filter(Boolean).join("\n");
  const experienceMatches = relevanceTerms.filter((term) => containsPhrase(experienceText, term));
  const projectPoints = pointsForOverlap(
    SCORE_WEIGHTS.projectRelevance,
    projectMatches.length,
    relevanceTerms.length,
  );
  const experiencePoints = pointsForOverlap(
    SCORE_WEIGHTS.experienceRelevance,
    experienceMatches.length,
    relevanceTerms.length,
  );

  const startupCity = startup.location.split(",")[0].trim();
  const locationMatches = profile.preferredLocations.filter((location) =>
    normalize(location.split(",")[0]) === normalize(startupCity),
  );
  const locationPoints = locationMatches.length > 0 ? SCORE_WEIGHTS.locationPreference : 0;
  const breakdown = {
    skills: skillPoints,
    industryInterest: industryInterestPoints,
    projectRelevance: projectPoints,
    experienceRelevance: experiencePoints,
    locationPreference: locationPoints,
  };
  const score = Math.max(0, Math.min(100, Object.values(breakdown).reduce((sum, points) => sum + points, 0)));

  const reasons = [
    commonSkills.length > 0
      ? `Your skills in ${joinTerms(commonSkills)} overlap with ${startup.name}'s listed skills.`
      : "",
    interestMatches.length > 0
      ? `Your interest in ${joinTerms(interestMatches)} aligns with ${startup.name}'s ${startup.industry} focus.`
      : "",
    projectMatches.length > 0
      ? `Your project notes mention ${joinTerms(projectMatches)}, which also appears in ${startup.name}'s focus or listed skills.`
      : "",
    experienceMatches.length > 0
      ? `Your experience mentions ${joinTerms(experienceMatches)}, relevant to ${startup.name}'s focus or listed skills.`
      : "",
    locationMatches.length > 0
      ? `${startup.name}'s listed location, ${startupCity}, matches your preference.`
      : "",
  ].filter(Boolean);

  const suggestedContactReason = commonSkills.length > 0
    ? `Mention your ${joinTerms(commonSkills)} skills and ask how they are used in ${startup.name}'s work.`
    : projectMatches.length > 0
      ? `Reference your project work involving ${joinTerms(projectMatches)} and ask about ${startup.name}'s related work.`
      : experienceMatches.length > 0
        ? `Connect your experience with ${joinTerms(experienceMatches)} to ${startup.name}'s listed focus.`
        : interestMatches.length > 0
          ? `Ask the founder about ${startup.name}'s work in ${startup.industry}, connecting it to your interest in ${joinTerms(interestMatches)}.`
          : locationMatches.length > 0
            ? `Mention ${startupCity} as a preferred location and ask about opportunities with the team.`
            : "Add relevant skills, interests, projects, experience, or preferred locations to your profile before reaching out.";

  return {
    score,
    breakdown,
    commonSkills,
    interestMatches,
    projectMatches,
    experienceMatches,
    locationMatches,
    relevantProject: findEvidence(profile.projects, projectMatches),
    relevantExperience: findEvidence(experienceText, experienceMatches),
    reasons,
    suggestedContactReason,
  };
}

export const matchWeights = SCORE_WEIGHTS;
