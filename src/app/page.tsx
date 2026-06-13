"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import type { Rotation, DayPlan, AdaptedDayOutput, RotationMilestone, PerformanceReport } from "@/lib/types";
import { FOCUS_MODE_LABELS, MILESTONE_TYPE_COLORS } from "@/lib/types";
import { RotationTimeline } from "@/components/RotationTimeline";
import { formatMilestoneCountdown } from "@/lib/timeline";
import { PerformanceReportModal } from "@/components/PerformanceReportModal";
import { CoreConceptReviewModal } from "@/components/CoreConceptReviewModal";

interface DashboardData {
  activeRotation: Rotation | null;
  todayPlan: DayPlan | null;
  adaptation: AdaptedDayOutput | null;
  reviewQueue: string[];
  milestones: RotationMilestone[];
  upcomingMilestones: RotationMilestone[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [updating, setUpdating] = useState(false);
  const [performanceReport, setPerformanceReport] = useState<PerformanceReport | null>(null);
  const [showConceptReview, setShowConceptReview] = useState(false);
  const today = new Date().toISOString().split("T")[0];

  const loadDashboard = useCallback(() => {
    fetch("/api/dashboard").then((r) => r.json()).then(setData);
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function updateTrainingPlan() {
    if (!data?.activeRotation) return;
    setUpdating(true);
    const res = await fetch(`/api/rotations/${data.activeRotation.id}/adapt`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: today }),
    });
    const result = await res.json();
    setUpdating(false);
    loadDashboard();
    if (result.performanceReport) {
      setPerformanceReport(result.performanceReport);
    }
  }

  if (!data) return <p className="text-slate-400">Loading...</p>;

  const { activeRotation, todayPlan, adaptation, reviewQueue, milestones, upcomingMilestones } = data;
  const focus = todayPlan?.focusMode ?? adaptation?.focusMode ?? "new_content";
  const units = adaptation?.unitBreakdown;
  const nextUp = upcomingMilestones[0];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <div className="flex gap-2 flex-wrap">
          {activeRotation && (
            <>
              <button
                type="button"
                className="btn btn-primary"
                onClick={updateTrainingPlan}
                disabled={updating}
              >
                {updating ? "Updating…" : "Update training plan"}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowConceptReview(true)}
              >
                Review core concepts
              </button>
            </>
          )}
          {!activeRotation && (
            <Link href="/rotations" className="btn btn-primary">Start a rotation</Link>
          )}
        </div>
      </div>

      {!activeRotation ? (
        <div className="learn-panel text-center py-12">
          <p className="text-slate-500 mb-4">No active rotation. Set your shelf and OSCE dates to begin timeline-aware planning.</p>
          <Link href="/rotations" className="btn btn-primary">Create rotation</Link>
        </div>
      ) : (
        <>
          {nextUp && (
            <div className={`learn-panel border-l-4 ${nextUp.type === "shelf" ? "border-l-rose-400" : nextUp.type === "osce" ? "border-l-violet-400" : "border-l-blue-400"}`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Next milestone</p>
              <div className="flex items-center justify-between mt-1">
                <div>
                  <p className="text-lg font-semibold text-slate-900">{nextUp.label}</p>
                  <p className="text-sm text-slate-500">{new Date(nextUp.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}</p>
                </div>
                <span className={`badge ${MILESTONE_TYPE_COLORS[nextUp.type]} border`}>
                  {formatMilestoneCountdown(today, nextUp.date)}
                </span>
              </div>
            </div>
          )}

          <div className="learn-panel">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold">{activeRotation.name}</h2>
                <p className="text-sm text-slate-500">{activeRotation.specialty}</p>
              </div>
              <span className={`badge badge-${focus === "new_content" ? "new" : focus === "mastery" ? "mastery" : "refresh"}`}>
                {FOCUS_MODE_LABELS[focus]}
              </span>
            </div>
            <p className="text-sm text-slate-700">{todayPlan?.focusExplanation ?? adaptation?.focusExplanation}</p>
            {adaptation?.balanceNote && (
              <p className="mt-2 text-sm bg-teal-50 border border-teal-100 rounded-lg px-3 py-2 text-teal-900">{adaptation.balanceNote}</p>
            )}
            {(todayPlan?.coachingNote ?? adaptation?.coachingNote) && (
              <p className="mt-3 text-sm bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-amber-900">
                {todayPlan?.coachingNote ?? adaptation?.coachingNote}
              </p>
            )}
          </div>

          {milestones.length > 0 && (
            <div className="learn-panel">
              <h3 className="font-semibold mb-3 text-slate-800">Timeline</h3>
              <RotationTimeline
                milestones={milestones}
                startDate={activeRotation.startDate}
                endDate={activeRotation.endDate}
                today={today}
              />
            </div>
          )}

          <div className="learn-panel">
            <h3 className="font-semibold mb-4 text-slate-800">Today&apos;s units</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <p className="font-medium text-slate-800">OME videos</p>
                  <p className="text-sm text-slate-500">{todayPlan?.omeLessons.length ? todayPlan.omeLessons.join("; ") : "None scheduled"}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-teal-700">{units?.omeVideos ?? todayPlan?.omeLessons.length ?? 0}</p>
                  <button type="button" className="text-xs text-teal-600 hover:underline mt-1" onClick={() => setShowConceptReview(true)}>
                    Core concepts →
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <p className="font-medium text-slate-800">UWorld questions</p>
                  <p className="text-sm text-slate-500">{todayPlan?.uworldTopics.join(", ") || "General"}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-teal-700">{units?.uworldQuestions ?? todayPlan?.uworldBlockSize ?? 40}</p>
                  {units && (
                    <p className="text-xs text-slate-500">{units.uworldNewQuestions} new · {units.uworldMasteryQuestions} mastery</p>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-slate-800">Anki cards</p>
                  <p className="text-sm text-slate-500">New + review targets</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-teal-700">{units?.ankiNewCards ?? todayPlan?.ankiNewCardCap ?? 30} new</p>
                  {units && (
                    <p className="text-xs text-slate-500">{units.ankiReviewCards} review · {units.conceptReviewCount} concept checks</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {reviewQueue.length > 0 && (
            <div className="learn-panel">
              <h3 className="font-semibold mb-2 text-slate-800">Review queue</h3>
              <ul className="text-sm space-y-1 text-slate-600">
                {reviewQueue.slice(0, 5).map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex gap-3 flex-wrap">
            <Link href="/check-in" className="btn btn-primary">Daily check-in</Link>
            <Link href="/content" className="btn btn-secondary">Study library</Link>
            <Link href="/osce" className="btn btn-secondary">OSCE practice</Link>
            <Link href="/mistakes" className="btn btn-secondary">Mistake log</Link>
            <Link href="/settings" className="btn btn-secondary">Settings</Link>
          </div>
        </>
      )}

      {performanceReport && (
        <PerformanceReportModal
          report={performanceReport}
          onClose={() => setPerformanceReport(null)}
        />
      )}

      {showConceptReview && activeRotation && (
        <CoreConceptReviewModal
          rotationId={activeRotation.id}
          date={today}
          onClose={() => setShowConceptReview(false)}
          onComplete={loadDashboard}
        />
      )}
    </div>
  );
}
