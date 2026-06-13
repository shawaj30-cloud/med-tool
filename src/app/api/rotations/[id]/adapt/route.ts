import { NextResponse } from "next/server";
import { getRotation, getDayPlans } from "@/lib/repository";
import { applyAdaptationToDay, buildPerformanceReport } from "@/lib/adaptive-engine";
import { analyzeQuizSheet } from "@/lib/sheet-sync";
import { formatDate } from "@/lib/schedule";
import type { AdaptationContext } from "@/lib/adaptive-engine";

async function buildContext(rotationId: string): Promise<AdaptationContext> {
  const rotation = getRotation(rotationId);
  if (!rotation?.quizSheetUrl) return {};

  const plans = getDayPlans(rotationId);
  const completedLessons = plans.filter((p) => p.completed).flatMap((p) => p.omeLessons);
  const allLessons = plans.flatMap((p) => p.omeLessons);
  const coveredSet = new Set(completedLessons);
  const remainingLessons = allLessons.filter((l) => !coveredSet.has(l));

  const analysis = await analyzeQuizSheet({
    quizSheetUrl: rotation.quizSheetUrl,
    completedLessons,
    remainingLessons,
  });

  if (!analysis) return {};

  return {
    sheetWeakTopics: analysis.weakTopics,
    sheetSummary: analysis.summary,
    sheetCoachingNote: analysis.coachingNote,
  };
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await request.json()) as { date?: string };

  const rotation = getRotation(id);
  if (!rotation) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const date = body.date ?? formatDate();
  const context = await buildContext(id);
  const plan = applyAdaptationToDay(id, date, context);
  const performanceReport = buildPerformanceReport(rotation, date, context);
  const adaptation = plan
    ? {
        focusMode: plan.focusMode,
        focusExplanation: plan.focusExplanation,
        uworldBlockSize: plan.uworldBlockSize,
        ankiNewCardCap: plan.ankiNewCardCap,
        coachingNote: plan.coachingNote,
      }
    : null;

  return NextResponse.json({ plan, adaptation, performanceReport });
}
