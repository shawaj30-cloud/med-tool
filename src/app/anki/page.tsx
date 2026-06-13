"use client";

import { useEffect, useState } from "react";
import type { Rotation } from "@/lib/types";

interface AnkiStatus {
  connected: boolean;
  version?: number;
  error?: string;
}

interface TagPreview {
  tag: string;
  count: number;
}

export default function AnkiPage() {
  const [status, setStatus] = useState<AnkiStatus | null>(null);
  const [rotations, setRotations] = useState<Rotation[]>([]);
  const [selectedRotation, setSelectedRotation] = useState<Rotation | null>(null);
  const [tags, setTags] = useState("");
  const [preview, setPreview] = useState<TagPreview[]>([]);
  const [result, setResult] = useState<string>("");
  const [qidInput, setQidInput] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/anki?action=status").then((r) => r.json()).then(setStatus);
    fetch("/api/rotations").then((r) => r.json()).then((r: Rotation[]) => {
      setRotations(r);
      const active = r.find((x) => x.status === "active");
      if (active) {
        setSelectedRotation(active);
        setTags(active.ankiTags.join("\n"));
      }
    });
  }, []);

  async function previewAction(type: "suspend" | "unsuspend") {
    const tagList = tags.split("\n").map((t) => t.trim()).filter(Boolean);
    if (tagList.length === 0) return;
    setLoading(true);
    const res = await fetch("/api/anki", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "preview", tags: tagList, type }),
    });
    const data = await res.json();
    if (data.preview) setPreview(data.preview);
    else setResult(data.error ?? "Error");
    setLoading(false);
  }

  async function executeAction(type: "suspend" | "unsuspend") {
    const tagList = tags.split("\n").map((t) => t.trim()).filter(Boolean);
    if (tagList.length === 0) return;
    const total = preview.reduce((s, p) => s + p.count, 0);
    if (!confirm(`${type} ${total} cards across ${tagList.length} tags?`)) return;

    setLoading(true);
    const res = await fetch("/api/anki", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: type, tags: tagList }),
    });
    const data = await res.json();
    setResult(JSON.stringify(data));
    setPreview([]);
    setLoading(false);
  }

  async function unsuspendFromQids() {
    const qids = qidInput.split(/[\s,]+/).filter(Boolean);
    const tagList = qids.map((q) => `#UWorld::Step2::${q}`);
    setTags(tagList.join("\n"));
    setLoading(true);
    const res = await fetch("/api/anki", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "preview", tags: tagList, type: "unsuspend" }),
    });
    const data = await res.json();
    if (data.preview) setPreview(data.preview);
    setLoading(false);
  }

  function loadRotationTags(r: Rotation) {
    setSelectedRotation(r);
    fetch(`/api/rotations/${r.id}`).then((res) => res.json()).then((data) => {
      const allTags = new Set<string>(r.ankiTags);
      for (const plan of data.plans ?? []) {
        for (const t of plan.ankiTags) allTags.add(t);
      }
      setTags(Array.from(allTags).join("\n"));
    });
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Anki / AnKing Integration</h1>

      <div className={`card ${status?.connected ? "border-green-300 bg-green-50" : "border-amber-300 bg-amber-50"}`}>
        <p className="font-medium">
          {status?.connected
            ? `Connected to AnkiConnect (v${status.version})`
            : "AnkiConnect not available — open Anki with AnkiConnect add-on installed"}
        </p>
        {status?.error && <p className="text-sm text-red-600 mt-1">{status.error}</p>}
      </div>

      <div className="card max-w-2xl space-y-4">
        <div>
          <label className="label">Rotation Deck Tags</label>
          <select
            className="input mb-2"
            value={selectedRotation?.id ?? ""}
            onChange={(e) => {
              const r = rotations.find((x) => x.id === e.target.value);
              if (r) loadRotationTags(r);
            }}
          >
            <option value="">Select rotation...</option>
            {rotations.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          <textarea
            className="input h-40 font-mono text-xs"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            placeholder="#OME::Cardiology_Heart_Failure&#10;#UWorld::Step2::12345"
          />
        </div>

        <div>
          <label className="label">Unsuspend from QIDs (paste missed UWorld QIDs)</label>
          <div className="flex gap-2">
            <input className="input" value={qidInput} onChange={(e) => setQidInput(e.target.value)} placeholder="12345, 12346, 12347" />
            <button className="btn btn-secondary whitespace-nowrap" onClick={unsuspendFromQids} disabled={loading}>Find Cards</button>
          </div>
        </div>

        <div className="flex gap-2 flex-wrap">
          <button className="btn btn-secondary" disabled={loading} onClick={() => previewAction("unsuspend")}>Preview Unsuspend</button>
          <button className="btn btn-primary" disabled={loading || preview.length === 0} onClick={() => executeAction("unsuspend")}>Unsuspend</button>
          <button className="btn btn-secondary" disabled={loading} onClick={() => previewAction("suspend")}>Preview Suspend</button>
          <button className="btn btn-danger" disabled={loading || preview.length === 0} onClick={() => executeAction("suspend")}>Suspend</button>
        </div>

        {preview.length > 0 && (
          <div className="border rounded-md p-3">
            <p className="text-sm font-medium mb-2">Preview ({preview.reduce((s, p) => s + p.count, 0)} cards)</p>
            {preview.map((p) => (
              <p key={p.tag} className="text-xs font-mono">{p.tag}: {p.count} cards</p>
            ))}
          </div>
        )}

        {result && <pre className="text-xs bg-gray-100 p-2 rounded overflow-auto">{result}</pre>}
      </div>
    </div>
  );
}
