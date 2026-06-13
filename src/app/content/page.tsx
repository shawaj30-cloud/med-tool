"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { ParsedOverviewSection } from "@/lib/types";

interface TopicListItem {
  slug: string;
  title: string;
  category: string;
  sourcePdf: string;
  uworldTopic: string;
  progress: number;
  status: string;
}

interface TopicDetail {
  slug: string;
  title: string;
  category: string;
  sourcePdf: string;
  uworldTopic: string;
  omeLesson: string;
  ankiTags: string[];
  parsed: {
    intro: string;
    studySections: ParsedOverviewSection[];
    personalNotes: string;
    progress: number;
  };
}

type View = "browse" | "study";

export default function ContentLibraryPage() {
  const [topics, setTopics] = useState<TopicListItem[]>([]);
  const [selected, setSelected] = useState<TopicDetail | null>(null);
  const [view, setView] = useState<View>("browse");
  const [filter, setFilter] = useState("");
  const [category, setCategory] = useState("");
  const [activeSection, setActiveSection] = useState(0);
  const [sections, setSections] = useState<ParsedOverviewSection[]>([]);
  const [personalNotes, setPersonalNotes] = useState("");
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTopics();
  }, [category]);

  function loadTopics() {
    setLoading(true);
    const params = new URLSearchParams({ specialty: "obgyn" });
    if (category) params.set("category", category);
    fetch(`/api/content?${params}`).then((r) => r.json()).then((data) => {
      setTopics(data);
      setLoading(false);
    });
  }

  async function openTopic(slug: string) {
    const res = await fetch(`/api/content?specialty=obgyn&slug=${slug}`);
    const topic: TopicDetail = await res.json();
    setSelected(topic);
    setSections(topic.parsed.studySections);
    setPersonalNotes(topic.parsed.personalNotes);
    setActiveSection(0);
    setView("study");
  }

  async function saveNotes() {
    if (!selected) return;
    const res = await fetch("/api/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ specialty: "obgyn", slug: selected.slug, studySections: sections, personalNotes }),
    });
    const updated = await res.json();
    setSelected(updated);
    setSections(updated.parsed.studySections);
    setSaved(true);
    loadTopics();
    setTimeout(() => setSaved(false), 2000);
  }

  function updateSection(id: string, content: string) {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, content } : s)));
  }

  const filtered = topics.filter((t) => !filter || t.title.toLowerCase().includes(filter.toLowerCase()));
  const obstetrics = filtered.filter((t) => t.category === "obstetrics");
  const gynecology = filtered.filter((t) => t.category === "gynecology");
  const avgProgress = topics.length ? Math.round(topics.reduce((s, t) => s + t.progress, 0) / topics.length) : 0;

  if (view === "study" && selected) {
    const section = sections[activeSection];
    const filledCount = sections.filter((s) => s.content.trim().length > 15).length;

    return (
      <div className="max-w-4xl mx-auto">
        <button onClick={() => { setView("browse"); setSelected(null); }} className="text-sm text-teal-700 hover:text-teal-900 mb-4 flex items-center gap-1">
          ← Back to topics
        </button>

        <div className="learn-hero mb-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <span className={`topic-pill ${selected.category}`}>{selected.category}</span>
              <h1 className="text-2xl font-bold text-slate-900 mt-2">{selected.title}</h1>
              <p className="text-slate-600 mt-2 text-sm leading-relaxed">{selected.parsed.intro.replace(/\*\*/g, "")}</p>
            </div>
            <div className="text-center shrink-0">
              <div className="progress-ring">{selected.parsed.progress}%</div>
              <p className="text-xs text-slate-500 mt-1">{filledCount}/{sections.length} sections</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-4">
            <span className="resource-chip">📄 {selected.sourcePdf}</span>
            <span className="resource-chip">📝 {selected.uworldTopic}</span>
            <Link href="/osce" className="resource-chip hover:bg-violet-100">🩺 Practice OSCE</Link>
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-6">
          <nav className="lg:col-span-1 space-y-1">
            <p className="label mb-2">Study sections</p>
            {sections.map((s, i) => {
              const done = s.content.trim().length > 15;
              return (
                <button
                  key={s.id}
                  onClick={() => setActiveSection(i)}
                  className={`study-nav-item w-full text-left ${activeSection === i ? "active" : ""}`}
                >
                  <span className={`section-dot ${done ? "done" : ""}`} />
                  {s.title}
                </button>
              );
            })}
            <button
              onClick={() => setActiveSection(sections.length)}
              className={`study-nav-item w-full text-left ${activeSection === sections.length ? "active" : ""}`}
            >
              <span className="section-dot" />
              Personal notes
            </button>
          </nav>

          <div className="lg:col-span-3 learn-panel">
            {activeSection < sections.length ? (
              <>
                <h2 className="text-xl font-semibold text-slate-900 mb-1">{section.title}</h2>
                <p className="text-sm text-slate-500 mb-4">Write what you learned from the pre-reading PDF. This becomes your source of truth.</p>
                <textarea
                  className="study-textarea"
                  value={section.content}
                  onChange={(e) => updateSection(section.id, e.target.value)}
                  placeholder={section.placeholder}
                />
                <div className="flex justify-between mt-4">
                  <button className="btn btn-secondary" disabled={activeSection === 0} onClick={() => setActiveSection((i) => i - 1)}>Previous</button>
                  <button className="btn btn-primary" onClick={saveNotes}>{saved ? "Saved ✓" : "Save progress"}</button>
                  <button className="btn btn-secondary" disabled={activeSection >= sections.length - 1} onClick={() => setActiveSection((i) => i + 1)}>Next</button>
                </div>
              </>
            ) : (
              <>
                <h2 className="text-xl font-semibold text-slate-900 mb-1">Personal notes</h2>
                <p className="text-sm text-slate-500 mb-4">Mistake-log learnings, mnemonics, and tricks for this topic.</p>
                <textarea
                  className="study-textarea"
                  value={personalNotes}
                  onChange={(e) => setPersonalNotes(e.target.value)}
                  placeholder="What clicked for you? What tripped you up on UWorld?"
                />
                <button className="btn btn-primary mt-4" onClick={saveNotes}>{saved ? "Saved ✓" : "Save notes"}</button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="learn-hero">
        <h1 className="text-2xl font-bold text-slate-900">OBGYN Study Library</h1>
        <p className="text-slate-600 mt-2 max-w-2xl">
          Your pre-reading hub. Pick a topic, read the PDF, and build your notes section by section — no markdown, no code, just studying.
        </p>
        <div className="flex gap-6 mt-4 text-sm">
          <div><span className="font-semibold text-teal-700">{topics.length}</span> topics</div>
          <div><span className="font-semibold text-teal-700">{avgProgress}%</span> avg completion</div>
          <div><span className="font-semibold text-teal-700">{topics.filter((t) => t.progress >= 80).length}</span> mastered</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          className="input max-w-xs"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Search topics..."
        />
        <div className="flex rounded-lg border border-slate-200 overflow-hidden">
          {[{ val: "", label: "All" }, { val: "obstetrics", label: "Obstetrics" }, { val: "gynecology", label: "Gynecology" }].map((c) => (
            <button
              key={c.val}
              onClick={() => setCategory(c.val)}
              className={`px-4 py-2 text-sm ${category === c.val ? "bg-teal-600 text-white" : "bg-white text-slate-600 hover:bg-slate-50"}`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-slate-400">Loading topics...</p>
      ) : (
        <>
          {obstetrics.length > 0 && category !== "gynecology" && (
            <TopicGrid title="Obstetrics" topics={obstetrics} onOpen={openTopic} />
          )}
          {gynecology.length > 0 && category !== "obstetrics" && (
            <TopicGrid title="Gynecology" topics={gynecology} onOpen={openTopic} />
          )}
        </>
      )}
    </div>
  );
}

function TopicGrid({ title, topics, onOpen }: { title: string; topics: TopicListItem[]; onOpen: (slug: string) => void }) {
  return (
    <div>
      <h2 className="text-lg font-semibold text-slate-800 mb-3">{title}</h2>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {topics.map((t) => (
          <button key={t.slug} onClick={() => onOpen(t.slug)} className="topic-card text-left">
            <div className="flex justify-between items-start gap-2">
              <h3 className="font-semibold text-slate-900 leading-snug">{t.title}</h3>
              <span className="text-xs font-bold text-teal-700 shrink-0">{t.progress}%</span>
            </div>
            <div className="progress-bar mt-3">
              <div className="progress-fill" style={{ width: `${t.progress}%` }} />
            </div>
            <p className="text-xs text-slate-500 mt-2">
              {t.progress === 0 ? "Not started" : t.progress >= 80 ? "Mastered" : "In progress"} · {t.uworldTopic}
            </p>
          </button>
        ))}
      </div>
    </div>
  );
}
