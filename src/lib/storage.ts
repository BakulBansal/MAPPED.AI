export type OutreachStatus = "Draft" | "Ready to Send" | "Test Sent" | "Replied" | "No Response";

export type OutreachItem = {
  id: string;
  startupId: string;
  startupName: string;
  founderName: string;
  subject: string;
  email: string;
  draft: string;
  status: OutreachStatus;
  createdAt: string;
  followUpDate: string;
  updatedAt: string;
};

const OUTREACH_KEY = "outreachiq-outreach";
const PROFILE_KEY = "outreachiq-profile";
const OUTREACH_EVENT = "outreachiq-outreach-change";
const PROFILE_EVENT = "outreachiq-profile-change";
export const OUTREACH_STORAGE_UNAVAILABLE = "__OUTREACHIQ_OUTREACH_STORAGE_UNAVAILABLE__";
export const PROFILE_STORAGE_UNAVAILABLE = "__OUTREACHIQ_PROFILE_STORAGE_UNAVAILABLE__";

function subscribeToKey(key: string, eventName: string, callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(eventName, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(eventName, callback);
  };
}

export function subscribeOutreach(callback: () => void) {
  return subscribeToKey(OUTREACH_KEY, OUTREACH_EVENT, callback);
}

export function getOutreachSnapshot() {
  try {
    return window.localStorage.getItem(OUTREACH_KEY) ?? "[]";
  } catch {
    return OUTREACH_STORAGE_UNAVAILABLE;
  }
}

export function getServerOutreachSnapshot() {
  return "[]";
}

function isOutreachRecord(item: unknown): item is Record<string, unknown> & { startupId: string; startupName: string } {
  return Boolean(
    item
    && typeof item === "object"
    && !Array.isArray(item)
    && typeof (item as Record<string, unknown>).startupId === "string"
    && typeof (item as Record<string, unknown>).startupName === "string",
  );
}

function normalizeOutreachStatus(status: unknown): OutreachStatus {
  if (status === "Draft" || status === "Ready to Send" || status === "Test Sent" || status === "Replied" || status === "No Response") {
    return status;
  }
  if (status === "Sent") return "Ready to Send";
  if (status === "Follow-up") return "No Response";
  return "Draft";
}

function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function parseOutreach(snapshot: string): OutreachItem[] {
  try {
    const parsed: unknown = JSON.parse(snapshot);
    return Array.isArray(parsed)
      ? parsed.filter(isOutreachRecord).map((item) => {
        const createdAt = typeof item.createdAt === "string"
          ? item.createdAt
          : typeof item.updatedAt === "string" ? item.updatedAt : "";
        return {
          id: typeof item.id === "string" ? item.id : item.startupId,
          startupId: item.startupId,
          startupName: item.startupName,
          founderName: typeof item.founderName === "string" ? item.founderName : "",
          subject: typeof item.subject === "string" ? item.subject : "",
          email: "",
          draft: typeof item.draft === "string" ? item.draft : "",
          status: normalizeOutreachStatus(item.status),
          createdAt,
          followUpDate: isDateOnly(item.followUpDate) ? item.followUpDate : "",
          updatedAt: typeof item.updatedAt === "string" ? item.updatedAt : createdAt,
        };
      })
      : [];
  } catch {
    return [];
  }
}

export function readOutreach(): OutreachItem[] {
  return parseOutreach(getOutreachSnapshot());
}

export function writeOutreach(items: OutreachItem[]) {
  window.localStorage.setItem(OUTREACH_KEY, JSON.stringify(items));
  window.dispatchEvent(new Event(OUTREACH_EVENT));
}

export type UserProfile = {
  name: string;
  role: string;
  company: string;
  email: string;
  linkedin: string;
  goal: string;
  education: string;
  university: string;
  skills: string[];
  interests: string[];
  preferredLocations: string[];
  experience: string;
  projects: string;
  resume: {
    fileName: string;
    text: string;
    extractedAt: string;
  };
};

export const defaultProfile: UserProfile = {
  name: "",
  role: "",
  company: "",
  email: "",
  linkedin: "",
  goal: "",
  education: "",
  university: "",
  skills: [],
  interests: [],
  preferredLocations: [],
  experience: "",
  projects: "",
  resume: {
    fileName: "",
    text: "",
    extractedAt: "",
  },
};

export function subscribeProfile(callback: () => void) {
  return subscribeToKey(PROFILE_KEY, PROFILE_EVENT, callback);
}

export function getProfileSnapshot() {
  try {
    return window.localStorage.getItem(PROFILE_KEY) ?? JSON.stringify(defaultProfile);
  } catch {
    return PROFILE_STORAGE_UNAVAILABLE;
  }
}

export function getServerProfileSnapshot() {
  return JSON.stringify(defaultProfile);
}

export function parseProfile(snapshot: string): UserProfile {
  try {
    const parsed: unknown = JSON.parse(snapshot);
    if (!parsed || typeof parsed !== "object") return defaultProfile;
    const stored = parsed as Partial<UserProfile>;
    const storedResume: Partial<UserProfile["resume"]> = stored.resume && typeof stored.resume === "object" ? stored.resume : {};
    return {
      name: typeof stored.name === "string" ? stored.name : defaultProfile.name,
      role: typeof stored.role === "string" ? stored.role : defaultProfile.role,
      company: typeof stored.company === "string" ? stored.company : defaultProfile.company,
      email: typeof stored.email === "string" ? stored.email : defaultProfile.email,
      linkedin: typeof stored.linkedin === "string" ? stored.linkedin : defaultProfile.linkedin,
      goal: typeof stored.goal === "string" ? stored.goal : defaultProfile.goal,
      education: typeof stored.education === "string" ? stored.education : "",
      university: typeof stored.university === "string" ? stored.university : "",
      skills: Array.isArray(stored.skills) ? stored.skills.filter((item): item is string => typeof item === "string") : [],
      interests: Array.isArray(stored.interests) ? stored.interests.filter((item): item is string => typeof item === "string") : [],
      preferredLocations: Array.isArray(stored.preferredLocations) ? stored.preferredLocations.filter((item): item is string => typeof item === "string") : [],
      resume: {
        fileName: typeof storedResume.fileName === "string" ? storedResume.fileName : "",
        text: typeof storedResume.text === "string" ? storedResume.text : "",
        extractedAt: typeof storedResume.extractedAt === "string" ? storedResume.extractedAt : "",
      },
      experience: typeof stored.experience === "string" ? stored.experience : "",
      projects: typeof stored.projects === "string" ? stored.projects : "",
    };
  } catch {
    return defaultProfile;
  }
}

export function readProfile(): UserProfile {
  return parseProfile(getProfileSnapshot());
}

export function writeProfile(profile: UserProfile) {
  window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  window.dispatchEvent(new Event(PROFILE_EVENT));
}
