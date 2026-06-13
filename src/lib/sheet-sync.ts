import { interpretErrorLog } from "./llm";

function sheetsUrlToCsvUrl(url: string): string | null {
  const match = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
  if (!match) return null;
  const sheetId = match[1];
  const gidMatch = url.match(/[?&#]gid=(\d+)/);
  const gid = gidMatch ? `&gid=${gidMatch[1]}` : "";
  return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv${gid}`;
}

export async function fetchQuizSheetCsv(url: string): Promise<string | null> {
  const csvUrl = sheetsUrlToCsvUrl(url);
  if (!csvUrl) return null;
  try {
    const res = await fetch(csvUrl);
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

export async function analyzeQuizSheet(params: {
  quizSheetUrl: string;
  completedLessons: string[];
  remainingLessons: string[];
}): Promise<{ summary: string; weakTopics: string[]; coachingNote: string } | null> {
  const csv = await fetchQuizSheetCsv(params.quizSheetUrl);
  if (!csv) return null;
  return interpretErrorLog({
    csvData: csv,
    completedLessons: params.completedLessons,
    remainingLessons: params.remainingLessons,
    suggestion: "",
  });
}
