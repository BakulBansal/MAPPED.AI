"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Plus } from "lucide-react";
import { getOutreachSnapshot, getServerOutreachSnapshot, parseOutreach, subscribeOutreach, writeOutreach } from "@/lib/storage";
import type { StartupRecord } from "@/lib/startups";

export default function TrackStartupButton({ startup }: { startup: Pick<StartupRecord, "id" | "name"> }) {
  const [added, setAdded] = useState(false);
  const snapshot = useSyncExternalStore(subscribeOutreach, getOutreachSnapshot, getServerOutreachSnapshot);
  const tracked = added || parseOutreach(snapshot).some((item) => item.startupId === startup.id);

  function addToTracker() {
    const items = parseOutreach(snapshot);
    if (!items.some((item) => item.startupId === startup.id)) {
      writeOutreach([
        {
          id: crypto.randomUUID(),
          startupId: startup.id,
          startupName: startup.name,
          subject: `Introduction to ${startup.name}`,
          email: "",
          status: "Draft",
          updatedAt: new Date().toISOString(),
        },
        ...items,
      ]);
    }
    setAdded(true);
  }

  return (
    <button className="secondary-button" type="button" onClick={addToTracker}>
      {tracked ? <Check size={14} /> : <Plus size={14} />}
      {tracked ? "In tracker" : "Add to tracker"}
    </button>
  );
}
