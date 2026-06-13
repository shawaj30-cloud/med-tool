import { NextResponse } from "next/server";
import { ROTATION_TEMPLATES } from "@/lib/rotation-templates";

export async function GET() {
  return NextResponse.json(ROTATION_TEMPLATES);
}
