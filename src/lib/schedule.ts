import type { DayPlan, FocusMode } from "./types";
import { suggestUworldTopics, omeToAnkiTags, uworldTopicToAnkiTags } from "./rotation-templates";

function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

function focusModeForDay(
  date: Date,
  shelfDate: string | null
): { focusMode: FocusMode; focusExplanation: string; uworldBlockSize: number; ankiNewCardCap: number; videosMultiplier: number } {
  if (!shelfDate) {
    return { focusMode: "new_content", focusExplanation: "Building new content knowledge.", uworldBlockSize: 40, ankiNewCardCap: 30, videosMultiplier: 1 };
  }
  const shelf = new Date(shelfDate + "T12:00:00");
  const daysUntil = daysBetween(date, shelf);

  if (daysUntil <= 0) {
    return { focusMode: "refresh", focusExplanation: "Shelf day — light review only.", uworldBlockSize: 20, ankiNewCardCap: 0, videosMultiplier: 0 };
  }
  if (daysUntil <= 7) {
    return { focusMode: "refresh", focusExplanation: `${daysUntil}d until shelf — final review pass, no new cards.`, uworldBlockSize: 30, ankiNewCardCap: 0, videosMultiplier: 0 };
  }
  if (daysUntil <= 14) {
    return { focusMode: "mastery", focusExplanation: `${daysUntil}d until shelf — consolidation phase, reduce new content.`, uworldBlockSize: 40, ankiNewCardCap: 10, videosMultiplier: 0.5 };
  }
  return { focusMode: "new_content", focusExplanation: "Building new content knowledge.", uworldBlockSize: 40, ankiNewCardCap: 30, videosMultiplier: 1 };
}

export function generateSchedule(params: {
  rotationId: string;
  startDate: string;
  endDate: string;
  omeLessons: string[];
  videosPerDay: number;
  ankiTagPrefix: string;
  shelfDate?: string | null;
  startLessonIdx?: number;
}): Omit<DayPlan, "id">[] {
  const { rotationId, startDate, endDate, omeLessons, videosPerDay, ankiTagPrefix, shelfDate, startLessonIdx = 0 } = params;
  const plans: Omit<DayPlan, "id">[] = [];
  const end = new Date(endDate + "T12:00:00");
  let lessonIdx = startLessonIdx;

  for (let d = new Date(startDate + "T12:00:00"); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().split("T")[0];
    const { focusMode, focusExplanation, uworldBlockSize, ankiNewCardCap, videosMultiplier } = focusModeForDay(new Date(d), shelfDate ?? null);
    const videosToday = Math.round(videosPerDay * videosMultiplier);
    const dayLessons: string[] = [];
    for (let i = 0; i < videosToday && lessonIdx < omeLessons.length; i++) {
      dayLessons.push(omeLessons[lessonIdx++]);
    }
    const uworldTopics = suggestUworldTopics(dayLessons);
    const ankiTags = [
      ...omeToAnkiTags(dayLessons, ankiTagPrefix),
      ...uworldTopicToAnkiTags(uworldTopics),
    ];

    plans.push({
      rotationId,
      date: dateStr,
      omeLessons: dayLessons,
      uworldTopics,
      ankiTags,
      focusMode,
      focusExplanation,
      uworldBlockSize,
      ankiNewCardCap,
      coachingNote: null,
      adapted: false,
      completed: false,
    });
  }
  return plans;
}

export function formatDate(d: Date = new Date()): string {
  return d.toISOString().split("T")[0];
}
