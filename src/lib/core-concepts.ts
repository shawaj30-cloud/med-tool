import type { CoreConcept } from "./types";
import { getTopic, loadIndex, type SpecialtySlug } from "./content-repository";

const SPECIALTY_BY_NAME: Record<string, SpecialtySlug> = {
  "OB/GYN": "obgyn",
  OBGYN: "obgyn",
};

export function specialtySlugForRotation(specialty: string): SpecialtySlug | null {
  return SPECIALTY_BY_NAME[specialty] ?? null;
}

export function lessonToTopicSlug(omeLesson: string, specialty: SpecialtySlug): string | null {
  const index = loadIndex(specialty);
  const match = index.topics.find(
    (t) => t.omeLesson === omeLesson || omeLesson.includes(t.title) || t.omeLesson.includes(omeLesson),
  );
  return match?.slug ?? null;
}

function briefSummary(text: string, maxLen = 220): string {
  const cleaned = text.replace(/<!--[\s\S]*?-->/g, "").replace(/\n+/g, " ").trim();
  if (!cleaned) return "Review this concept from today's topic notes.";
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen).trim()}…`;
}

export function getConceptsForLessons(omeLessons: string[], specialty: string): CoreConcept[] {
  const slug = specialtySlugForRotation(specialty);
  if (!slug) return [];

  const concepts: CoreConcept[] = [];
  for (const lesson of omeLessons) {
    const topicSlug = lessonToTopicSlug(lesson, slug);
    if (!topicSlug) continue;
    const topic = getTopic(slug, topicSlug);
    if (!topic) continue;

    for (const section of topic.parsed.studySections) {
      concepts.push({
        id: section.id,
        title: section.title,
        summary: briefSummary(section.content || section.placeholder || ""),
        topicSlug,
        topicTitle: topic.title,
      });
    }
  }
  return concepts;
}

export function getConceptsForTopic(specialty: string, topicSlug: string): CoreConcept[] {
  const slug = specialtySlugForRotation(specialty);
  if (!slug) return [];
  const topic = getTopic(slug, topicSlug);
  if (!topic) return [];

  return topic.parsed.studySections.map((section) => ({
    id: section.id,
    title: section.title,
    summary: briefSummary(section.content || section.placeholder || ""),
    topicSlug,
    topicTitle: topic.title,
  }));
}
