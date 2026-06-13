"use client";

import { useEffect, useState } from "react";
import type { Rotation, PerformanceReport } from "@/lib/types";
import { PerformanceReportModal } from "@/components/PerformanceReportModal";

export default function CheckInPage() {
  const [rotations, setRotations] = useState<Rotation[]>([]);
  const [rotationId, setRotationId] = useState("");
  const [saved, setSaved] = useState(false);
  const [performanceReport, setPerformanceReport] = useState<PerformanceReport | null>(null);
  const [form, setForm] = useState({
    date: new Date().toISOString().split("T")[0],
    uworldTotal: 40,
    uworldIncorrect: 0,
    ankiIncorrects: 0,
    omeVideosCompleted: 0,
    uworldSystem: "",
    ankiCardsReviewed: "",
    ankiNewCards: "",
    studyMinutes: "",
    focusRating: 3,
    nbmeForm: "",
    nbmeScore: "",
  });

  useEffect(() => {
    fetch("/api/rotations").then((r) => r.json()).then((r: Rotation[]) => {
      setRotations(r);
      const active = r.find((x) => x.status === "active");
      if (active) setRotationId(active.id);
    });
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rotationId) return;

    const res = await fetch("/api/check-ins", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        rotationId,
        date: form.date,
        uworldTotal: form.uworldTotal,
        uworldIncorrect: form.uworldIncorrect,
        ankiIncorrects: form.ankiIncorrects,
        omeVideosCompleted: form.omeVideosCompleted,
        uworldSystem: form.uworldSystem || null,
        ankiCardsReviewed: form.ankiCardsReviewed ? +form.ankiCardsReviewed : null,
        ankiNewCards: form.ankiNewCards ? +form.ankiNewCards : null,
        studyMinutes: form.studyMinutes ? +form.studyMinutes : null,
        focusRating: form.focusRating,
        nbmeForm: form.nbmeForm || null,
        nbmeScore: form.nbmeScore ? +form.nbmeScore : null,
      }),
    });
    const data = await res.json();
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
    if (data.performanceReport) {
      setPerformanceReport(data.performanceReport);
    }
  }

  async function updatePlanFromModal() {
    if (!rotationId) return;
    await fetch(`/api/rotations/${rotationId}/adapt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: form.date }),
    });
    setPerformanceReport(null);
  }

  const accuracy = form.uworldTotal > 0
    ? Math.round(((form.uworldTotal - form.uworldIncorrect) / form.uworldTotal) * 100)
    : 0;

  return (
    <div className="space-y-6 max-w-xl">
      <h1 className="text-2xl font-bold">Daily Check-in</h1>
      <p className="text-sm text-[var(--muted)]">
        Log today&apos;s units (questions, Anki, OME). A performance snapshot appears after submit — then press Update training plan on the dashboard when ready.
      </p>

      <form onSubmit={submit} className="card space-y-4">
        <div>
          <label className="label">Rotation</label>
          <select className="input" value={rotationId} onChange={(e) => setRotationId(e.target.value)} required>
            <option value="">Select rotation...</option>
            {rotations.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="label">Date</label>
          <input type="date" className="input" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">UWorld Questions Completed *</label>
            <input type="number" className="input" min={0} value={form.uworldTotal} onChange={(e) => setForm({ ...form, uworldTotal: +e.target.value })} required />
          </div>
          <div>
            <label className="label">UWorld Incorrect *</label>
            <input type="number" className="input" min={0} value={form.uworldIncorrect} onChange={(e) => setForm({ ...form, uworldIncorrect: +e.target.value })} required />
          </div>
        </div>
        {form.uworldTotal > 0 && (
          <p className="text-sm text-[var(--muted)]">Block accuracy: {accuracy}%</p>
        )}

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Anki Incorrects (Again) *</label>
            <input type="number" className="input" min={0} value={form.ankiIncorrects} onChange={(e) => setForm({ ...form, ankiIncorrects: +e.target.value })} required />
          </div>
          <div>
            <label className="label">OME Videos Completed *</label>
            <input type="number" className="input" min={0} value={form.omeVideosCompleted} onChange={(e) => setForm({ ...form, omeVideosCompleted: +e.target.value })} required />
          </div>
        </div>

        <hr className="border-[var(--border)]" />
        <p className="text-xs text-[var(--muted)] uppercase font-semibold">Optional</p>

        <div>
          <label className="label">UWorld System/Topic</label>
          <input className="input" value={form.uworldSystem} onChange={(e) => setForm({ ...form, uworldSystem: e.target.value })} placeholder="Cardiology" />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Anki Cards Reviewed</label>
            <input type="number" className="input" value={form.ankiCardsReviewed} onChange={(e) => setForm({ ...form, ankiCardsReviewed: e.target.value })} />
          </div>
          <div>
            <label className="label">Anki New Cards</label>
            <input type="number" className="input" value={form.ankiNewCards} onChange={(e) => setForm({ ...form, ankiNewCards: e.target.value })} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Study Minutes</label>
            <input type="number" className="input" value={form.studyMinutes} onChange={(e) => setForm({ ...form, studyMinutes: e.target.value })} />
          </div>
          <div>
            <label className="label">Focus/Energy (1-5)</label>
            <input type="range" min={1} max={5} value={form.focusRating} onChange={(e) => setForm({ ...form, focusRating: +e.target.value })} className="w-full" />
            <span className="text-sm">{form.focusRating}/5</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">NBME Form</label>
            <input className="input" value={form.nbmeForm} onChange={(e) => setForm({ ...form, nbmeForm: e.target.value })} placeholder="IM Form 5" />
          </div>
          <div>
            <label className="label">NBME Score (%)</label>
            <input type="number" className="input" min={0} max={100} value={form.nbmeScore} onChange={(e) => setForm({ ...form, nbmeScore: e.target.value })} />
          </div>
        </div>

        <button type="submit" className="btn btn-primary w-full">
          {saved ? "Saved!" : "Submit Check-in"}
        </button>
      </form>

      {performanceReport && (
        <PerformanceReportModal
          report={performanceReport}
          onClose={() => setPerformanceReport(null)}
          onUpdatePlan={updatePlanFromModal}
        />
      )}
    </div>
  );
}
