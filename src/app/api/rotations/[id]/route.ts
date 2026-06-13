import { NextResponse } from "next/server";
import { getRotation, getDayPlans, updateRotationAnkiTags, completeRotation, listMilestones, replaceMilestones, markDayPlanCompleted, bulkMarkDaysCompleted, updateRotationQuizSheetUrl } from "@/lib/repository";
import { bulkCreateDayPlans } from "@/lib/repository";
import { generateSchedule } from "@/lib/schedule";
import { ROTATION_TEMPLATES } from "@/lib/rotation-templates";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rotation = getRotation(id);
  if (!rotation) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const plans = getDayPlans(id);
  const milestones = listMilestones(id);
  return NextResponse.json({ rotation, plans, milestones });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();

  if (body.action === "complete") {
    completeRotation(id);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "markDayCompleted") {
    markDayPlanCompleted(id, body.date, body.completed ?? true);
    return NextResponse.json({ ok: true });
  }

  if (body.action === "bulkMarkCompleted") {
    bulkMarkDaysCompleted(id, body.dates ?? []);
    return NextResponse.json({ ok: true });
  }

  if (body.milestones) {
    const milestones = replaceMilestones(id, body.milestones);
    return NextResponse.json({ milestones });
  }

  if (body.ankiTags) {
    updateRotationAnkiTags(id, body.ankiTags);
  }

  if (body.quizSheetUrl !== undefined) {
    updateRotationQuizSheetUrl(id, body.quizSheetUrl || null);
  }

  if (body.generateSchedule) {
    const rotation = getRotation(id);
    if (!rotation) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const templateKey = Object.keys(ROTATION_TEMPLATES).find(
      (k) => ROTATION_TEMPLATES[k].specialty === rotation.specialty
    );
    const template = templateKey ? ROTATION_TEMPLATES[templateKey] : ROTATION_TEMPLATES.internal_medicine;

    const plans = generateSchedule({
      rotationId: id,
      startDate: rotation.startDate,
      endDate: rotation.endDate,
      omeLessons: body.omeLessons ?? template.omeLessons,
      videosPerDay: body.videosPerDay ?? 2,
      ankiTagPrefix: template.ankiTagPrefix,
      shelfDate: rotation.shelfDate,
    });
    bulkCreateDayPlans(plans);
    const allTags = [...new Set(plans.flatMap((p) => p.ankiTags))];
    updateRotationAnkiTags(id, allTags);
    return NextResponse.json({ plans, ankiTags: allTags });
  }

  return NextResponse.json({ ok: true, rotation: getRotation(id) });
}
