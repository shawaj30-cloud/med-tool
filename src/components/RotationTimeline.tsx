"use client";

import type { RotationMilestone } from "@/lib/types";
import { MILESTONE_TYPE_COLORS, MILESTONE_TYPE_LABELS } from "@/lib/types";
import { formatMilestoneCountdown, daysUntil } from "@/lib/timeline";

interface RotationTimelineProps {
  milestones: RotationMilestone[];
  startDate: string;
  endDate: string;
  today?: string;
}

export function RotationTimeline({ milestones, startDate, endDate, today }: RotationTimelineProps) {
  const refDate = today ?? new Date().toISOString().split("T")[0];
  const sorted = [...milestones].sort((a, b) => a.date.localeCompare(b.date));

  if (sorted.length === 0) {
    return (
      <p className="text-sm text-[var(--muted)] italic">No milestone dates set. Add shelf and OSCE dates for timeline-aware planning.</p>
    );
  }

  const totalDays = Math.max(daysUntil(startDate, endDate), 1);

  return (
    <div className="space-y-4">
      <div className="relative h-3 bg-slate-100 rounded-full overflow-hidden">
        <div className="absolute inset-y-0 left-0 bg-teal-200 rounded-full" style={{ width: `${Math.min(100, Math.max(0, (daysUntil(startDate, refDate) / totalDays) * 100))}%` }} />
        {sorted.map((m) => {
          const pos = Math.min(100, Math.max(0, (daysUntil(startDate, m.date) / totalDays) * 100));
          return (
            <div
              key={m.id}
              className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border-2 border-white shadow-sm"
              style={{ left: `${pos}%`, background: m.type === "shelf" ? "#f43f5e" : m.type === "osce" ? "#8b5cf6" : "#3b82f6" }}
              title={`${m.label} — ${m.date}`}
            />
          );
        })}
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {sorted.map((m) => {
          const countdown = formatMilestoneCountdown(refDate, m.date);
          const isPast = daysUntil(refDate, m.date) < 0;
          return (
            <div
              key={m.id}
              className={`rounded-xl border p-4 ${MILESTONE_TYPE_COLORS[m.type]} ${isPast ? "opacity-60" : ""}`}
            >
              <p className="text-xs font-semibold uppercase tracking-wide opacity-80">{MILESTONE_TYPE_LABELS[m.type]}</p>
              <p className="font-semibold mt-1">{m.label}</p>
              <p className="text-sm mt-1">{new Date(m.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}</p>
              <p className="text-xs font-medium mt-2">{countdown}</p>
              {m.notes && <p className="text-xs mt-1 opacity-80">{m.notes}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
