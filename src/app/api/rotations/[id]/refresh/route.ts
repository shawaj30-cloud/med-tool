import { NextResponse } from "next/server";
import { getRotation, getDayPlans, upsertDayPlan } from "@/lib/repository";
import { generateSchedule } from "@/lib/schedule";
import { interpretErrorLog } from "@/lib/llm";
import { ROTATION_TEMPLATES } from "@/lib/rotation-templates";

// POST /api/rotations/[id]/refresh
// Body: { currentDate: string, sheetsData?: string, suggestion?: string }
// Regenerates future (non-completed) day plans from currentDate forward,
// starting where the completed lessons left off.
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json() as {
    currentDate?: string;
    sheetsData?: string;
    suggestion?: string;
  };

  const rotation = getRotation(id);
  if (!rotation) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const allPlans = getDayPlans(id);
  const today = body.currentDate ?? new Date().toISOString().split("T")[0];

  // Separate completed vs upcoming plans
  const completedPlans = allPlans.filter((p) => p.completed);
  const upcomingPlans = allPlans.filter((p) => !p.completed && p.date >= today);

  // Figure out which lessons have already been covered
  const coveredLessons = completedPlans.flatMap((p) => p.omeLessons);

  // Get the full lesson list for this specialty
  const templateKey = Object.keys(ROTATION_TEMPLATES).find(
    (k) => ROTATION_TEMPLATES[k].specialty === rotation.specialty
  );
  const template = templateKey ? ROTATION_TEMPLATES[templateKey] : ROTATION_TEMPLATES.internal_medicine;
  const allLessons = template.omeLessons;

  // Find where we are in the lesson list
  const coveredSet = new Set(coveredLessons);
  let startLessonIdx = 0;
  for (let i = 0; i < allLessons.length; i++) {
    if (coveredSet.has(allLessons[i])) {
      startLessonIdx = i + 1;
    }
  }

  // Interpret error log if provided
  let coachingNote: string | null = null;
  if (body.sheetsData) {
    const remainingLessons = allLessons.slice(startLessonIdx);
    const interpretation = await interpretErrorLog({
      csvData: body.sheetsData,
      completedLessons: coveredLessons,
      remainingLessons,
      suggestion: body.suggestion ?? "",
    });
    coachingNote = `${interpretation.summary}\n\nWeak areas: ${interpretation.weakTopics.join(", ") || "none identified"}.\n\n${interpretation.coachingNote}`;
  } else if (body.suggestion) {
    coachingNote = body.suggestion;
  }

  // Determine videosPerDay from existing plans (use mode)
  const existingVideoCount = allPlans.find((p) => p.focusMode === "new_content")?.omeLessons.length ?? 2;
  const videosPerDay = Math.max(1, existingVideoCount);

  // Regenerate future plans
  const endDate = upcomingPlans.at(-1)?.date ?? rotation.endDate;
  const newPlans = generateSchedule({
    rotationId: id,
    startDate: today,
    endDate,
    omeLessons: allLessons,
    videosPerDay,
    ankiTagPrefix: template.ankiTagPrefix,
    shelfDate: rotation.shelfDate,
    startLessonIdx,
  });

  // Upsert each refreshed plan (preserves completed=false, overwrites future plans)
  for (const plan of newPlans) {
    const withCoaching = coachingNote && plan.date === today
      ? { ...plan, coachingNote }
      : plan;
    upsertDayPlan(withCoaching);
  }

  const updated = getDayPlans(id);
  return NextResponse.json({ plans: updated, refreshedCount: newPlans.length });
}
