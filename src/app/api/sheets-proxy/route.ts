import { NextResponse } from "next/server";

function sheetsUrlToCsvUrl(url: string): string | null {
  // Handles: /spreadsheets/d/{id}/edit, /spreadsheets/d/{id}/view, etc.
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (!match) return null;
  const sheetId = match[1];
  // Optionally extract gid for a specific sheet tab
  const gidMatch = url.match(/[?&#]gid=(\d+)/);
  const gid = gidMatch ? `&gid=${gidMatch[1]}` : "";
  return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv${gid}`;
}

export async function POST(request: Request) {
  const { url } = await request.json() as { url: string };
  const csvUrl = sheetsUrlToCsvUrl(url);
  if (!csvUrl) {
    return NextResponse.json({ error: "Invalid Google Sheets URL" }, { status: 400 });
  }

  try {
    const res = await fetch(csvUrl);
    if (!res.ok) {
      return NextResponse.json({ error: "Could not fetch sheet. Make sure it is set to 'Anyone with the link can view'." }, { status: 400 });
    }
    const csv = await res.text();
    return NextResponse.json({ csv });
  } catch {
    return NextResponse.json({ error: "Failed to fetch Google Sheets data." }, { status: 500 });
  }
}
