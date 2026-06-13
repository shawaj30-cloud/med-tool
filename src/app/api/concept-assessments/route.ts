import { NextResponse } from "next/server";
import { listConceptAssessments, upsertConceptAssessments, getRotation } from "@/lib/repository";
import { buildPerformanceReport } from "@/lib/adaptive-engine";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rotationId = searchParams.get("rotationId");
  const date = searchParams.get("date");
  if (!rotationId) return NextResponse.json({ error: "rotationId required" }, { status: 400 });

  const assessments = listConceptAssessments(rotationId, date ?? undefined);
  const filtered = date ? assessments.filter((a) => a.date === date) : assessments;
  return NextResponse.json(filtered);
}

export async function POST(request: Request) {
  const body = await request.json() as {
    rotationId: string;
    date: string;
    assessments: Array<{ topicSlug: string; conceptId: string; conceptTitle: string; rating: number }>;
  };

  if (!body.rotationId || !body.date || !body.assessments?.length) {
    return NextResponse.json({ error: "rotationId, date, and assessments required" }, { status: 400 });
  }

  const saved = upsertConceptAssessments(body.rotationId, body.date, body.assessments);
  const rotation = getRotation(body.rotationId);
  const performanceReport = rotation ? buildPerformanceReport(rotation, body.date) : null;

  return NextResponse.json({ assessments: saved, performanceReport }, { status: 201 });
}
