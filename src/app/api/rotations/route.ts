import { NextResponse } from "next/server";
import { listRotations, createRotation } from "@/lib/repository";

export async function GET() {
  return NextResponse.json(listRotations());
}

export async function POST(request: Request) {
  const body = await request.json();
  const shelfFromMilestones = body.milestones?.find((m: { type: string }) => m.type === "shelf");
  const rotation = createRotation({
    ...body,
    shelfDate: body.shelfDate ?? shelfFromMilestones?.date ?? null,
  });
  return NextResponse.json(rotation, { status: 201 });
}
