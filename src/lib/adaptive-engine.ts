import type {
  AdaptedDayOutput,
  DailyCheckIn,
  FocusMode,
  MistakeEntry,
  PerformanceReport,
  Rotation,
  StudyUnitBreakdown,
} from "./types";
import { ERROR_REASONS } from "./types";
import {
  listCheckIns,
  listMistakes,
  getDayPlans,
  upsertDayPlan,
  getRotation,
  listMilestones,
  listConceptAssessments,
} from "./repository";
import { uworldTopicToAnkiTags } from "./rotation-templates";
import { daysUntilNextOsce, getShelfMilestone, getNextMilestone, daysUntil } from "./timeline";

const CONTENT_REASONS = new Set(["missed_content", "application_error"]);
const TEST_TAKING_REASONS = new Set(["rushed", "misunderstood_question", "overthought", "guessed", "fatigue"]);

export interface AdaptationContext {
  sheetWeakTopics?: string[];
  sheetSummary?: string | null;
  sheetCoachingNote?: string | null;
}

function daysBetween(a: string, b: string): number {
  return Math.ceil((new Date(b + "T12:00:00").getTime() - new Date(a + "T12:00:00").getTime()) / (1000 * 60 * 60 * 24));
}

function getRollingCheckIns(rotationId: string, days: number): DailyCheckIn[] {
  const all = listCheckIns(rotationId);
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  return all.filter((c) => new Date(c.date) >= cutoff);
}

function accuracy(checkIns: DailyCheckIn[]): number {
  const total = checkIns.reduce((s, c) => s + c.uworldTotal, 0);
  const incorrect = checkIns.reduce((s, c) => s + c.uworldIncorrect, 0);
  if (total === 0) return 1;
  return (total - incorrect) / total;
}

function avgAnkiIncorrects(checkIns: DailyCheckIn[]): number {
  if (checkIns.length === 0) return 0;
  return checkIns.reduce((s, c) => s + c.ankiIncorrects, 0) / checkIns.length;
}

function mistakeTrends(mistakes: MistakeEntry[]) {
  const content = mistakes.filter((m) => m.errorReasons.some((r) => CONTENT_REASONS.has(r))).length;
  const testTaking = mistakes.filter((m) => m.errorReasons.some((r) => TEST_TAKING_REASONS.has(r))).length;
  const bySystem: Record<string, number> = {};
  for (const m of mistakes) {
    bySystem[m.systemTag] = (bySystem[m.systemTag] ?? 0) + 1;
  }
  const reasonCounts: Record<string, number> = {};
  for (const m of mistakes) {
    for (const r of m.errorReasons) {
      reasonCounts[r] = (reasonCounts[r] ?? 0) + 1;
    }
  }
  return { content, testTaking, bySystem, reasonCounts, total: mistakes.length };
}

export function getOmeProgress(rotation: Rotation, targetDate: string) {
  const plans = getDayPlans(rotation.id);
  const totalVideos = plans.reduce((s, p) => s + p.omeLessons.length, 0);
  const checkIns = listCheckIns(rotation.id);
  const completedVideos = checkIns.reduce((s, c) => s + c.omeVideosCompleted, 0);
  const actualPct = totalVideos > 0 ? completedVideos / totalVideos : 0;

  const totalDays = Math.max(1, daysBetween(rotation.startDate, rotation.endDate) + 1);
  const daysPassed = Math.min(totalDays, Math.max(1, daysBetween(rotation.startDate, targetDate) + 1));
  const expectedPct = daysPassed / totalDays;

  return {
    actualPct,
    expectedPct,
    behind: actualPct + 0.05 < expectedPct,
    totalVideos,
    completedVideos,
  };
}

function getWeakConcepts(rotationId: string, days = 7) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - days);
  const since = cutoff.toISOString().split("T")[0];
  const assessments = listConceptAssessments(rotationId, since);
  return assessments
    .filter((a) => a.rating <= 2)
    .map((a) => ({ topicSlug: a.topicSlug, conceptTitle: a.conceptTitle, rating: a.rating }));
}

function buildUnitBreakdown(
  focusMode: FocusMode,
  uworldBlockSize: number,
  ankiNewCardCap: number,
  omeVideosToday: number,
  weakConceptCount: number,
): { units: StudyUnitBreakdown; balanceNote: string } {
  const ratios =
    focusMode === "mastery"
      ? { newUworld: 0.25, masteryUworld: 0.75, newAnki: 0.4, reviewAnki: 0.6, ome: 0.5 }
      : focusMode === "refresh"
        ? { newUworld: 0.15, masteryUworld: 0.85, newAnki: 0.2, reviewAnki: 0.8, ome: 0.25 }
        : { newUworld: 0.65, masteryUworld: 0.35, newAnki: 0.7, reviewAnki: 0.3, ome: 1 };

  const uworldNewQuestions = Math.round(uworldBlockSize * ratios.newUworld);
  const uworldMasteryQuestions = uworldBlockSize - uworldNewQuestions;
  const ankiReviewCards = Math.round(40 * ratios.reviewAnki + weakConceptCount * 5);
  const omeVideos = Math.max(0, Math.round(omeVideosToday * ratios.ome));
  const conceptReviewCount = Math.min(weakConceptCount || (focusMode !== "new_content" ? 3 : 0), 7);

  const balanceNote =
    focusMode === "new_content"
      ? `Balance: ~${uworldNewQuestions} new UWorld Qs + ${omeVideos} OME videos, with ${uworldMasteryQuestions} review Qs and ${conceptReviewCount} concept checks.`
      : focusMode === "mastery"
        ? `Balance: prioritize ${uworldMasteryQuestions} mastery UWorld Qs, ${ankiReviewCards} Anki reviews, and ${conceptReviewCount} weak concepts before adding new material.`
        : `Balance: ${uworldMasteryQuestions} review UWorld Qs, ${ankiReviewCards} Anki reviews — minimal new content (${uworldNewQuestions} Qs, ${ankiNewCardCap} new cards).`;

  return {
    units: {
      omeVideos,
      uworldQuestions: uworldBlockSize,
      uworldMasteryQuestions,
      uworldNewQuestions,
      ankiNewCards: ankiNewCardCap,
      ankiReviewCards,
      conceptReviewCount,
    },
    balanceNote,
  };
}

export function computeAdaptation(
  rotation: Rotation,
  targetDate: string,
  context: AdaptationContext = {},
): AdaptedDayOutput {
  const checkIns7 = getRollingCheckIns(rotation.id, 7);
  const checkIns3 = getRollingCheckIns(rotation.id, 3);
  const mistakes7 = listMistakes(rotation.id).filter((m) => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    return new Date(m.date) >= cutoff;
  });
  const trends = mistakeTrends(mistakes7);
  const acc7 = accuracy(checkIns7);
  const acc3 = accuracy(checkIns3);
  const avgAnki = avgAnkiIncorrects(checkIns3);
  const weakConcepts = getWeakConcepts(rotation.id);
  const omeProgress = getOmeProgress(rotation, targetDate);

  const todayPlan = getDayPlans(rotation.id).find((p) => p.date === targetDate);
  const omeVideosToday = todayPlan?.omeLessons.length ?? 2;

  let focusMode: FocusMode = "new_content";
  let focusExplanation = "Stay on schedule with new OME content and paired UWorld topics.";
  let uworldBlockSize = 40;
  let ankiNewCardCap = 30;
  let coachingNote: string | null = null;

  const milestones = listMilestones(rotation.id);
  const shelfMilestone = getShelfMilestone(milestones);
  const shelfDate = rotation.shelfDate ?? shelfMilestone?.date ?? null;
  const daysToShelf = shelfDate ? daysUntil(targetDate, shelfDate) : 999;
  const daysToOsce = daysUntilNextOsce(milestones, targetDate);
  const nextMilestone = getNextMilestone(milestones, targetDate);

  const sheetTopics = context.sheetWeakTopics ?? [];
  const hasWeakSelfAssessment = weakConcepts.length >= 2;
  const hasSheetWeakness = sheetTopics.length > 0;

  if (daysToOsce !== null && daysToOsce <= 5) {
    const osceLabel =
      milestones.find((m) => m.type === "osce" && daysUntil(targetDate, m.date) === daysToOsce)?.label ?? "OSCE";
    focusMode = "mastery";
    focusExplanation = `${osceLabel} in ${daysToOsce} day${daysToOsce === 1 ? "" : "s"} — prioritize OSCE practice and clinical reasoning over new content.`;
    uworldBlockSize = 25;
    ankiNewCardCap = 20;
    coachingNote = "Run at least one OSCE scenario today. Review H&P note format and differentials.";
  } else if (daysToShelf <= 7 && daysToShelf >= 0) {
    focusMode = "refresh";
    focusExplanation = `Shelf in ${daysToShelf} days — prioritize weak systems and NBME review over new content.`;
    if (nextMilestone?.type === "nbme") {
      coachingNote = `Consider taking ${nextMilestone.label} before shelf week.`;
    }
    uworldBlockSize = 50;
    ankiNewCardCap = 15;
  } else if (hasWeakSelfAssessment || hasSheetWeakness) {
    focusMode = "mastery";
    const topics = [...new Set([...weakConcepts.map((c) => c.conceptTitle), ...sheetTopics])].slice(0, 3);
    focusExplanation =
      topics.length > 0
        ? `Self-assessment and quiz data flag weak areas — master: ${topics.join(", ")}.`
        : "Self-assessment shows gaps — re-review today's core concepts before new material.";
    uworldBlockSize = 30;
    ankiNewCardCap = 20;
    if (context.sheetCoachingNote) {
      coachingNote = context.sheetCoachingNote;
    }
  } else if (acc7 < 0.6 && checkIns7.length >= 3) {
    focusMode = "mastery";
    const weakSystem = Object.entries(trends.bySystem).sort((a, b) => b[1] - a[1])[0]?.[0];
    focusExplanation = weakSystem
      ? `UWorld accuracy ${Math.round(acc7 * 100)}% over 7 days — focus on mastering ${weakSystem}.`
      : `UWorld accuracy ${Math.round(acc7 * 100)}% — re-review OME lessons and missed QIDs.`;
    uworldBlockSize = 30;
    ankiNewCardCap = 20;
  } else if (trends.testTaking > trends.content && trends.total >= 3 && acc7 >= 0.65) {
    focusMode = "mastery";
    focusExplanation = "Error pattern suggests test-taking gaps — redo missed QIDs untimed with annotation.";
    uworldBlockSize = 25;
    ankiNewCardCap = 25;
    const topReason = Object.entries(trends.reasonCounts).sort((a, b) => b[1] - a[1])[0];
    if (topReason?.[0] === "rushed") {
      coachingNote = `${topReason[1]} of last ${trends.total} errors were rushed — try 90 sec/question minimum.`;
    } else if (topReason?.[0] === "misunderstood_question") {
      coachingNote = "Several errors from misreading stems — underline key words before answering.";
    } else if (topReason?.[0] === "overthought") {
      coachingNote = "Trust your first instinct when you had a clear initial answer.";
    }
  } else if (avgAnki > 15 && acc7 >= 0.7) {
    focusMode = "mastery";
    focusExplanation = `Anki retention slipping (avg ${Math.round(avgAnki)} again/day) — increase Anki reviews, reduce new UWorld volume.`;
    uworldBlockSize = 25;
    ankiNewCardCap = 40;
  } else if (omeProgress.behind && daysToShelf > 14) {
    focusMode = "new_content";
    focusExplanation = `OME ${Math.round(omeProgress.actualPct * 100)}% complete vs ${Math.round(omeProgress.expectedPct * 100)}% expected — prioritize new content to catch up.`;
    uworldBlockSize = 40;
    ankiNewCardCap = 30;
  } else if (acc3 < acc7 - 0.1 && acc7 < 0.75) {
    focusMode = "refresh";
    focusExplanation = "Accuracy declining — refresh systems flagged in the last 7 days.";
    uworldBlockSize = 35;
    ankiNewCardCap = 25;
  }

  const latestCheckIn = checkIns7[0];
  if (latestCheckIn?.nbmeScore != null && latestCheckIn.nbmeScore < 65 && focusMode === "new_content") {
    focusMode = "mastery";
    focusExplanation = `Recent NBME ${latestCheckIn.nbmeScore}% — shift toward mastery before adding volume.`;
    uworldBlockSize = 30;
    ankiNewCardCap = 20;
  }

  const weakSystems = Object.entries(trends.bySystem)
    .filter(([, count]) => count >= 2)
    .map(([sys]) => sys);
  const ankiUnsuspendTags = uworldTopicToAnkiTags([...weakSystems, ...sheetTopics]);

  const reviewQueue = mistakes7
    .filter((m) => m.errorReasons.some((r) => CONTENT_REASONS.has(r)))
    .slice(0, 5)
    .map((m) => `QID ${m.qid}: ${m.learningNote ?? m.systemTag}`);

  const { units, balanceNote } = buildUnitBreakdown(
    focusMode,
    uworldBlockSize,
    ankiNewCardCap,
    omeVideosToday,
    weakConcepts.length,
  );

  return {
    focusMode,
    focusExplanation,
    uworldBlockSize,
    ankiNewCardCap,
    ankiReviewTarget: units.ankiReviewCards,
    coachingNote,
    ankiUnsuspendTags,
    reviewQueue,
    unitBreakdown: units,
    balanceNote,
  };
}

export function buildPerformanceReport(
  rotation: Rotation,
  targetDate: string,
  context: AdaptationContext = {},
): PerformanceReport {
  const checkIns7 = getRollingCheckIns(rotation.id, 7);
  const checkIns3 = getRollingCheckIns(rotation.id, 3);
  const adaptation = computeAdaptation(rotation, targetDate, context);
  const omeProgress = getOmeProgress(rotation, targetDate);
  const weakConcepts = getWeakConcepts(rotation.id);

  const acc7 = accuracy(checkIns7);
  const acc3 = accuracy(checkIns3);
  const avgAnki = avgAnkiIncorrects(checkIns7);

  let summary = `7-day UWorld accuracy: ${Math.round(acc7 * 100)}%. `;
  summary += `OME progress: ${Math.round(omeProgress.actualPct * 100)}% of ${omeProgress.totalVideos} videos (${Math.round(omeProgress.expectedPct * 100)}% expected by timeline). `;
  if (weakConcepts.length > 0) {
    summary += `${weakConcepts.length} concept(s) rated weak in self-assessment. `;
  }
  if (context.sheetWeakTopics?.length) {
    summary += `Quiz sheet flags: ${context.sheetWeakTopics.slice(0, 3).join(", ")}.`;
  }

  return {
    summary: summary.trim(),
    uworldAccuracy7d: acc7,
    uworldAccuracy3d: acc3,
    avgAnkiIncorrects: avgAnki,
    omeProgressPct: omeProgress.actualPct,
    omeExpectedPct: omeProgress.expectedPct,
    behindOnOme: omeProgress.behind,
    weakConcepts,
    weakTopicsFromSheet: context.sheetWeakTopics ?? [],
    sheetSummary: context.sheetSummary ?? null,
    focusMode: adaptation.focusMode,
    balanceNote: adaptation.balanceNote,
    coachingNote: adaptation.coachingNote,
  };
}

export function applyAdaptationToDay(rotationId: string, date: string, context: AdaptationContext = {}) {
  const rotation = getRotation(rotationId);
  if (!rotation) return null;

  const adaptation = computeAdaptation(rotation, date, context);
  const existing = getDayPlans(rotationId).find((p) => p.date === date);
  if (!existing) return null;

  return upsertDayPlan({
    ...existing,
    focusMode: adaptation.focusMode,
    focusExplanation: adaptation.focusExplanation,
    uworldBlockSize: adaptation.uworldBlockSize,
    ankiNewCardCap: adaptation.ankiNewCardCap,
    coachingNote: adaptation.coachingNote ?? existing.coachingNote,
    ankiTags: [...new Set([...existing.ankiTags, ...adaptation.ankiUnsuspendTags])],
    adapted: true,
  });
}

export function getMistakeAnalytics(rotationId: string) {
  const mistakes = listMistakes(rotationId);
  const trends = mistakeTrends(mistakes);
  const checkIns = listCheckIns(rotationId);

  const reasonBreakdown = ERROR_REASONS.map((r) => ({
    ...r,
    count: trends.reasonCounts[r.value] ?? 0,
  }));

  return {
    totalMistakes: trends.total,
    contentGapCount: trends.content,
    testTakingGapCount: trends.testTaking,
    systemBreakdown: Object.entries(trends.bySystem).map(([system, count]) => ({ system, count })),
    reasonBreakdown,
    rollingAccuracy: {
      last7: accuracy(getRollingCheckIns(rotationId, 7)),
      last3: accuracy(getRollingCheckIns(rotationId, 3)),
      rotation: accuracy(checkIns),
    },
    avgAnkiIncorrects: avgAnkiIncorrects(getRollingCheckIns(rotationId, 7)),
  };
}

export function getReviewQueue(rotationId: string): string[] {
  const mistakes = listMistakes(rotationId);
  const recent = mistakes.slice(0, 10);
  return recent.map((m) => {
    const reasons = m.errorReasons.join(", ");
    return `${m.systemTag} — QID ${m.qid} (${reasons})${m.learningNote ? `: ${m.learningNote}` : ""}`;
  });
}
