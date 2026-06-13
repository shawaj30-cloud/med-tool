import { NextResponse } from "next/server";
import {
  listOsceSessions,
  getOsceSession,
  createOsceSession,
  updateOsceSession,
  getRubric,
  getRotation,
} from "@/lib/repository";
import { generateOsceCase, oscePatientReply, generateOsceFeedback, gradeHpNote } from "@/lib/llm";
import { OSCE_PERSONALITIES } from "@/lib/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (id) {
    const session = getOsceSession(id);
    if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(session);
  }
  const rotationId = searchParams.get("rotationId") ?? undefined;
  return NextResponse.json(listOsceSessions(rotationId));
}

export async function POST(request: Request) {
  const body = await request.json();

  if (body.action === "start") {
    const rotation = body.rotationId ? getRotation(body.rotationId) : null;
    const caseData = await generateOsceCase({
      condition: body.condition,
      topicSlug: body.topicSlug,
      specialty: rotation?.specialty,
    });

    const session = createOsceSession({
      rotationId: body.rotationId ?? null,
      scenarioTitle: caseData.title,
      condition: caseData.condition,
      caseData: JSON.stringify(caseData),
      personality: caseData.personality,
      tensionLevel: 3,
      voiceEnabled: body.voiceEnabled ?? false,
    });

    const personalityLabel = OSCE_PERSONALITIES.find((p) => p.id === caseData.personality)?.label;

    return NextResponse.json(
      {
        session,
        openingLine: caseData.openingLine,
        personality: caseData.personality,
        personalityLabel,
      },
      { status: 201 },
    );
  }

  if (body.action === "message") {
    const session = getOsceSession(body.sessionId);
    if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const transcript = JSON.parse(session.transcript || "[]") as Array<{ role: string; content: string }>;
    const parsedCase = JSON.parse(session.caseData);
    const caseInfo = typeof parsedCase.caseData === "string" ? parsedCase.caseData : JSON.stringify(parsedCase);

    transcript.push({ role: "user", content: body.message });
    const { reply, tensionLevel, bedsideReward } = await oscePatientReply({
      caseData: caseInfo,
      transcript: transcript.slice(0, -1),
      studentMessage: body.message,
      personality: session.personality ?? "vague",
      tensionLevel: session.tensionLevel,
    });
    transcript.push({ role: "assistant", content: reply });

    updateOsceSession(body.sessionId, {
      transcript: JSON.stringify(transcript),
      scratchNotes: body.scratchNotes ?? session.scratchNotes,
      tensionLevel,
    });

    return NextResponse.json({ reply, transcript, tensionLevel, bedsideReward });
  }

  if (body.action === "end") {
    const session = getOsceSession(body.sessionId);
    if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const parsedCase = JSON.parse(session.caseData);
    const caseInfo = typeof parsedCase.caseData === "string" ? parsedCase.caseData : JSON.stringify(parsedCase);
    const feedback = await generateOsceFeedback(caseInfo, session.transcript, body.scratchNotes ?? session.scratchNotes);

    updateOsceSession(body.sessionId, {
      feedback,
      scratchNotes: body.scratchNotes ?? session.scratchNotes,
      status: "feedback",
    });

    return NextResponse.json({ feedback });
  }

  if (body.action === "submit_hp") {
    const session = getOsceSession(body.sessionId);
    if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const parsedCase = JSON.parse(session.caseData);
    const caseInfo = typeof parsedCase.caseData === "string" ? parsedCase.caseData : JSON.stringify(parsedCase);

    let rubricText: string | undefined;
    if (body.rubricId) {
      rubricText = getRubric(body.rubricId)?.extractedText;
    }

    const hpGrade = await gradeHpNote(caseInfo, body.hpNote, rubricText);

    updateOsceSession(body.sessionId, {
      hpNote: body.hpNote,
      hpGrade,
      status: "completed",
    });

    return NextResponse.json({ hpGrade });
  }

  if (body.action === "update_notes") {
    updateOsceSession(body.sessionId, { scratchNotes: body.scratchNotes });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}
