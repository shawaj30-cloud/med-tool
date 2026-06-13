"use client";

import { useEffect, useState } from "react";
import type { StudyAid, Rotation } from "@/lib/types";

export default function StudyAidsPage() {
  const [aids, setAids] = useState<StudyAid[]>([]);
  const [rotations, setRotations] = useState<Rotation[]>([]);
  const [rotationId, setRotationId] = useState("");
  const [topic, setTopic] = useState("");
  const [systemTag, setSystemTag] = useState("");
  const [trickContent, setTrickContent] = useState("");
  const [activeReview, setActiveReview] = useState<StudyAid | null>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/rotations").then((r) => r.json()).then(setRotations);
    loadAids();
  }, []);

  function loadAids() {
    const q = rotationId ? `?rotationId=${rotationId}` : "";
    fetch(`/api/study-aids${q}`).then((r) => r.json()).then(setAids);
  }

  useEffect(() => { loadAids(); }, [rotationId]);

  async function generate(type: "generate_mnemonic" | "generate_review") {
    if (!topic || !systemTag) return;
    setLoading(true);
    const res = await fetch("/api/study-aids", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: type, topic, systemTag, rotationId: rotationId || null }),
    });
    const aid = await res.json();
    setAids((prev) => [aid, ...prev]);
    if (type === "generate_review") {
      setActiveReview(aid);
      setSlideIndex(0);
    }
    setLoading(false);
  }

  async function saveTrick(e: React.FormEvent) {
    e.preventDefault();
    if (!topic || !trickContent) return;
    const res = await fetch("/api/study-aids", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "save_trick",
        topic,
        systemTag: systemTag || "General",
        content: trickContent,
        rotationId: rotationId || null,
      }),
    });
    const aid = await res.json();
    setAids((prev) => [aid, ...prev]);
    setTrickContent("");
  }

  async function toggleFavorite(id: string, favorite: boolean) {
    await fetch("/api/study-aids", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, favorite }),
    });
    setAids((prev) => prev.map((a) => (a.id === id ? { ...a, favorite } : a)));
  }

  const slides = activeReview?.slides ? JSON.parse(activeReview.slides) as string[] : [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Study Aids</h1>
      <p className="text-sm text-[var(--muted)]">Mnemonics, memorization tricks, and animated topic reviews for weak areas.</p>

      <div className="card max-w-xl space-y-4">
        <div>
          <label className="label">Rotation (optional)</label>
          <select className="input" value={rotationId} onChange={(e) => setRotationId(e.target.value)}>
            <option value="">All</option>
            {rotations.map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="label">Topic</label>
            <input className="input" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="Heart Failure" />
          </div>
          <div>
            <label className="label">System</label>
            <input className="input" value={systemTag} onChange={(e) => setSystemTag(e.target.value)} placeholder="Cardiology" />
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button className="btn btn-primary" disabled={loading} onClick={() => generate("generate_mnemonic")}>
            Generate Mnemonic
          </button>
          <button className="btn btn-secondary" disabled={loading} onClick={() => generate("generate_review")}>
            Generate Animated Review
          </button>
        </div>
        <form onSubmit={saveTrick} className="space-y-2 border-t pt-4">
          <label className="label">Save Custom Trick</label>
          <textarea className="input h-20" value={trickContent} onChange={(e) => setTrickContent(e.target.value)} placeholder="Your memorization trick..." />
          <button type="submit" className="btn btn-secondary">Save Trick</button>
        </form>
      </div>

      {activeReview && slides.length > 0 && (
        <div className="card">
          <h2 className="font-semibold mb-2">{activeReview.topic} — Animated Review</h2>
          <p className="text-sm text-[var(--muted)] mb-4">{activeReview.content}</p>
          <div className="bg-[var(--accent)] rounded-lg p-6 min-h-[120px] review-slide visible">
            <p className="text-lg animate-slide">{slides[slideIndex]}</p>
          </div>
          <div className="flex justify-between mt-4">
            <button className="btn btn-secondary" disabled={slideIndex === 0} onClick={() => setSlideIndex((i) => i - 1)}>Previous</button>
            <span className="text-sm text-[var(--muted)]">{slideIndex + 1} / {slides.length}</span>
            <button className="btn btn-primary" disabled={slideIndex >= slides.length - 1} onClick={() => setSlideIndex((i) => i + 1)}>Next</button>
          </div>
          <button className="btn btn-secondary mt-2 text-xs" onClick={() => setActiveReview(null)}>Close Review</button>
        </div>
      )}

      <div className="space-y-3">
        <h2 className="font-semibold">Library ({aids.length})</h2>
        {aids.map((aid) => (
          <div key={aid.id} className="card">
            <div className="flex justify-between items-start">
              <div>
                <span className="badge badge-new mr-2">{aid.type.replace(/_/g, " ")}</span>
                <span className="font-medium">{aid.topic}</span>
                <span className="text-sm text-[var(--muted)] ml-2">({aid.systemTag})</span>
              </div>
              <button onClick={() => toggleFavorite(aid.id, !aid.favorite)} className="text-lg">
                {aid.favorite ? "★" : "☆"}
              </button>
            </div>
            <p className="text-sm mt-2 whitespace-pre-wrap">{aid.content}</p>
            {aid.type === "animated_review" && aid.slides && (
              <button className="btn btn-secondary text-xs mt-2" onClick={() => { setActiveReview(aid); setSlideIndex(0); }}>
                Open Review
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
