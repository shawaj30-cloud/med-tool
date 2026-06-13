"use client";

import { useEffect, useState } from "react";
import type { CoreConcept, PerformanceReport } from "@/lib/types";
import { PerformanceReportModal } from "./PerformanceReportModal";

interface Props {
  rotationId: string;
  date: string;
  onClose: () => void;
  onComplete?: () => void;
}

export function CoreConceptReviewModal({ rotationId, date, onClose, onComplete }: Props) {
  const [concepts, setConcepts] = useState<CoreConcept[]>([]);
  const [index, setIndex] = useState(0);
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [performanceReport, setPerformanceReport] = useState<PerformanceReport | null>(null);

  useEffect(() => {
    fetch(`/api/day-concepts?rotationId=${rotationId}&date=${date}`)
      .then((r) => r.json())
      .then((d) => {
        setConcepts(d.concepts ?? []);
        setLoading(false);
      });
  }, [rotationId, date]);

  const current = concepts[index];

  async function finish() {
    setSaving(true);
    const assessments = concepts.map((c) => ({
      topicSlug: c.topicSlug,
      conceptId: c.id,
      conceptTitle: c.title,
      rating: ratings[`${c.topicSlug}:${c.id}`] ?? 3,
    }));

    const res = await fetch("/api/concept-assessments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rotationId, date, assessments }),
    });
    const data = await res.json();
    setSaving(false);
    if (data.performanceReport) {
      setPerformanceReport(data.performanceReport);
    } else {
      onComplete?.();
      onClose();
    }
  }

  function handleRating(r: number) {
    if (!current) return;
    const key = `${current.topicSlug}:${current.id}`;
    setRatings((prev) => ({ ...prev, [key]: r }));
    if (index < concepts.length - 1) {
      setIndex((i) => i + 1);
    }
  }

  if (performanceReport) {
    return (
      <PerformanceReportModal
        report={performanceReport}
        onClose={() => {
          onComplete?.();
          onClose();
        }}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 space-y-4">
        <div className="flex justify-between items-start">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Core concepts review</h2>
            <p className="text-xs text-slate-500">
              {loading ? "Loading…" : `${index + 1} of ${concepts.length}`}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none">
            ×
          </button>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500">Loading today&apos;s concepts…</p>
        ) : concepts.length === 0 ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">No linked OBGYN concepts for today&apos;s OME lessons yet.</p>
            <button type="button" className="btn btn-secondary w-full" onClick={onClose}>
              Close
            </button>
          </div>
        ) : index >= concepts.length - 1 && ratings[`${current?.topicSlug}:${current?.id}`] !== undefined ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">All concepts rated. Save to inform your next plan update.</p>
            <button type="button" className="btn btn-primary w-full" onClick={finish} disabled={saving}>
              {saving ? "Saving…" : "Save self-assessment"}
            </button>
          </div>
        ) : current ? (
          <>
            <p className="text-xs font-semibold text-teal-700 uppercase">{current.topicTitle}</p>
            <h3 className="font-semibold text-slate-900">{current.title}</h3>
            <p className="text-sm text-slate-700 leading-relaxed">{current.summary}</p>
            <div>
              <p className="text-xs text-slate-500 mb-2">How well do you understand this? (1 = lost, 5 = solid)</p>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((r) => (
                  <button
                    key={r}
                    type="button"
                    className={`flex-1 py-2 rounded-lg border text-sm font-medium ${
                      ratings[`${current.topicSlug}:${current.id}`] === r
                        ? "bg-teal-600 text-white border-teal-600"
                        : "bg-white border-slate-200 hover:border-teal-400"
                    }`}
                    onClick={() => handleRating(r)}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
