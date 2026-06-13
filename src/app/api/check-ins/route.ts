import { NextResponse } from "next/server";
import { listCheckIns, upsertCheckIn, getRotation } from "@/lib/repository";
import { buildPerformanceReport } from "@/lib/adaptive-engine";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rotationId = searchParams.get("rotationId");
  if (!rotationId) return NextResponse.json({ error: "rotationId required" }, { status: 400 });
  return NextResponse.json(listCheckIns(rotationId));
}

export async function POST(request: Request) {
  const body = await request.json();
  const checkIn = upsertCheckIn(body);

  const rotation = getRotation(body.rotationId);
  const performanceReport = rotation ? buildPerformanceReport(rotation, body.date) : null;

  return NextResponse.json({ checkIn, performanceReport }, { status: 201 });
}
