export type OutreachStatus = "Draft" | "Sent" | "Replied" | "Follow-up";

export type OutreachItem = {
  id: string;
  startupId: string;
  startupName: string;
  subject: string;
  email: string;
  status: OutreachStatus;
  updatedAt: string;
};

const OUTREACH_KEY = "outreachiq-outreach";
const PROFILE_KEY = "outreachiq-profile";
const OUTREACH_EVENT = "outreachiq-outreach-change";
const PROFILE_EVENT = "outreachiq-profile-change";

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
  return window.localStorage.getItem(OUTREACH_KEY) ?? "[]";
}

export function getServerOutreachSnapshot() {
  return "[]";
}

export function parseOutreach(snapshot: string): OutreachItem[] {
  try {
    const parsed: unknown = JSON.parse(snapshot);
    return Array.isArray(parsed) ? parsed as OutreachItem[] : [];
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
};

export const defaultProfile: UserProfile = {
  name: "Aarav Mehta",
  role: "Founder",
  company: "Northstar Labs",
  email: "aarav@northstarlabs.in",
  linkedin: "linkedin.com/in/aaravmehta",
  goal: "Looking to connect with early-stage founders and explore product partnerships.",
};

export function subscribeProfile(callback: () => void) {
  return subscribeToKey(PROFILE_KEY, PROFILE_EVENT, callback);
}

export function getProfileSnapshot() {
  return window.localStorage.getItem(PROFILE_KEY) ?? JSON.stringify(defaultProfile);
}

export function getServerProfileSnapshot() {
  return JSON.stringify(defaultProfile);
}

export function parseProfile(snapshot: string): UserProfile {
  try {
    const parsed: unknown = JSON.parse(snapshot);
    return parsed && typeof parsed === "object" ? { ...defaultProfile, ...parsed } : defaultProfile;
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
