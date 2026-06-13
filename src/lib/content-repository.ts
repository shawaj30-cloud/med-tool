import fs from "fs";
import path from "path";
import type { ParsedOverview } from "./types";
import { parseOverview, buildOverview, computeProgressFromMarkdown } from "./overview-parser";

const CONTENT_ROOT = path.join(process.cwd(), "content");

export interface TopicMeta {
  slug: string;
  title: string;
  category: "obstetrics" | "gynecology" | string;
  sourcePdf: string;
  uworldTopic: string;
  omeLesson: string;
  ankiTags: string[];
  status: string;
}

export interface SpecialtyIndex {
  specialty: string;
  version: number;
  description: string;
  sourceDirectory: string;
  topicCount: number;
  topics: TopicMeta[];
}

export interface TopicDetail extends TopicMeta {
  overview: string;
  sourcePdfPath: string;
  parsed: ParsedOverview;
}

export interface TopicListItem extends TopicMeta {
  progress: number;
}

const SPECIALTIES = ["obgyn"] as const;
export type SpecialtySlug = (typeof SPECIALTIES)[number];

export function listSpecialties(): Array<{ slug: SpecialtySlug; specialty: string; topicCount: number }> {
  return SPECIALTIES.map((slug) => {
    const index = loadIndex(slug);
    return { slug, specialty: index.specialty, topicCount: index.topicCount };
  });
}

export function loadIndex(specialty: SpecialtySlug): SpecialtyIndex {
  const indexPath = path.join(CONTENT_ROOT, specialty, "index.json");
  if (!fs.existsSync(indexPath)) {
    throw new Error(`Content index not found: ${specialty}`);
  }
  return JSON.parse(fs.readFileSync(indexPath, "utf-8")) as SpecialtyIndex;
}

export function listTopics(specialty: SpecialtySlug, category?: string): TopicMeta[] {
  const index = loadIndex(specialty);
  if (category) {
    return index.topics.filter((t) => t.category === category);
  }
  return index.topics;
}

export function listTopicsWithProgress(specialty: SpecialtySlug, category?: string): TopicListItem[] {
  const topics = listTopics(specialty, category);
  return topics.map((t) => {
    const overviewPath = path.join(CONTENT_ROOT, specialty, "topics", t.slug, "overview.md");
    const overview = fs.existsSync(overviewPath) ? fs.readFileSync(overviewPath, "utf-8") : "";
    const progress = computeProgressFromMarkdown(overview);
    const status = progress >= 80 ? "completed" : progress > 0 ? "in_progress" : "not_started";
    return { ...t, progress, status };
  });
}

export function getTopic(specialty: SpecialtySlug, slug: string): TopicDetail | null {
  const index = loadIndex(specialty);
  const meta = index.topics.find((t) => t.slug === slug);
  if (!meta) return null;

  const overviewPath = path.join(CONTENT_ROOT, specialty, "topics", slug, "overview.md");
  const overview = fs.existsSync(overviewPath) ? fs.readFileSync(overviewPath, "utf-8") : "";

  const sourcePdfPath = path.join(process.cwd(), index.sourceDirectory, meta.sourcePdf);
  const parsed = parseOverview(overview, meta.sourcePdf, meta.category);

  return { ...meta, overview, sourcePdfPath, parsed };
}

export function saveTopicOverview(specialty: SpecialtySlug, slug: string, overview: string): void {
  const overviewPath = path.join(CONTENT_ROOT, specialty, "topics", slug, "overview.md");
  if (!fs.existsSync(overviewPath)) {
    throw new Error(`Topic not found: ${slug}`);
  }
  fs.writeFileSync(overviewPath, overview, "utf-8");
  updateTopicStatus(specialty, slug, computeProgressFromMarkdown(overview));
}

export function saveTopicSections(
  specialty: SpecialtySlug,
  slug: string,
  sections: ParsedOverview["studySections"],
  personalNotes: string
): TopicDetail | null {
  const topic = getTopic(specialty, slug);
  if (!topic) return null;

  const parsed: ParsedOverview = {
    ...topic.parsed,
    studySections: sections,
    personalNotes,
    progress: 0,
  };
  parsed.progress = Math.round(
    (sections.filter((s) => s.content.trim().length > 15).length / sections.length) * 100
  );

  const overview = buildOverview(parsed, topic.omeLesson, topic.uworldTopic);
  saveTopicOverview(specialty, slug, overview);
  return getTopic(specialty, slug);
}

function updateTopicStatus(specialty: SpecialtySlug, slug: string, progress: number) {
  const indexPath = path.join(CONTENT_ROOT, specialty, "index.json");
  const index = loadIndex(specialty);
  const topic = index.topics.find((t) => t.slug === slug);
  if (!topic) return;
  topic.status = progress >= 80 ? "completed" : progress > 0 ? "in_progress" : "not_started";
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 2));
}

/** Context string for LLM prompts — prefer this over external research */
export function getTopicContext(specialty: SpecialtySlug, slug: string): string {
  const topic = getTopic(specialty, slug);
  if (!topic) return "";

  return [
    `TOPIC: ${topic.title} (${topic.category})`,
    `PRIMARY SOURCE: ${topic.sourcePdf}`,
    `--- CANONICAL NOTES (source of truth) ---`,
    topic.overview,
    `--- END CANONICAL NOTES ---`,
    `Only supplement with external knowledge if the notes above are incomplete. Mark supplements [external].`,
  ].join("\n\n");
}

export function getSpecialtyOmeLessons(specialty: SpecialtySlug): string[] {
  return loadIndex(specialty).topics.map((t) => t.omeLesson);
}

export function getSpecialtyUworldTopics(specialty: SpecialtySlug): string[] {
  return [...new Set(loadIndex(specialty).topics.map((t) => t.uworldTopic))];
}

export function searchTopics(specialty: SpecialtySlug, query: string): TopicMeta[] {
  const q = query.toLowerCase();
  return loadIndex(specialty).topics.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.category.toLowerCase().includes(q) ||
      t.slug.includes(q)
  );
}
