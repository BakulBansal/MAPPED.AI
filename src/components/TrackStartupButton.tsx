"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Plus } from "lucide-react";
import { getOutreachSnapshot, getServerOutreachSnapshot, parseOutreach, subscribeOutreach, writeOutreach } from "@/lib/storage";
import type { StartupRecord } from "@/lib/startups";

export default function TrackStartupButton({ startup }: { startup: Pick<StartupRecord, "id" | "name" | "founderName"> }) {
  const [added, setAdded] = useState(false);
  const [error, setError] = useState("");
  const snapshot = useSyncExternalStore(subscribeOutreach, getOutreachSnapshot, getServerOutreachSnapshot);
  const tracked = added || parseOutreach(snapshot).some((item) => item.startupId === startup.id);

  function addToTracker() {
    try {
      const items = parseOutreach(snapshot);
      if (!items.some((item) => item.startupId === startup.id)) {
        const now = new Date().toISOString();
        writeOutreach([
          {
            id: crypto.randomUUID(),
            startupId: startup.id,
            startupName: startup.name,
            founderName: startup.founderName,
            subject: `Introduction to ${startup.name}`,
            email: "",
            draft: "",
            status: "Draft",
            createdAt: now,
            followUpDate: "",
            updatedAt: now,
          },
          ...items,
        ]);
      }
      setAdded(true);
      setError("");
    } catch {
      setError("This startup could not be saved to local storage.");
    }
  }

  return (
    <span className="track-startup-control">
      <button className="secondary-button" type="button" onClick={addToTracker} disabled={tracked}>
        {tracked ? <Check size={14} /> : <Plus size={14} />}
        {tracked ? "In tracker" : "Add to tracker"}
      </button>
      {error && <span className="tracker-action-error" role="alert">{error}</span>}
    </span>
  );
}
