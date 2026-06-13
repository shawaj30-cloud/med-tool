const SECTION_MAP: Record<string, string> = {
  "definition / scope": "definition",
  "definition & scope": "definition",
  "epidemiology & risk factors": "epidemiology",
  "presentation": "presentation",
  "diagnosis / workup": "diagnosis",
  "diagnosis & workup": "diagnosis",
  "management": "management",
  "complications": "complications",
  "board pearls": "board_pearls",
};

import type { ParsedOverview, ParsedOverviewSection } from "./types";
import { STUDY_SECTIONS } from "./types";

export function parseOverview(markdown: string, sourcePdf = "", category = ""): ParsedOverview {
  const lines = markdown.split("\n");
  const title = lines.find((l) => l.startsWith("# "))?.replace(/^#\s+/, "") ?? "Topic";

  const introMatch = markdown.match(/^> .+$/m);
  const intro = introMatch?.[0].replace(/^>\s*/, "") ?? "";

  const pdfMatch = markdown.match(/\[([^\]]+\.pdf)\]/);
  const pdf = sourcePdf || pdfMatch?.[1] || "";

  const catMatch = markdown.match(/## Category\s*\n\s*(\w+)/);
  const cat = category || catMatch?.[1] || "";

  const sectionContent: Record<string, string> = {};
  const parts = markdown.split(/^### /m);
  for (const part of parts.slice(1)) {
    const nl = part.indexOf("\n");
    if (nl === -1) continue;
    const heading = part.slice(0, nl).trim().toLowerCase();
    const body = part.slice(nl + 1).split(/^## /m)[0].trim();
    const id = SECTION_MAP[heading];
    if (id) {
      sectionContent[id] = body.replace(/<!--[\s\S]*?-->/g, "").trim();
    }
  }

  const personalMatch = markdown.match(/## Personal Notes\s*\n([\s\S]*?)(?=\n## |$)/);
  const personalNotes = personalMatch?.[1]?.replace(/<!--[\s\S]*?-->/g, "").trim() ?? "";

  const studySections: ParsedOverviewSection[] = STUDY_SECTIONS.map((s) => ({
    ...s,
    content: sectionContent[s.id] ?? "",
  }));

  const filled = studySections.filter((s) => s.content.length > 15).length;
  const progress = Math.round((filled / studySections.length) * 100);

  return { title, category: cat, sourcePdf: pdf, intro, studySections, personalNotes, progress };
}

export function buildOverview(parsed: ParsedOverview, omeLesson?: string, uworldTopic?: string): string {
  const sections = parsed.studySections
    .map((s) => `### ${s.title}\n\n${s.content.trim()}\n`)
    .join("\n");

  return `# ${parsed.title}

> ${parsed.intro || "Start with the linked Med Ed pre-reading PDF. Add notes below as you study. Tag external facts with [external]."}

## Source Documents

- [${parsed.sourcePdf}](../../sources/${encodeURIComponent(parsed.sourcePdf)})

## Category

${parsed.category}

## High-Yield Summary

${sections}
## Linked Study Resources

| Resource | Link / ID |
|---|---|
| OME lesson | ${omeLesson ?? ""} |
| UWorld system | ${uworldTopic ?? ""} |
| AnKing tags | See topic metadata |

## Personal Notes

${parsed.personalNotes.trim()}
`;
}

export function computeProgressFromMarkdown(markdown: string): number {
  return parseOverview(markdown).progress;
}
