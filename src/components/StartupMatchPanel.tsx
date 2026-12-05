"use client";

import { useSyncExternalStore } from "react";
import MatchBreakdown from "@/components/MatchBreakdown";
import { matchStartup } from "@/lib/matching";
import {
  getProfileSnapshot,
  getServerProfileSnapshot,
  parseProfile,
  subscribeProfile,
} from "@/lib/storage";
import type { StartupRecord } from "@/lib/startups";

export default function StartupMatchPanel({ startup }: { startup: StartupRecord }) {
  const snapshot = useSyncExternalStore(subscribeProfile, getProfileSnapshot, getServerProfileSnapshot);
  const profile = parseProfile(snapshot);
  return <div className="detail-match-wrap"><MatchBreakdown result={matchStartup(profile, startup)} /></div>;
}
