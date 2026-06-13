import { NextResponse } from "next/server";
import { getActiveRotation, getDayPlans, listRotations, listMilestones } from "@/lib/repository";
import { computeAdaptation, getReviewQueue } from "@/lib/adaptive-engine";
import { formatDate } from "@/lib/schedule";
import { getUpcomingMilestones } from "@/lib/timeline";
import type { RotationMilestone } from "@/lib/types";

export async function GET() {
  const active = getActiveRotation();
  const today = formatDate();
  let todayPlan = null;
  let adaptation = null;
  let reviewQueue: string[] = [];
  let milestones: RotationMilestone[] = [];
  let upcomingMilestones: RotationMilestone[] = [];

  if (active) {
    todayPlan = getDayPlans(active.id).find((p) => p.date === today) ?? null;
    adaptation = computeAdaptation(active, today);
    reviewQueue = getReviewQueue(active.id);
    milestones = listMilestones(active.id);
    upcomingMilestones = getUpcomingMilestones(milestones, today, 60);
  }

  return NextResponse.json({
    activeRotation: active,
    todayPlan,
    adaptation,
    reviewQueue,
    milestones,
    upcomingMilestones,
    rotations: listRotations(),
  });
}
