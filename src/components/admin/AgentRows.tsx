"use client";
import { useState } from "react";
import type { Agent } from "@/lib/settings";

export function AgentRows({ agents }: { agents: Agent[] }) {
  const [rows, setRows] = useState<Agent[]>(agents.length ? agents : [{ name: "", license: "", title: "" }]);
  return (
    <div className="mt-4 space-y-2">
      {rows.map((a, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-[1.2fr_1fr_1fr_auto]">
          <input name="agent_name" defaultValue={a.name} placeholder="Agent name" aria-label="Agent name" className="field" />
          <input name="agent_license" defaultValue={a.license} placeholder="Michigan license #" aria-label="License number" className="field" />
          <input name="agent_title" defaultValue={a.title ?? ""} placeholder="Title (e.g. Salesperson)" aria-label="Title" className="field" />
          <button type="button" onClick={() => setRows(rows.filter((_, j) => j !== i))} className="px-3 text-sm text-ash hover:text-burgundy" aria-label="Remove agent">Remove</button>
        </div>
      ))}
      <button type="button" onClick={() => setRows([...rows, { name: "", license: "", title: "" }])} className="text-sm underline">+ Add agent</button>
    </div>
  );
}
