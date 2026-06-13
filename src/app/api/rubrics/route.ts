import { NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { listRubrics, createRubric, getRubric } from "@/lib/repository";
import { gradeWithRubric } from "@/lib/llm";

const UPLOAD_DIR = path.join(process.cwd(), "uploads", "rubrics");

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rotationId = searchParams.get("rotationId") ?? undefined;
  const id = searchParams.get("id");
  if (id) {
    const rubric = getRubric(id);
    if (!rubric) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(rubric);
  }
  return NextResponse.json(listRubrics(rotationId));
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const name = formData.get("name") as string;
  const type = formData.get("type") as string;
  const rotationId = formData.get("rotationId") as string | null;
  const extractedText = formData.get("extractedText") as string | null;
  const gradeSubmission = formData.get("gradeSubmission") as string | null;
  const rubricId = formData.get("rubricId") as string | null;

  if (gradeSubmission && rubricId) {
    const rubric = getRubric(rubricId);
    if (!rubric) return NextResponse.json({ error: "Rubric not found" }, { status: 404 });
    const grade = await gradeWithRubric(gradeSubmission, rubric.extractedText, rubric.type);
    return NextResponse.json({ grade });
  }

  if (!file || !name || !type) {
    return NextResponse.json({ error: "file, name, and type required" }, { status: 400 });
  }

  await mkdir(UPLOAD_DIR, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  const filePath = path.join(UPLOAD_DIR, `${Date.now()}-${file.name}`);
  await writeFile(filePath, buffer);

  let text = extractedText ?? "";
  if (!text && file.type === "text/plain") {
    text = buffer.toString("utf-8");
  }
  if (!text) {
    text = `[Uploaded ${file.name} — paste rubric text manually or upload .txt for auto-extraction]`;
  }

  const rubric = createRubric({
    rotationId: rotationId || null,
    name,
    type: type as "osce" | "hp_note" | "assignment",
    filePath,
    extractedText: text,
  });

  return NextResponse.json(rubric, { status: 201 });
}
