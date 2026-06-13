"use client";

import { useEffect, useState } from "react";
import type { Rotation, DayPlan, RotationMilestone, MilestoneType } from "@/lib/types";
import { MILESTONE_TYPE_LABELS } from "@/lib/types";
import { suggestUworldTopics } from "@/lib/rotation-templates";
import { RotationTimeline } from "@/components/RotationTimeline";

interface Template {
  specialty: string;
  omeLessons: string[];
  uworldTopics: string[];
}

interface DraftMilestone {
  type: MilestoneType;
  label: string;
  date: string;
  notes: string;
}

type RefreshPhase = "idle" | "loadingSheets" | "confirm" | "refreshing" | "done";

export default function RotationsPage() {
  const [rotations, setRotations] = useState<Rotation[]>([]);
  const [templates, setTemplates] = useState<Record<string, Template>>({});
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [plans, setPlans] = useState<DayPlan[]>([]);
  const [milestones, setMilestones] = useState<RotationMilestone[]>([]);
  const [step, setStep] = useState(1);
  const [editingDay, setEditingDay] = useState<string | null>(null);

  // Google Sheets + refresh state
  const [sheetsUrl, setSheetsUrl] = useState("");
  const [sheetsData, setSheetsData] = useState<string | null>(null);
  const [sheetsError, setSheetsError] = useState<string | null>(null);
  const [suggestion, setSuggestion] = useState("");
  const [refreshPhase, setRefreshPhase] = useState<RefreshPhase>("idle");
  const [refreshMsg, setRefreshMsg] = useState("");

  const [form, setForm] = useState({
    name: "",
    templateKey: "obgyn",
    startDate: new Date().toISOString().split("T")[0],
    endDate: "",
    videosPerDay: 2,
  });

  const [draftMilestones, setDraftMilestones] = useState<DraftMilestone[]>([
    { type: "shelf", label: "Shelf Exam", date: "", notes: "" },
  ]);

  useEffect(() => {
    fetch("/api/rotations").then((r) => r.json()).then(setRotations);
    fetch("/api/templates").then((r) => r.json()).then(setTemplates);
  }, []);

  useEffect(() => {
    if (selectedId) {
      fetch(`/api/rotations/${selectedId}`).then((r) => r.json()).then((d) => {
        setPlans(d.plans ?? []);
        setMilestones(d.milestones ?? []);
      });
    }
  }, [selectedId]);

  function addOsce() {
    setDraftMilestones((prev) => [
      ...prev,
      { type: "osce", label: `OSCE ${prev.filter((m) => m.type === "osce").length + 1}`, date: "", notes: "" },
    ]);
  }

  function addNbme() {
    setDraftMilestones((prev) => [
      ...prev,
      { type: "nbme", label: "NBME Practice Form", date: "", notes: "" },
    ]);
  }

  function updateDraft(i: number, patch: Partial<DraftMilestone>) {
    setDraftMilestones((prev) => prev.map((m, idx) => (idx === i ? { ...m, ...patch } : m)));
  }

  function removeDraft(i: number) {
    setDraftMilestones((prev) => prev.filter((_, idx) => idx !== i));
  }

  const shelfDraft = draftMilestones.find((m) => m.type === "shelf");
  const canProceedStep2 = shelfDraft?.date;

  async function createRotation() {
    const tmpl = templates[form.templateKey];
    const end = form.endDate || (() => {
      const d = new Date(form.startDate);
      d.setDate(d.getDate() + 42);
      return d.toISOString().split("T")[0];
    })();

    const validMilestones = draftMilestones.filter((m) => m.date);

    const res = await fetch("/api/rotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name || `${tmpl?.specialty ?? "Rotation"} Block`,
        specialty: tmpl?.specialty ?? "Internal Medicine",
        startDate: form.startDate,
        endDate: end,
        shelfDate: shelfDraft?.date ?? null,
        milestones: validMilestones,
      }),
    });
    const rotation = await res.json();
    setRotations((prev) => [rotation, ...prev]);
    setSelectedId(rotation.id);

    await fetch(`/api/rotations/${rotation.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        generateSchedule: true,
        videosPerDay: form.videosPerDay,
        omeLessons: tmpl?.omeLessons,
      }),
    });
    const updated = await fetch(`/api/rotations/${rotation.id}`).then((r) => r.json());
    setPlans(updated.plans ?? []);
    setMilestones(updated.milestones ?? []);
    setStep(1);
    setDraftMilestones([{ type: "shelf", label: "Shelf Exam", date: "", notes: "" }]);
  }

  async function updateDayPlan(plan: DayPlan) {
    await fetch(`/api/rotations/${plan.rotationId}/plans`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(plan),
    });
    setPlans((prev) => prev.map((p) => (p.date === plan.date ? plan : p)));
    setEditingDay(null);
  }

  function autoPairUworld(plan: DayPlan) {
    updateDayPlan({ ...plan, uworldTopics: suggestUworldTopics(plan.omeLessons) });
  }

  async function toggleCompleted(plan: DayPlan) {
    const newCompleted = !plan.completed;
    await fetch(`/api/rotations/${plan.rotationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "markDayCompleted", date: plan.date, completed: newCompleted }),
    });
    setPlans((prev) => prev.map((p) => p.date === plan.date ? { ...p, completed: newCompleted } : p));
  }

  async function markAllPastCompleted() {
    if (!selectedId) return;
    const today = new Date().toISOString().split("T")[0];
    const pastDates = plans.filter((p) => p.date < today && !p.completed).map((p) => p.date);
    if (!pastDates.length) return;
    await fetch(`/api/rotations/${selectedId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "bulkMarkCompleted", dates: pastDates }),
    });
    setPlans((prev) => prev.map((p) => pastDates.includes(p.date) ? { ...p, completed: true } : p));
  }

  async function loadSheetsData() {
    setSheetsError(null);
    setRefreshPhase("loadingSheets");
    try {
      const res = await fetch("/api/sheets-proxy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: sheetsUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSheetsError(data.error ?? "Failed to load sheet.");
        setRefreshPhase("idle");
        return;
      }
      setSheetsData(data.csv);
      setRefreshPhase("confirm");
    } catch {
      setSheetsError("Network error fetching sheet.");
      setRefreshPhase("idle");
    }
  }

  async function refreshPlan() {
    if (!selectedId) return;
    setRefreshPhase("refreshing");
    const today = new Date().toISOString().split("T")[0];
    const res = await fetch(`/api/rotations/${selectedId}/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentDate: today, sheetsData: sheetsData ?? undefined, suggestion }),
    });
    const data = await res.json();
    if (res.ok) {
      setPlans(data.plans ?? []);
      setRefreshMsg(`Plan refreshed — ${data.refreshedCount} upcoming days updated.`);
      setRefreshPhase("done");
      setSheetsData(null);
      setSheetsUrl("");
      setSuggestion("");
    } else {
      setSheetsError("Refresh failed. Please try again.");
      setRefreshPhase("confirm");
    }
  }

  function resetRefresh() {
    setRefreshPhase("idle");
    setSheetsData(null);
    setSheetsError(null);
    setSuggestion("");
    setRefreshMsg("");
  }

  const selectedRotation = rotations.find((r) => r.id === selectedId);
  const today = new Date().toISOString().split("T")[0];
  const completedCount = plans.filter((p) => p.completed).length;
  const pastUndoneCount = plans.filter((p) => p.date < today && !p.completed).length;

  return (
    <div className="space-y-8 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Rotations</h1>
        <p className="text-slate-500 mt-1">Set your timeline first — shelf and OSCE dates drive your adaptive study plan.</p>
      </div>

      {/* Wizard */}
      <div className="learn-panel">
        <div className="flex items-center gap-2 mb-6">
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex items-center gap-2 flex-1">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold ${step >= s ? "bg-teal-600 text-white" : "bg-slate-100 text-slate-400"}`}>{s}</div>
              <span className={`text-sm hidden sm:inline ${step >= s ? "text-slate-800 font-medium" : "text-slate-400"}`}>
                {s === 1 ? "Basics" : s === 2 ? "Important Dates" : "Schedule"}
              </span>
              {s < 3 && <div className={`flex-1 h-0.5 ${step > s ? "bg-teal-400" : "bg-slate-100"}`} />}
            </div>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Rotation basics</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="label">Rotation name</label>
                <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="OBGYN Block — Spring 2026" />
              </div>
              <div>
                <label className="label">Specialty</label>
                <select className="input" value={form.templateKey} onChange={(e) => setForm({ ...form, templateKey: e.target.value })}>
                  {Object.entries(templates).map(([key, t]) => (
                    <option key={key} value={key}>{t.specialty}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Start date</label>
                <input type="date" className="input" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
              </div>
              <div>
                <label className="label">End date</label>
                <input type="date" className="input" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} />
              </div>
            </div>
            <button className="btn btn-primary" onClick={() => setStep(2)}>Next: Important dates →</button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold">Important dates</h2>
              <p className="text-sm text-slate-500 mt-1">These dates anchor your study timeline. Add every OSCE and your shelf exam date.</p>
            </div>

            <div className="space-y-3">
              {draftMilestones.map((m, i) => (
                <div key={i} className="grid md:grid-cols-12 gap-3 items-end p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <div className="md:col-span-2">
                    <label className="label">Type</label>
                    <select
                      className="input"
                      value={m.type}
                      onChange={(e) => updateDraft(i, { type: e.target.value as MilestoneType, label: MILESTONE_TYPE_LABELS[e.target.value as MilestoneType] })}
                      disabled={m.type === "shelf" && draftMilestones.filter((x) => x.type === "shelf").length === 1 && i === draftMilestones.findIndex((x) => x.type === "shelf")}
                    >
                      <option value="shelf">Shelf Exam</option>
                      <option value="osce">OSCE</option>
                      <option value="nbme">NBME Form</option>
                      <option value="custom">Other</option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="label">Label</label>
                    <input className="input" value={m.label} onChange={(e) => updateDraft(i, { label: e.target.value })} placeholder="Mid-rotation OSCE" />
                  </div>
                  <div className="md:col-span-3">
                    <label className="label">{m.type === "shelf" ? "Date *" : "Date"}</label>
                    <input type="date" className="input" value={m.date} onChange={(e) => updateDraft(i, { date: e.target.value })} required={m.type === "shelf"} />
                  </div>
                  <div className="md:col-span-3">
                    <label className="label">Notes</label>
                    <input className="input" value={m.notes} onChange={(e) => updateDraft(i, { notes: e.target.value })} placeholder="Optional" />
                  </div>
                  <div className="md:col-span-1">
                    {m.type !== "shelf" && (
                      <button type="button" className="text-red-400 hover:text-red-600 text-sm pb-2" onClick={() => removeDraft(i)}>✕</button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2 flex-wrap">
              <button type="button" className="btn btn-secondary" onClick={addOsce}>+ Add OSCE</button>
              <button type="button" className="btn btn-secondary" onClick={addNbme}>+ Add NBME Form</button>
            </div>

            {!canProceedStep2 && (
              <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">Shelf exam date is required for timeline planning.</p>
            )}

            <div className="flex gap-3">
              <button className="btn btn-secondary" onClick={() => setStep(1)}>← Back</button>
              <button className="btn btn-primary" disabled={!canProceedStep2} onClick={() => setStep(3)}>Next: Schedule →</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-lg font-semibold">Study schedule</h2>
            <div>
              <label className="label">OME videos per day</label>
              <input type="number" className="input max-w-xs" min={1} max={5} value={form.videosPerDay} onChange={(e) => setForm({ ...form, videosPerDay: +e.target.value })} />
            </div>
            <div className="bg-teal-50 border border-teal-100 rounded-xl p-4 text-sm">
              <p className="font-medium text-teal-900">Ready to create</p>
              <p className="text-teal-700 mt-1">{draftMilestones.filter((m) => m.date).length} milestone dates · {form.videosPerDay} videos/day</p>
              <p className="text-teal-600 mt-1 text-xs">The schedule automatically shifts to mastery mode 2 weeks before your shelf and review mode 1 week before.</p>
            </div>
            <div className="flex gap-3">
              <button className="btn btn-secondary" onClick={() => setStep(2)}>← Back</button>
              <button className="btn btn-primary" onClick={createRotation}>Create rotation & generate schedule</button>
            </div>
          </div>
        )}
      </div>

      {rotations.length > 0 && (
        <div className="learn-panel">
          <label className="label">Active rotation</label>
          <select className="input max-w-md" value={selectedId ?? ""} onChange={(e) => setSelectedId(e.target.value)}>
            <option value="">Choose...</option>
            {rotations.map((r) => (
              <option key={r.id} value={r.id}>{r.name} ({r.status})</option>
            ))}
          </select>
        </div>
      )}

      {selectedRotation && milestones.length > 0 && (
        <div className="learn-panel">
          <h2 className="text-lg font-semibold mb-4">Rotation timeline</h2>
          <RotationTimeline
            milestones={milestones}
            startDate={selectedRotation.startDate}
            endDate={selectedRotation.endDate}
          />
        </div>
      )}

      {/* Retroactive progress + plan refresh */}
      {selectedId && plans.length > 0 && (
        <div className="learn-panel space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Refresh study plan</h2>
            <p className="text-sm text-slate-500 mt-1">
              If you started this rotation a while ago, mark past days as completed and optionally paste your error log — the plan will regenerate from today based on where you actually are.
            </p>
          </div>

          {/* Retroactive bulk mark */}
          {pastUndoneCount > 0 && (
            <div className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl">
              <div className="flex-1 text-sm text-amber-800">
                {pastUndoneCount} past day{pastUndoneCount !== 1 ? "s" : ""} not yet marked as completed.
              </div>
              <button className="btn btn-secondary text-xs" onClick={markAllPastCompleted}>
                Mark all past days done
              </button>
            </div>
          )}

          {completedCount > 0 && (
            <p className="text-sm text-slate-600">{completedCount} of {plans.length} days completed.</p>
          )}

          {/* Google Sheets error log */}
          {refreshPhase === "idle" || refreshPhase === "loadingSheets" ? (
            <div className="space-y-3">
              <div>
                <label className="label">Error log (Google Sheets URL) — optional</label>
                <div className="flex gap-2">
                  <input
                    className="input flex-1"
                    placeholder="https://docs.google.com/spreadsheets/d/..."
                    value={sheetsUrl}
                    onChange={(e) => setSheetsUrl(e.target.value)}
                  />
                  {sheetsUrl && (
                    <button
                      className="btn btn-secondary"
                      disabled={refreshPhase === "loadingSheets"}
                      onClick={loadSheetsData}
                    >
                      {refreshPhase === "loadingSheets" ? "Loading..." : "Load"}
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-1">Sheet must be set to &quot;Anyone with the link can view.&quot;</p>
                {sheetsError && <p className="text-sm text-red-600 mt-1">{sheetsError}</p>}
              </div>
              <button className="btn btn-primary" onClick={() => setRefreshPhase("confirm")}>
                Refresh plan without error log →
              </button>
            </div>
          ) : refreshPhase === "confirm" ? (
            <div className="space-y-4 p-4 bg-teal-50 border border-teal-200 rounded-xl">
              {sheetsData ? (
                <p className="text-sm font-medium text-teal-900">Your error log has been loaded ({sheetsData.length.toLocaleString()} characters).</p>
              ) : (
                <p className="text-sm font-medium text-teal-900">Ready to reconfigure your plan from today.</p>
              )}
              <p className="text-sm text-teal-700">
                Is this data current and should the plan be reconfigured? The tool will regenerate all upcoming days starting from where your completed lessons left off.
              </p>
              <div>
                <label className="label">Suggestions for the updated plan (optional)</label>
                <textarea
                  className="input h-20"
                  placeholder="e.g. I keep missing Ob questions on placenta previa. I want more GYN oncology. I'd like fewer videos per day this week."
                  value={suggestion}
                  onChange={(e) => setSuggestion(e.target.value)}
                />
              </div>
              <div className="flex gap-3">
                <button className="btn btn-primary" onClick={refreshPlan}>Yes, refresh my plan</button>
                <button className="btn btn-secondary" onClick={resetRefresh}>Cancel</button>
              </div>
            </div>
          ) : refreshPhase === "refreshing" ? (
            <div className="p-4 bg-slate-50 rounded-xl text-sm text-slate-600 animate-pulse">Regenerating your study plan...</div>
          ) : refreshPhase === "done" ? (
            <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-xl">
              <span className="text-sm text-green-800 flex-1">{refreshMsg}</span>
              <button className="btn btn-secondary text-xs" onClick={resetRefresh}>Dismiss</button>
            </div>
          ) : null}
        </div>
      )}

      {plans.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold text-slate-800">Daily schedule ({plans.length} days)</h2>
          {plans.map((plan) => (
            <div
              key={plan.date}
              className={`learn-panel ${plan.completed ? "opacity-60" : ""}`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-teal-600 cursor-pointer"
                    checked={plan.completed}
                    onChange={() => toggleCompleted(plan)}
                    title={plan.completed ? "Mark as not done" : "Mark as completed"}
                  />
                  <div>
                    <span className={`font-medium ${plan.completed ? "line-through text-slate-400" : ""}`}>
                      {new Date(plan.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
                    </span>
                    <span className={`ml-2 text-xs px-2 py-0.5 rounded-full font-medium ${
                      plan.focusMode === "refresh" ? "bg-rose-100 text-rose-700" :
                      plan.focusMode === "mastery" ? "bg-amber-100 text-amber-700" :
                      "bg-teal-100 text-teal-700"
                    }`}>
                      {plan.focusMode === "new_content" ? "New content" : plan.focusMode === "mastery" ? "Mastery" : "Review"}
                    </span>
                  </div>
                </div>
                {!plan.completed && (
                  <div className="flex gap-2">
                    <button className="btn btn-secondary text-xs" onClick={() => autoPairUworld(plan)}>Auto-pair UWorld</button>
                    <button className="btn btn-secondary text-xs" onClick={() => setEditingDay(editingDay === plan.date ? null : plan.date)}>
                      {editingDay === plan.date ? "Close" : "Edit"}
                    </button>
                  </div>
                )}
              </div>
              {plan.focusExplanation && !plan.completed && (
                <p className="text-xs text-slate-400 mb-2 ml-7">{plan.focusExplanation}</p>
              )}
              {plan.coachingNote && !plan.completed && (
                <p className="text-xs text-teal-700 bg-teal-50 rounded-lg px-3 py-2 mb-2 ml-7">{plan.coachingNote}</p>
              )}
              {editingDay === plan.date ? (
                <DayPlanEditor plan={plan} onSave={updateDayPlan} />
              ) : !plan.completed ? (
                <div className="ml-7">
                  <p className="text-sm text-slate-600"><span className="font-medium text-slate-800">OME:</span> {plan.omeLessons.join(" · ") || "—"}</p>
                  <p className="text-sm text-slate-600 mt-1"><span className="font-medium text-slate-800">UWorld:</span> {plan.uworldTopics.join(", ") || "—"}</p>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function DayPlanEditor({ plan, onSave }: { plan: DayPlan; onSave: (p: DayPlan) => void }) {
  const [ome, setOme] = useState(plan.omeLessons.join("\n"));
  const [uw, setUw] = useState(plan.uworldTopics.join(", "));

  return (
    <div className="space-y-3 mt-2 ml-7">
      <div>
        <label className="label">OME lessons (one per line)</label>
        <textarea className="input h-24" value={ome} onChange={(e) => setOme(e.target.value)} />
      </div>
      <div>
        <label className="label">UWorld topics</label>
        <input className="input" value={uw} onChange={(e) => setUw(e.target.value)} />
      </div>
      <button className="btn btn-primary" onClick={() => onSave({
        ...plan,
        omeLessons: ome.split("\n").map((s) => s.trim()).filter(Boolean),
        uworldTopics: uw.split(",").map((s) => s.trim()).filter(Boolean),
      })}>Save day</button>
    </div>
  );
}
