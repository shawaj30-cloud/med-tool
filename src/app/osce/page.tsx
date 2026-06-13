"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import type { OsceSession, Rotation, Rubric } from "@/lib/types";
import { VoiceControls } from "@/components/VoiceControls";

type Phase = "select" | "encounter" | "feedback" | "hp_note" | "completed";

interface TranscriptEntry {
  role: string;
  content: string;
}

interface ObgynTopic {
  slug: string;
  title: string;
}

const HP_SECTIONS = [
  { key: "cc", label: "Chief Complaint" },
  { key: "hpi", label: "History of Present Illness" },
  { key: "pmh", label: "Past Medical History" },
  { key: "psh", label: "Past Surgical History" },
  { key: "meds", label: "Medications" },
  { key: "allergies", label: "Allergies" },
  { key: "fh", label: "Family History" },
  { key: "sh", label: "Social History" },
  { key: "ros", label: "Review of Systems" },
  { key: "pe", label: "Physical Exam" },
  { key: "assessment", label: "Assessment & Plan" },
  { key: "differential", label: "Differential Diagnoses" },
];

export default function OscePage() {
  const [rotations, setRotations] = useState<Rotation[]>([]);
  const [rubrics, setRubrics] = useState<Rubric[]>([]);
  const [obgynTopics, setObgynTopics] = useState<ObgynTopic[]>([]);
  const [rotationId, setRotationId] = useState("");
  const [condition, setCondition] = useState("");
  const [topicSlug, setTopicSlug] = useState("");
  const [phase, setPhase] = useState<Phase>("select");
  const [session, setSession] = useState<OsceSession | null>(null);
  const [personalityLabel, setPersonalityLabel] = useState("");
  const [tensionLevel, setTensionLevel] = useState(3);
  const [bedsideReward, setBedsideReward] = useState<string | null>(null);
  const [openingLine, setOpeningLine] = useState("");
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [message, setMessage] = useState("");
  const [scratchNotes, setScratchNotes] = useState("");
  const [feedback, setFeedback] = useState("");
  const [lastReply, setLastReply] = useState<string | null>(null);
  const [hpSections, setHpSections] = useState<Record<string, string>>({});
  const [hpGrade, setHpGrade] = useState("");
  const [rubricId, setRubricId] = useState("");
  const [timeLeft, setTimeLeft] = useState(20 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    fetch("/api/rotations").then((r) => r.json()).then(setRotations);
    fetch("/api/rubrics").then((r) => r.json()).then(setRubrics);
    fetch("/api/content?specialty=obgyn").then((r) => r.json()).then((d) => {
      const list = Array.isArray(d) ? d : (d.topics ?? []);
      setObgynTopics(list.map((t: { slug: string; title: string }) => ({ slug: t.slug, title: t.title })));
    });
  }, []);

  useEffect(() => {
    if (timerRunning && timeLeft > 0) {
      timerRef.current = setInterval(() => setTimeLeft((t) => t - 1), 1000);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [timerRunning, timeLeft]);

  useEffect(() => {
    if (timeLeft === 0 && timerRunning) {
      setTimerRunning(false);
    }
  }, [timeLeft, timerRunning]);

  async function startSession() {
    const res = await fetch("/api/osce", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "start",
        rotationId: rotationId || null,
        condition: condition || undefined,
        topicSlug: topicSlug || undefined,
        voiceEnabled: true,
      }),
    });
    const data = await res.json();
    setSession(data.session);
    setOpeningLine(data.openingLine);
    setPersonalityLabel(data.personalityLabel ?? "");
    setTensionLevel(3);
    setBedsideReward(null);
    setTranscript([{ role: "assistant", content: data.openingLine }]);
    setLastReply(data.openingLine);
    setPhase("encounter");
    setScratchNotes("");
    setFeedback("");
    setHpGrade("");
  }

  const sendMessage = useCallback(async (text: string) => {
    if (!session || !text.trim()) return;
    setMessage("");
    setBedsideReward(null);
    const res = await fetch("/api/osce", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "message",
        sessionId: session.id,
        message: text,
        scratchNotes,
      }),
    });
    const data = await res.json();
    setTranscript(data.transcript);
    setLastReply(data.reply);
    if (data.tensionLevel != null) setTensionLevel(data.tensionLevel);
    if (data.bedsideReward) setBedsideReward(data.bedsideReward);
  }, [session, scratchNotes]);

  async function endEncounter() {
    if (!session) return;
    const res = await fetch("/api/osce", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "end", sessionId: session.id, scratchNotes }),
    });
    const data = await res.json();
    setFeedback(data.feedback);
    setPhase("feedback");
  }

  function startHpNote() {
    setPhase("hp_note");
    setTimeLeft(20 * 60);
    setTimerRunning(true);
    setHpSections({});
  }

  async function submitHpNote() {
    if (!session) return;
    setTimerRunning(false);
    const hpNote = HP_SECTIONS.map((s) => `## ${s.label}\n${hpSections[s.key] ?? ""}`).join("\n\n");
    const res = await fetch("/api/osce", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "submit_hp",
        sessionId: session.id,
        hpNote,
        rubricId: rubricId || undefined,
      }),
    });
    const data = await res.json();
    setHpGrade(data.hpGrade);
    setPhase("completed");
  }

  async function saveNotes(notes: string) {
    setScratchNotes(notes);
    if (session) {
      await fetch("/api/osce", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_notes", sessionId: session.id, scratchNotes: notes }),
      });
    }
  }

  const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">OSCE Simulator</h1>
      <p className="text-sm text-slate-500 max-w-2xl">
        OBGYN cases draw from your content library. Patients have randomized personalities — empathy and bedside manner can de-escalate tension. Describe exam maneuvers naturally (e.g. &quot;I&apos;d like to listen to your heart&quot;) for brief findings without leaving the conversation.
      </p>

      {phase === "select" && (
        <div className="card max-w-xl space-y-4">
          <div>
            <label className="label">Rotation (optional — enables OBGYN case packs)</label>
            <select className="input" value={rotationId} onChange={(e) => setRotationId(e.target.value)}>
              <option value="">None</option>
              {rotations.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">OBGYN topic (optional)</label>
            <select className="input" value={topicSlug} onChange={(e) => setTopicSlug(e.target.value)}>
              <option value="">Random OBGYN topic</option>
              {obgynTopics.map((t) => (
                <option key={t.slug} value={t.slug}>{t.title}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">Condition override (optional)</label>
            <input className="input" value={condition} onChange={(e) => setCondition(e.target.value)} placeholder="e.g. ectopic pregnancy, preeclampsia…" />
          </div>
          <button className="btn btn-primary" onClick={startSession}>Start OSCE Encounter</button>
        </div>
      )}

      {phase === "encounter" && session && (
        <div className="grid lg:grid-cols-2 gap-4">
          <div className="card space-y-4">
            <div className="flex justify-between items-center flex-wrap gap-2">
              <h2 className="font-semibold">{session.scenarioTitle}</h2>
              <div className="flex gap-2">
                {personalityLabel && <span className="badge badge-mastery">{personalityLabel}</span>}
                <span className="badge badge-new">Tension {tensionLevel}/5</span>
                <span className="badge badge-new">Live</span>
              </div>
            </div>
            {bedsideReward && (
              <p className="text-sm bg-green-50 border border-green-200 rounded-lg px-3 py-2 text-green-800">{bedsideReward}</p>
            )}
            <VoiceControls
              onTranscript={(text) => sendMessage(text)}
              patientReply={lastReply}
            />
            <div className="bg-gray-50 rounded-md p-4 h-64 overflow-y-auto space-y-2">
              {transcript.map((t, i) => (
                <div key={i} className={`text-sm ${t.role === "user" ? "text-right" : ""}`}>
                  <span className={`inline-block px-3 py-1 rounded-lg ${t.role === "user" ? "bg-[var(--primary)] text-white" : "bg-white border"}`}>
                    {t.content}
                  </span>
                </div>
              ))}
            </div>
            <form onSubmit={(e) => { e.preventDefault(); sendMessage(message); }} className="flex gap-2">
              <input className="input flex-1" value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ask the patient or describe an exam…" />
              <button type="submit" className="btn btn-primary">Send</button>
            </form>
            <button className="btn btn-secondary w-full" onClick={endEncounter}>End Encounter</button>
          </div>
          <div className="card">
            <h3 className="font-semibold mb-2">Scratch Notes</h3>
            <textarea
              className="input h-80"
              value={scratchNotes}
              onChange={(e) => saveNotes(e.target.value)}
              placeholder="Take notes during the encounter..."
            />
          </div>
        </div>
      )}

      {phase === "feedback" && (
        <div className="space-y-4">
          <div className="card">
            <h2 className="font-semibold mb-3">Encounter Feedback</h2>
            <div className="prose prose-sm whitespace-pre-wrap text-sm">{feedback}</div>
          </div>
          <button className="btn btn-primary" onClick={startHpNote}>Start 20-Minute H&P Note</button>
        </div>
      )}

      {phase === "hp_note" && (
        <div className="space-y-4">
          <div className={`card flex justify-between items-center ${timeLeft < 300 ? "border-red-300 bg-red-50" : ""}`}>
            <h2 className="font-semibold">H&P Note — Timed</h2>
            <span className="text-2xl font-mono font-bold">{formatTime(timeLeft)}</span>
          </div>
          <div>
            <label className="label">Grading Rubric (optional)</label>
            <select className="input max-w-md mb-4" value={rubricId} onChange={(e) => setRubricId(e.target.value)}>
              <option value="">Standard H&P checklist</option>
              {rubrics.filter((r) => r.type === "hp_note" || r.type === "osce").map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          {HP_SECTIONS.map((s) => (
            <div key={s.key} className="card">
              <label className="label">{s.label}</label>
              <textarea
                className="input h-24"
                value={hpSections[s.key] ?? ""}
                onChange={(e) => setHpSections((prev) => ({ ...prev, [s.key]: e.target.value }))}
              />
            </div>
          ))}
          <button className="btn btn-primary" onClick={submitHpNote}>Submit H&P Note</button>
        </div>
      )}

      {phase === "completed" && (
        <div className="card">
          <h2 className="font-semibold mb-3">H&P Grade</h2>
          <div className="whitespace-pre-wrap text-sm">{hpGrade}</div>
          <button className="btn btn-secondary mt-4" onClick={() => { setPhase("select"); setSession(null); }}>New Encounter</button>
        </div>
      )}
    </div>
  );
}
