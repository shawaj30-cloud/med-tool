import { NextResponse } from "next/server";
import { getRotation, getDayPlan } from "@/lib/repository";
import { getConceptsForLessons } from "@/lib/core-concepts";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rotationId = searchParams.get("rotationId");
  const date = searchParams.get("date");

  if (!rotationId || !date) {
    return NextResponse.json({ error: "rotationId and date required" }, { status: 400 });
  }

  const rotation = getRotation(rotationId);
  if (!rotation) return NextResponse.json({ error: "Rotation not found" }, { status: 404 });

  const plan = getDayPlan(rotationId, date);
  const concepts = plan ? getConceptsForLessons(plan.omeLessons, rotation.specialty) : [];

  return NextResponse.json({ concepts, omeLessons: plan?.omeLessons ?? [] });
}
