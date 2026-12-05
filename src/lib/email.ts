import type { StartupMatch } from "@/lib/matching";
import type { UserProfile } from "@/lib/storage";
import type { StartupRecord } from "@/lib/startups";

export type GeneratedEmail = {
  subject: string;
  body: string;
  wordCount: number;
};

export function generateGroundedEmail(
  profile: UserProfile,
  startup: StartupRecord,
  match: StartupMatch,
  generation = 0,
): GeneratedEmail | null {
  const hasRelevantWork = match.commonSkills.length > 0
    || match.projectMatches.length > 0
    || match.experienceMatches.length > 0;
  if (!profile.name.trim() || match.reasons.length === 0 || !hasRelevantWork) return null;

  const name = limitWords(profile.name, 5);
  const role = limitWords(profile.role, 3);
  const company = limitWords(profile.company, 4);
  const introduction = `I’m ${name}${role ? `, ${role}` : ""}${company ? ` at ${company}` : ""}.`;
  const founder = limitWords(startup.founderName.split(/\s*(?:,|&|\band\b)\s*/i)[0], 3) || `${startup.name} team`;
  const greeting = generation % 3 === 1 ? `Hello ${founder},` : `Hi ${founder},`;
  const connection = describeConnection(match, startup);
  const interest = generation % 3 === 1
    ? `That overlap is what drew me to your work in ${limitWords(startup.industry, 4)}.`
    : `It’s why I’m interested in ${startup.name}’s work in ${limitWords(startup.industry, 4)}.`;
  const callToAction = generation % 3 === 2
    ? `Would you have time for a brief conversation about the team’s work in ${limitWords(startup.industry, 4)}?`
    : `Would you be open to a short conversation about ${startup.name}’s work?`;
  const subjectTopic = match.commonSkills[0]
    ?? match.projectMatches[0]
    ?? match.experienceMatches[0]
    ?? match.interestMatches[0]
    ?? match.locationMatches[0]
    ?? startup.industry;
  const subject = `A question about ${limitWords(subjectTopic, 4)} at ${limitWords(startup.name, 4)}`;
  const body = [
    greeting,
    introduction,
    connection,
    interest,
    callToAction,
    `Best,\n${name}`,
  ].join("\n\n");

  return { subject, body, wordCount: countEmailWords(`${subject} ${body}`) };
}

function describeConnection(match: StartupMatch, startup: StartupRecord) {
  if (match.commonSkills.length > 0) {
    return `My ${joinTerms(match.commonSkills.slice(0, 2))} skills overlap with the skills listed for ${startup.name}.`;
  }
  if (match.projectMatches.length > 0) {
    return `My project notes mention ${joinTerms(match.projectMatches.slice(0, 2))}, which also appears in ${startup.name}’s listed focus.`;
  }
  if (match.experienceMatches.length > 0) {
    return `My profile describes experience with ${joinTerms(match.experienceMatches.slice(0, 2))}, which overlaps with ${startup.name}’s listed focus.`;
  }
  if (match.interestMatches.length > 0) {
    return `My stated interest in ${joinTerms(match.interestMatches.slice(0, 2))} aligns with ${startup.name}’s ${limitWords(startup.industry, 4)} focus.`;
  }
  return `I’ve listed ${joinTerms(match.locationMatches.slice(0, 2))} as a preferred location, and ${startup.name} is based there.`;
}

function joinTerms(values: string[]) {
  if (values.length < 2) return values[0] ?? "";
  return `${values.slice(0, -1).join(", ")} and ${values.at(-1)}`;
}

function limitWords(value: string, maximum: number) {
  return value.trim().replace(/\s+/g, " ").split(" ").filter(Boolean).slice(0, maximum).join(" ");
}

export function countEmailWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}
