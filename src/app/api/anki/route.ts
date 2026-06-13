import { NextResponse } from "next/server";
import { checkConnection, findCards, suspendByTags, unsuspendByTags, previewTagAction } from "@/lib/anki-connect";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action");

  if (action === "status") {
    return NextResponse.json(await checkConnection());
  }

  const query = searchParams.get("query");
  if (query) {
    try {
      const cards = await findCards(query);
      return NextResponse.json({ count: cards.length, cards: cards.slice(0, 100) });
    } catch (e) {
      return NextResponse.json({ error: e instanceof Error ? e.message : "Anki error" }, { status: 503 });
    }
  }

  return NextResponse.json(await checkConnection());
}

export async function POST(request: Request) {
  const body = await request.json();

  try {
    if (body.action === "preview") {
      const preview = await previewTagAction(body.tags, body.type);
      return NextResponse.json({ preview });
    }

    if (body.action === "suspend") {
      const result = await suspendByTags(body.tags);
      return NextResponse.json(result);
    }

    if (body.action === "unsuspend") {
      const result = await unsuspendByTags(body.tags);
      return NextResponse.json(result);
    }

    if (body.action === "find") {
      const cards = await findCards(body.query);
      return NextResponse.json({ count: cards.length });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "AnkiConnect unavailable. Ensure Anki is open with AnkiConnect installed." },
      { status: 503 }
    );
  }
}
