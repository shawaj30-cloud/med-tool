"use client";

import type { PerformanceReport } from "@/lib/types";
import { FOCUS_MODE_LABELS } from "@/lib/types";

interface Props {
  report: PerformanceReport;
  onClose: () => void;
  onUpdatePlan?: () => void;
}

export function PerformanceReportModal({ report, onClose, onUpdatePlan }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
        <div className="flex justify-between items-start">
          <h2 className="text-lg font-semibold text-slate-900">Performance snapshot</h2>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600 text-xl leading-none">
            ×
          </button>
        </div>

        <p className="text-sm text-slate-700">{report.summary}</p>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-slate-50 rounded-lg p-3">
            <p className="text-xs text-slate-500 uppercase font-semibold">UWorld (7d)</p>
            <p className="text-xl font-bold text-teal-700">{Math.round(report.uworldAccuracy7d * 100)}%</p>
          </div>
          <div className="bg-slate-50 rounded-lg p-3">
            <p className="text-xs text-slate-500 uppercase font-semibold">Anki again/day</p>
            <p className="text-xl font-bold text-teal-700">{Math.round(report.avgAnkiIncorrects)}</p>
          </div>
          <div className="bg-slate-50 rounded-lg p-3">
            <p className="text-xs text-slate-500 uppercase font-semibold">OME progress</p>
            <p className="text-xl font-bold text-teal-700">
              {Math.round(report.omeProgressPct * 100)}%
              <span className="text-sm font-normal text-slate-500"> / {Math.round(report.omeExpectedPct * 100)}% expected</span>
            </p>
          </div>
          <div className="bg-slate-50 rounded-lg p-3">
            <p className="text-xs text-slate-500 uppercase font-semibold">Recommended focus</p>
            <p className="text-sm font-semibold text-slate-800">{FOCUS_MODE_LABELS[report.focusMode]}</p>
          </div>
        </div>

        {report.weakConcepts.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Weak concepts (self-assessment)</p>
            <ul className="text-sm text-slate-600 space-y-1">
              {report.weakConcepts.slice(0, 5).map((c, i) => (
                <li key={i}>{c.conceptTitle} — rated {c.rating}/5</li>
              ))}
            </ul>
          </div>
        )}

        {report.weakTopicsFromSheet.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-slate-500 uppercase mb-1">Quiz sheet weak areas</p>
            <p className="text-sm text-slate-600">{report.weakTopicsFromSheet.join(", ")}</p>
            {report.sheetSummary && <p className="text-xs text-slate-500 mt-1">{report.sheetSummary}</p>}
          </div>
        )}

        <p className="text-sm bg-teal-50 border border-teal-100 rounded-lg px-3 py-2 text-teal-900">{report.balanceNote}</p>

        {report.coachingNote && (
          <p className="text-sm bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-amber-900">{report.coachingNote}</p>
        )}

        <div className="flex gap-2 pt-2">
          {onUpdatePlan && (
            <button type="button" className="btn btn-primary flex-1" onClick={onUpdatePlan}>
              Update training plan
            </button>
          )}
          <button type="button" className="btn btn-secondary flex-1" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
