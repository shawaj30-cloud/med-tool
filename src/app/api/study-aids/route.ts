import { NextResponse } from "next/server";
import { listStudyAids, createStudyAid, toggleStudyAidFavorite } from "@/lib/repository";
import { generateMnemonic, generateAnimatedReviewSlides } from "@/lib/llm";

import { getTopicContext } from "@/lib/content-repository";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rotationId = searchParams.get("rotationId") ?? undefined;
  return NextResponse.json(listStudyAids(rotationId));
}

export async function POST(request: Request) {
  const body = await request.json();

  if (body.action === "generate_mnemonic") {
    const contentContext = body.contentSlug
      ? getTopicContext("obgyn", body.contentSlug)
      : undefined;
    const content = await generateMnemonic(body.topic, body.systemTag, contentContext);
    const aid = createStudyAid({
      rotationId: body.rotationId ?? null,
      topic: body.topic,
      systemTag: body.systemTag,
      type: "mnemonic",
      content,
      slides: null,
      favorite: false,
    });
    return NextResponse.json(aid, { status: 201 });
  }

  if (body.action === "generate_review") {
    const { content, slides } = await generateAnimatedReviewSlides(body.topic, body.systemTag);
    const aid = createStudyAid({
      rotationId: body.rotationId ?? null,
      topic: body.topic,
      systemTag: body.systemTag,
      type: "animated_review",
      content,
      slides: JSON.stringify(slides),
      favorite: false,
    });
    return NextResponse.json(aid, { status: 201 });
  }

  if (body.action === "save_trick") {
    const aid = createStudyAid({
      rotationId: body.rotationId ?? null,
      topic: body.topic,
      systemTag: body.systemTag,
      type: "trick",
      content: body.content,
      slides: null,
      favorite: body.favorite ?? false,
    });
    return NextResponse.json(aid, { status: 201 });
  }

  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

export async function PATCH(request: Request) {
  const body = await request.json();
  toggleStudyAidFavorite(body.id, body.favorite);
  return NextResponse.json({ ok: true });
}
