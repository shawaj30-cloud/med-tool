const ANKI_CONNECT_URL = process.env.ANKI_CONNECT_URL ?? "http://127.0.0.1:8765";

interface AnkiConnectResponse<T = unknown> {
  result: T;
  error: string | null;
}

async function invoke<T>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  const res = await fetch(ANKI_CONNECT_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, version: 6, params }),
  });
  const data = (await res.json()) as AnkiConnectResponse<T>;
  if (data.error) throw new Error(data.error);
  return data.result;
}

export async function ankiVersion(): Promise<number> {
  return invoke<number>("version");
}

export async function findCards(query: string): Promise<number[]> {
  return invoke<number[]>("findCards", { query });
}

export async function suspendCards(cardIds: number[]): Promise<boolean> {
  if (cardIds.length === 0) return false;
  return invoke<boolean>("suspend", { cards: cardIds });
}

export async function unsuspendCards(cardIds: number[]): Promise<boolean> {
  if (cardIds.length === 0) return false;
  return invoke<boolean>("unsuspend", { cards: cardIds });
}

export async function getTags(): Promise<string[]> {
  return invoke<string[]>("getTags");
}

export async function cardsInfo(cardIds: number[]): Promise<Array<{ cardId: number; queue: number; due: number }>> {
  if (cardIds.length === 0) return [];
  return invoke("cardsInfo", { cards: cardIds });
}

export async function tagCardCount(tag: string): Promise<number> {
  const cards = await findCards(`tag:${tag}`);
  return cards.length;
}

export async function suspendByTags(tags: string[]): Promise<{ suspended: number; tags: string[] }> {
  let total = 0;
  for (const tag of tags) {
    const cleanTag = tag.replace(/^#/, "");
    const cards = await findCards(`tag:${cleanTag}`);
    if (cards.length > 0) {
      await suspendCards(cards);
      total += cards.length;
    }
  }
  return { suspended: total, tags };
}

export async function unsuspendByTags(tags: string[]): Promise<{ unsuspended: number; tags: string[] }> {
  let total = 0;
  for (const tag of tags) {
    const cleanTag = tag.replace(/^#/, "");
    const cards = await findCards(`tag:${cleanTag} is:suspended`);
    if (cards.length > 0) {
      await unsuspendCards(cards);
      total += cards.length;
    }
  }
  return { unsuspended: total, tags };
}

export async function previewTagAction(tags: string[], action: "suspend" | "unsuspend"): Promise<Array<{ tag: string; count: number }>> {
  const results: Array<{ tag: string; count: number }> = [];
  for (const tag of tags) {
    const cleanTag = tag.replace(/^#/, "");
    const query = action === "suspend" ? `tag:${cleanTag}` : `tag:${cleanTag} is:suspended`;
    const cards = await findCards(query);
    results.push({ tag, count: cards.length });
  }
  return results;
}

export async function checkConnection(): Promise<{ connected: boolean; version?: number; error?: string }> {
  try {
    const version = await ankiVersion();
    return { connected: true, version };
  } catch (e) {
    return { connected: false, error: e instanceof Error ? e.message : "Connection failed" };
  }
}
