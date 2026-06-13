import { NextResponse } from "next/server";
import { getDayPlans, upsertDayPlan } from "@/lib/repository";
import { applyAdaptationToDay } from "@/lib/adaptive-engine";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date");
  const plans = getDayPlans(id);
  if (date) {
    const plan = plans.find((p) => p.date === date);
    return NextResponse.json(plan ?? null);
  }
  return NextResponse.json(plans);
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();

  if (body.adapt) {
    const adapted = applyAdaptationToDay(id, body.date);
    return NextResponse.json(adapted);
  }

  const plan = upsertDayPlan({ ...body, rotationId: id });
  return NextResponse.json(plan);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.json();
  const plan = upsertDayPlan({ ...body, rotationId: id });
  return NextResponse.json(plan, { status: 201 });
}
