import { NextResponse } from "next/server";
import { listMistakes, createMistake, deleteMistake, getRotation } from "@/lib/repository";
import { getMistakeAnalytics, buildPerformanceReport } from "@/lib/adaptive-engine";
import { qidToAnkiTag } from "@/lib/rotation-templates";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rotationId = searchParams.get("rotationId");
  if (!rotationId) return NextResponse.json({ error: "rotationId required" }, { status: 400 });

  if (searchParams.get("analytics") === "true") {
    return NextResponse.json(getMistakeAnalytics(rotationId));
  }
  return NextResponse.json(listMistakes(rotationId));
}

export async function POST(request: Request) {
  const body = await request.json();
  const ankiTags = body.ankiTags?.length ? body.ankiTags : [qidToAnkiTag(body.qid)];
  const entry = createMistake({ ...body, ankiTags });

  const rotation = getRotation(body.rotationId);
  const performanceReport = rotation ? buildPerformanceReport(rotation, body.date) : null;

  return NextResponse.json({ entry, performanceReport }, { status: 201 });
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
  deleteMistake(id);
  return NextResponse.json({ ok: true });
}
