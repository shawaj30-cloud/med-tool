"use client";

import { useEffect, useState } from "react";
import type { Rotation } from "@/lib/types";

export default function SettingsPage() {
  const [rotations, setRotations] = useState<Rotation[]>([]);
  const [rotationId, setRotationId] = useState("");
  const [quizSheetUrl, setQuizSheetUrl] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/rotations").then((r) => r.json()).then((r: Rotation[]) => {
      setRotations(r);
      const active = r.find((x) => x.status === "active");
      if (active) {
        setRotationId(active.id);
        setQuizSheetUrl(active.quizSheetUrl ?? "");
      }
    });
  }, []);

  useEffect(() => {
    const rot = rotations.find((r) => r.id === rotationId);
    if (rot) setQuizSheetUrl(rot.quizSheetUrl ?? "");
  }, [rotationId, rotations]);

  async function save() {
    if (!rotationId) return;
    await fetch(`/api/rotations/${rotationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quizSheetUrl: quizSheetUrl.trim() || null }),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
    const updated = await fetch("/api/rotations").then((r) => r.json());
    setRotations(updated);
  }

  return (
    <div className="space-y-6 max-w-xl">
      <h1 className="text-2xl font-bold">Settings</h1>
      <p className="text-sm text-slate-500">
        Configure quiz feedback integration and view model defaults. Press &quot;Update training plan&quot; on the dashboard after changing settings or logging data.
      </p>

      <div className="card space-y-4">
        <h2 className="font-semibold text-slate-800">Quiz feedback (Google Sheet)</h2>
        <p className="text-sm text-slate-600">
          Link a Google Sheet with your UWorld/quiz error log. The sheet must be shared as &quot;Anyone with the link can view.&quot;
          Weak topics are pulled when you update your training plan.
        </p>
        <div>
          <label className="label">Rotation</label>
          <select className="input" value={rotationId} onChange={(e) => setRotationId(e.target.value)}>
            <option value="">Select rotation…</option>
            {rotations.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Google Sheets URL</label>
          <input
            className="input"
            value={quizSheetUrl}
            onChange={(e) => setQuizSheetUrl(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/...?gid=..."
          />
          {!quizSheetUrl.includes("gid=") && quizSheetUrl.includes("spreadsheets") && (
            <p className="text-xs text-amber-700 mt-1">
              Multi-tab sheet detected — open the <strong>Mistake Log</strong> tab and paste that URL (must include <code className="bg-amber-50 px-1 rounded">gid=</code>).
            </p>
          )}
        </div>
        <button type="button" className="btn btn-primary" onClick={save} disabled={!rotationId}>
          {saved ? "Saved!" : "Save quiz sheet link"}
        </button>
      </div>

      <div className="card space-y-3">
        <h2 className="font-semibold text-slate-800">LLM models</h2>
        <p className="text-sm text-slate-600">Set via environment variables in <code className="text-xs bg-slate-100 px-1 rounded">.env.local</code>.</p>
        <dl className="text-sm space-y-2">
          <div className="flex justify-between">
            <dt className="text-slate-500">OSCE (high quality)</dt>
            <dd className="font-mono text-xs">claude-opus-4-8 (ANTHROPIC_OSCE_MODEL)</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Study aids & quiz analysis</dt>
            <dd className="font-mono text-xs">claude-sonnet-4-6 (ANTHROPIC_STUDY_MODEL)</dd>
          </div>
        </dl>
        <p className="text-xs text-slate-500">
          ANTHROPIC_OSCE_MODEL · ANTHROPIC_STUDY_MODEL · ANTHROPIC_API_KEY
        </p>
      </div>
    </div>
  );
}
