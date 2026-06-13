/**
 * Bootstrap OBGYN content repository from Med Ed pre-reading PDFs.
 * Run: node scripts/bootstrap-obgyn-content.js
 */
const fs = require("fs");
const path = require("path");

const PDF_DIR = path.join(process.cwd(), "Med Ed - OBGYN Pre-Reading");
const CONTENT_DIR = path.join(process.cwd(), "content", "obgyn");
const TOPICS_DIR = path.join(CONTENT_DIR, "topics");

const CATEGORY_RULES = [
  { match: /labor|delivery|pregnancy|prenatal|antenatal|postpartum|ectopic|abort|trimester|multifetal|alloimmun|teratogen|diabetes in pregnancy|hypertension|eclampsia|molar|trophoblastic|obstetrical|protraction|physiology of pregnancy|preconception|pre- and post-term/i, category: "obstetrics" },
  { match: /contraception|amenorrhea|puberty|infertil|pcos|menopause|pelvic organ|incontinence|adnexal|ovarian|vaginal|vulvar|cancer|infection|anatomy|torch/i, category: "gynecology" },
];

function slugify(name) {
  return name
    .replace(/\.pdf$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function categorize(title) {
  for (const rule of CATEGORY_RULES) {
    if (rule.match.test(title)) return rule.category;
  }
  return "gynecology";
}

function uworldTopic(category) {
  if (category === "obstetrics") return "Obstetrics";
  return "Gynecology";
}

function overviewTemplate(title, category, pdfFile) {
  return `# ${title}

> **Source of truth:** Start with the linked Med Ed pre-reading PDF. Add notes below as you study. Use \`[external]\` for facts added from UWorld, OME, or Claude research.

## Source Documents

- [${pdfFile}](../../sources/${encodeURIComponent(pdfFile)})

## Category

${category}

## High-Yield Summary

<!-- Fill in after reading the primary source -->

### Definition / Scope



### Epidemiology & Risk Factors



### Presentation



### Diagnosis / Workup



### Management



### Complications



### Board Pearls



## Linked Study Resources

| Resource | Link / ID |
|---|---|
| OME lesson | |
| UWorld system | ${uworldTopic(category)} |
| AnKing tags | \`#OME::\`, \`#UWorld::Step2::\` |

## Personal Notes

<!-- Mistake-log learnings, mnemonics, and tricks go here -->

`;
}

const pdfs = fs.readdirSync(PDF_DIR).filter((f) => f.endsWith(".pdf")).sort();
const topics = pdfs.map((pdf) => {
  const title = pdf.replace(/\.pdf$/i, "");
  const slug = slugify(title);
  const category = categorize(title);
  return {
    slug,
    title,
    category,
    sourcePdf: pdf,
    uworldTopic: uworldTopic(category),
    omeLesson: `OB/GYN: ${title}`,
    ankiTags: [`#OME::OB_GYN_${slug.replace(/-/g, "_")}`, `#UWorld::Step2::${uworldTopic(category)}`],
    status: "seeded",
  };
});

fs.mkdirSync(TOPICS_DIR, { recursive: true });
fs.mkdirSync(path.join(CONTENT_DIR, "sources"), { recursive: true });

// Write index
fs.writeFileSync(
  path.join(CONTENT_DIR, "index.json"),
  JSON.stringify({
    specialty: "OB/GYN",
    version: 1,
    description: "Canonical topic catalog for OBGYN rotation. Med Ed pre-reading PDFs are primary sources.",
    sourceDirectory: "Med Ed - OBGYN Pre-Reading",
    topicCount: topics.length,
    topics,
  }, null, 2)
);

// Write each topic folder
for (const topic of topics) {
  const dir = path.join(TOPICS_DIR, topic.slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "meta.json"), JSON.stringify(topic, null, 2));
  fs.writeFileSync(path.join(dir, "overview.md"), overviewTemplate(topic.title, topic.category, topic.sourcePdf));
}

// Symlink or copy note for sources - write a manifest instead since symlinks may not work cross-platform
fs.writeFileSync(
  path.join(CONTENT_DIR, "sources", "README.md"),
  `# OBGYN Source PDFs

PDFs live in \`Med Ed - OBGYN Pre-Reading/\` at the project root.

${pdfs.map((p) => `- [${p}](../../../Med Ed - OBGYN Pre-Reading/${encodeURIComponent(p)})`).join("\n")}
`
);

console.log(`Created ${topics.length} OBGYN topics in content/obgyn/`);
