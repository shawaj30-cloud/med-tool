import { NextResponse } from "next/server";
import {
  listSpecialties,
  listTopicsWithProgress,
  getTopic,
  searchTopics,
  saveTopicSections,
  type SpecialtySlug,
} from "@/lib/content-repository";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const specialty = (searchParams.get("specialty") ?? "obgyn") as SpecialtySlug;
  const slug = searchParams.get("slug");
  const q = searchParams.get("q");
  const category = searchParams.get("category") ?? undefined;

  if (!slug && !q && !searchParams.has("specialty")) {
    return NextResponse.json(listSpecialties());
  }

  if (slug) {
    const topic = getTopic(specialty, slug);
    if (!topic) return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    return NextResponse.json(topic);
  }

  if (q) {
    return NextResponse.json(searchTopics(specialty, q));
  }

  return NextResponse.json(listTopicsWithProgress(specialty, category));
}

export async function PUT(request: Request) {
  const body = await request.json();
  const { specialty = "obgyn", slug, studySections, personalNotes } = body;
  if (!slug || !studySections) {
    return NextResponse.json({ error: "slug and studySections required" }, { status: 400 });
  }
  const topic = saveTopicSections(specialty as SpecialtySlug, slug, studySections, personalNotes ?? "");
  if (!topic) return NextResponse.json({ error: "Topic not found" }, { status: 404 });
  return NextResponse.json(topic);
}
