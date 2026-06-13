"use client";

import { useEffect, useState } from "react";
import type { Rotation } from "@/lib/types";
import { ERROR_REASONS } from "@/lib/types";

interface Analytics {
  totalMistakes: number;
  contentGapCount: number;
  testTakingGapCount: number;
  systemBreakdown: { system: string; count: number }[];
  reasonBreakdown: { value: string; label: string; category: string; count: number }[];
  rollingAccuracy: { last7: number; last3: number; rotation: number };
  avgAnkiIncorrects: number;
}

export default function AnalyticsPage() {
  const [rotations, setRotations] = useState<Rotation[]>([]);
  const [rotationId, setRotationId] = useState("");
  const [analytics, setAnalytics] = useState<Analytics | null>(null);

  useEffect(() => {
    fetch("/api/rotations").then((r) => r.json()).then((r: Rotation[]) => {
      setRotations(r);
      const active = r.find((x) => x.status === "active");
      if (active) setRotationId(active.id);
    });
  }, []);

  useEffect(() => {
    if (rotationId) {
      fetch(`/api/mistakes?rotationId=${rotationId}&analytics=true`).then((r) => r.json()).then(setAnalytics);
    }
  }, [rotationId]);

  if (!analytics) {
    return (
      <div>
        <h1 className="text-2xl font-bold mb-4">Analytics</h1>
        <select className="input max-w-md" value={rotationId} onChange={(e) => setRotationId(e.target.value)}>
          <option value="">Select rotation...</option>
          {rotations.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
      </div>
    );
  }

  const pct = (n: number) => `${Math.round(n * 100)}%`;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Analytics</h1>
        <select className="input max-w-xs" value={rotationId} onChange={(e) => setRotationId(e.target.value)}>
          {rotations.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
      </div>

      <div className="grid md:grid-cols-4 gap-4">
        <StatCard label="UWorld Accuracy (7d)" value={pct(analytics.rollingAccuracy.last7)} />
        <StatCard label="UWorld Accuracy (3d)" value={pct(analytics.rollingAccuracy.last3)} />
        <StatCard label="Avg Anki Incorrects" value={analytics.avgAnkiIncorrects.toFixed(1)} />
        <StatCard label="Total Mistakes" value={String(analytics.totalMistakes)} />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="card">
          <h2 className="font-semibold mb-3">Content vs Test-Taking Gaps</h2>
          <div className="space-y-2">
            <Bar label="Content gaps" value={analytics.contentGapCount} max={analytics.totalMistakes} color="bg-red-400" />
            <Bar label="Test-taking gaps" value={analytics.testTakingGapCount} max={analytics.totalMistakes} color="bg-amber-400" />
          </div>
          <p className="text-xs text-[var(--muted)] mt-3">
            {analytics.testTakingGapCount > analytics.contentGapCount
              ? "Focus on test-taking strategy — your content knowledge may be stronger than your error pattern suggests."
              : "Focus on content review — missed facts and application errors dominate."}
          </p>
        </div>

        <div className="card">
          <h2 className="font-semibold mb-3">Error Reasons</h2>
          {analytics.reasonBreakdown.filter((r) => r.count > 0).map((r) => (
            <Bar key={r.value} label={r.label} value={r.count} max={analytics.totalMistakes} color={r.category === "content" ? "bg-red-400" : "bg-amber-400"} />
          ))}
        </div>
      </div>

      {analytics.systemBreakdown.length > 0 && (
        <div className="card">
          <h2 className="font-semibold mb-3">Weak Systems</h2>
          {analytics.systemBreakdown.sort((a, b) => b.count - a.count).map((s) => (
            <Bar key={s.system} label={s.system} value={s.count} max={analytics.totalMistakes} color="bg-teal-400" />
          ))}
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="card text-center">
      <p className="text-2xl font-bold text-[var(--primary)]">{value}</p>
      <p className="text-xs text-[var(--muted)] mt-1">{label}</p>
    </div>
  );
}

function Bar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="mb-2">
      <div className="flex justify-between text-sm mb-1">
        <span>{label}</span>
        <span className="text-[var(--muted)]">{value}</span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
