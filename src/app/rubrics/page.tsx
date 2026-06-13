"use client";

import { useEffect, useState } from "react";
import type { Rubric, Rotation } from "@/lib/types";

export default function RubricsPage() {
  const [rubrics, setRubrics] = useState<Rubric[]>([]);
  const [rotations, setRotations] = useState<Rotation[]>([]);
  const [name, setName] = useState("");
  const [type, setType] = useState("hp_note");
  const [rotationId, setRotationId] = useState("");
  const [extractedText, setExtractedText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [gradeRubricId, setGradeRubricId] = useState("");
  const [submission, setSubmission] = useState("");
  const [gradeResult, setGradeResult] = useState("");

  useEffect(() => {
    fetch("/api/rubrics").then((r) => r.json()).then(setRubrics);
    fetch("/api/rotations").then((r) => r.json()).then(setRotations);
  }, []);

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    const formData = new FormData();
    if (file) formData.append("file", file);
    else formData.append("file", new File([extractedText], "rubric.txt", { type: "text/plain" }));
    formData.append("name", name);
    formData.append("type", type);
    if (rotationId) formData.append("rotationId", rotationId);
    if (extractedText) formData.append("extractedText", extractedText);

    const res = await fetch("/api/rubrics", { method: "POST", body: formData });
    const rubric = await res.json();
    setRubrics((prev) => [rubric, ...prev]);
    setName("");
    setExtractedText("");
    setFile(null);
  }

  async function grade(e: React.FormEvent) {
    e.preventDefault();
    const formData = new FormData();
    formData.append("gradeSubmission", submission);
    formData.append("rubricId", gradeRubricId);
    formData.append("file", new File(["x"], "dummy.txt"));
    formData.append("name", "grade");
    formData.append("type", "assignment");

    const res = await fetch("/api/rubrics", { method: "POST", body: formData });
    const data = await res.json();
    setGradeResult(data.grade ?? data.error ?? "Error");
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Rubrics</h1>
      <p className="text-sm text-[var(--muted)]">Upload grading rubrics for OSCE, H&P notes, and assignments.</p>

      <form onSubmit={upload} className="card max-w-xl space-y-4">
        <h2 className="font-semibold">Upload Rubric</h2>
        <div>
          <label className="label">Name</label>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required placeholder="IM H&P Rubric" />
        </div>
        <div>
          <label className="label">Type</label>
          <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="hp_note">H&P Note</option>
            <option value="osce">OSCE</option>
            <option value="assignment">Assignment</option>
          </select>
        </div>
        <div>
          <label className="label">Rotation (optional)</label>
          <select className="input" value={rotationId} onChange={(e) => setRotationId(e.target.value)}>
            <option value="">None</option>
            {rotations.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">File (.txt, .pdf, .docx)</label>
          <input type="file" className="input" onChange={(e) => setFile(e.target.files?.[0] ?? null)} accept=".txt,.pdf,.docx,.doc" />
        </div>
        <div>
          <label className="label">Or paste rubric text</label>
          <textarea className="input h-32" value={extractedText} onChange={(e) => setExtractedText(e.target.value)} placeholder="Rubric criteria..." />
        </div>
        <button type="submit" className="btn btn-primary">Upload</button>
      </form>

      <form onSubmit={grade} className="card max-w-xl space-y-4">
        <h2 className="font-semibold">Grade Submission Against Rubric</h2>
        <div>
          <label className="label">Rubric</label>
          <select className="input" value={gradeRubricId} onChange={(e) => setGradeRubricId(e.target.value)} required>
            <option value="">Select rubric...</option>
            {rubrics.map((r) => (
              <option key={r.id} value={r.id}>{r.name} ({r.type})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label">Submission</label>
          <textarea className="input h-40" value={submission} onChange={(e) => setSubmission(e.target.value)} required placeholder="Paste student work..." />
        </div>
        <button type="submit" className="btn btn-primary">Grade with Rubric</button>
        {gradeResult && (
          <div className="bg-gray-50 rounded-md p-4 text-sm whitespace-pre-wrap">{gradeResult}</div>
        )}
      </form>

      {rubrics.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold">Uploaded Rubrics</h2>
          {rubrics.map((r) => (
            <div key={r.id} className="card">
              <p className="font-medium">{r.name} <span className="badge badge-new">{r.type}</span></p>
              <p className="text-xs text-[var(--muted)]">{new Date(r.createdAt).toLocaleDateString()}</p>
              <p className="text-sm mt-2 line-clamp-3">{r.extractedText.slice(0, 200)}...</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
