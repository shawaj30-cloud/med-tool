"use client";

import { useEffect, useState } from "react";
import type { Rotation, MistakeEntry, PerformanceReport } from "@/lib/types";
import { ERROR_REASONS } from "@/lib/types";
import { PerformanceReportModal } from "@/components/PerformanceReportModal";

export default function MistakesPage() {
  const [rotations, setRotations] = useState<Rotation[]>([]);
  const [rotationId, setRotationId] = useState("");
  const [mistakes, setMistakes] = useState<MistakeEntry[]>([]);
  const [performanceReport, setPerformanceReport] = useState<PerformanceReport | null>(null);
  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    qid: "",
    systemTag: "",
    errorReasons: [] as string[],
    learningNote: "",
  });

  useEffect(() => {
    fetch("/api/rotations").then((r) => r.json()).then((r: Rotation[]) => {
      setRotations(r);
      const active = r.find((x) => x.status === "active");
      if (active) setRotationId(active.id);
    });
  }, []);

  useEffect(() => {
    if (rotationId) {
      fetch(`/api/mistakes?rotationId=${rotationId}`).then((r) => r.json()).then(setMistakes);
    }
  }, [rotationId]);

  function toggleReason(reason: string) {
    setForm((prev) => ({
      ...prev,
      errorReasons: prev.errorReasons.includes(reason)
        ? prev.errorReasons.filter((r) => r !== reason)
        : [...prev.errorReasons, reason],
    }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rotationId || !form.qid || form.errorReasons.length === 0) return;

    const res = await fetch("/api/mistakes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rotationId,
        date: form.date,
        qid: form.qid,
        systemTag: form.systemTag || "General",
        errorReasons: form.errorReasons,
        learningNote: form.learningNote || null,
      }),
    });
    const data = await res.json();
    setMistakes((prev) => [data.entry, ...prev]);
    setForm({ ...form, qid: "", learningNote: "", errorReasons: [] });
    if (data.performanceReport) {
      setPerformanceReport(data.performanceReport);
    }
  }

  async function remove(id: string) {
    await fetch(`/api/mistakes?id=${id}`, { method: "DELETE" });
    setMistakes((prev) => prev.filter((m) => m.id !== id));
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Mistake Log</h1>
      <p className="text-sm text-[var(--muted)]">Track why you missed UWorld questions — content gaps vs test-taking patterns.</p>

      <div className="card max-w-xl space-y-4">
        <div>
          <label className="label">Rotation</label>
          <select className="input" value={rotationId} onChange={(e) => setRotationId(e.target.value)}>
            <option value="">Select...</option>
            {rotations.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Date</label>
              <input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <label className="label">UWorld QID *</label>
              <input className="input" value={form.qid} onChange={(e) => setForm({ ...form, qid: e.target.value })} placeholder="12345" required />
            </div>
          </div>
          <div>
            <label className="label">System/Topic</label>
            <input className="input" value={form.systemTag} onChange={(e) => setForm({ ...form, systemTag: e.target.value })} placeholder="Cardiology" />
          </div>
          <div>
            <label className="label">Why did you miss it? *</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {ERROR_REASONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => toggleReason(r.value)}
                  className={`px-3 py-1 rounded-full text-xs border ${
                    form.errorReasons.includes(r.value)
                      ? r.category === "content" ? "bg-red-100 border-red-300 text-red-800" : "bg-amber-100 border-amber-300 text-amber-800"
                      : "border-[var(--border)] text-[var(--muted)]"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="label">Learning Note</label>
            <textarea className="input h-20" value={form.learningNote} onChange={(e) => setForm({ ...form, learningNote: e.target.value })} placeholder="What to remember..." />
          </div>
          <button type="submit" className="btn btn-primary">Add Mistake</button>
        </form>
      </div>

      {mistakes.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold">Recent Mistakes ({mistakes.length})</h2>
          {mistakes.map((m) => (
            <div key={m.id} className="card flex justify-between items-start">
              <div>
                <p className="font-medium">QID {m.qid} — {m.systemTag}</p>
                <p className="text-sm text-[var(--muted)]">{m.date}</p>
                <div className="flex flex-wrap gap-1 mt-1">
                  {m.errorReasons.map((r) => (
                    <span key={r} className="badge badge-mastery text-xs">{r.replace(/_/g, " ")}</span>
                  ))}
                </div>
                {m.learningNote && <p className="text-sm mt-1">{m.learningNote}</p>}
                {m.ankiTags.length > 0 && (
                  <p className="text-xs text-[var(--muted)] mt-1">Anki: {m.ankiTags.join(", ")}</p>
                )}
              </div>
              <button className="text-red-500 text-sm" onClick={() => remove(m.id)}>Remove</button>
            </div>
          ))}
        </div>
      )}
      {performanceReport && (
        <PerformanceReportModal
          report={performanceReport}
          onClose={() => setPerformanceReport(null)}
          onUpdatePlan={async () => {
            if (rotationId) {
              await fetch(`/api/rotations/${rotationId}/adapt`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ date: form.date }),
              });
            }
            setPerformanceReport(null);
          }}
        />
      )}
    </div>
  );
}
