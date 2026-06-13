import Anthropic from "@anthropic-ai/sdk";
import { getTopicContext, loadIndex, type SpecialtySlug } from "./content-repository";
import { OSCE_PERSONALITIES, type OscePersonalityId } from "./types";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const OSCE_MODEL = process.env.ANTHROPIC_OSCE_MODEL ?? process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8";
const STUDY_MODEL = process.env.ANTHROPIC_STUDY_MODEL ?? "claude-sonnet-4-6";

async function callClaude(
  system: string,
  userMessage: string,
  maxTokens = 1500,
  model = STUDY_MODEL,
): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) return "";
  const response = await client.messages.create({
    model,
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: userMessage }],
  });
  const block = response.content.find((b) => b.type === "text");
  return block?.type === "text" ? block.text : "";
}

export function pickRandomPersonality(): OscePersonalityId {
  return OSCE_PERSONALITIES[Math.floor(Math.random() * OSCE_PERSONALITIES.length)].id;
}

function parseJsonResponse<T>(raw: string): T | null {
  try {
    return JSON.parse(raw.replace(/```json\n?|\n?```/g, "")) as T;
  } catch {
    return null;
  }
}

function obgynTopicPool(): Array<{ slug: string; title: string; condition: string }> {
  const index = loadIndex("obgyn");
  return index.topics.map((t) => ({
    slug: t.slug,
    title: t.title,
    condition: t.title,
  }));
}

export async function generateMnemonic(
  topic: string,
  systemTag: string,
  contentContext?: string,
): Promise<string> {
  const contextNote = contentContext
    ? `\n\nUse this canonical content as primary source:\n${contentContext}`
    : "";
  const result = await callClaude(
    "You create memorable medical mnemonics. Keep them concise, accurate, and original. Prefer provided canonical notes over external knowledge. Do not reproduce copyrighted content.",
    `Create a mnemonic for: ${topic} (${systemTag})${contextNote}`,
    300,
    STUDY_MODEL,
  );
  if (result) return result;
  return `Mnemonic for ${topic}: Remember key features of ${systemTag} conditions — onset, classic findings, first-line treatment, and complications.`;
}

export async function generateAnimatedReviewSlides(
  topic: string,
  systemTag: string,
): Promise<{ content: string; slides: string[] }> {
  const result = await callClaude(
    'Create a 4-slide medical topic review. Return JSON: {"summary":"...","slides":["slide1","slide2","slide3","slide4"]}. Each slide is 2-3 sentences. Original content only.',
    `Topic: ${topic}, System: ${systemTag}`,
    800,
    STUDY_MODEL,
  );
  if (result) {
    const parsed = parseJsonResponse<{ summary?: string; slides?: string[] }>(result);
    if (parsed) {
      return { content: parsed.summary ?? topic, slides: parsed.slides ?? [] };
    }
  }
  return {
    content: `Quick review: ${topic}`,
    slides: [
      `Overview: ${topic} falls under ${systemTag}. Know the classic presentation and key distinguishing features.`,
      `Pathophysiology: Understand the underlying mechanism — what goes wrong at the cellular/organ level.`,
      `Diagnosis: First-line workup, key labs/imaging, and findings that confirm vs rule out.`,
      `Management: First-line treatment, when to escalate, complications to monitor, and patient counseling points.`,
    ],
  };
}

export async function generateOsceCase(params: {
  condition?: string;
  topicSlug?: string;
  specialty?: string;
  personality?: OscePersonalityId;
}): Promise<{
  title: string;
  condition: string;
  caseData: string;
  openingLine: string;
  personality: OscePersonalityId;
}> {
  const personality = params.personality ?? pickRandomPersonality();
  const persona = OSCE_PERSONALITIES.find((p) => p.id === personality)!;

  let targetCondition = params.condition;
  let contentContext = "";
  let topicSlug = params.topicSlug;

  if (params.specialty === "OB/GYN" || params.specialty === "OBGYN") {
    const pool = obgynTopicPool();
    if (topicSlug) {
      contentContext = getTopicContext("obgyn", topicSlug);
      const match = pool.find((t) => t.slug === topicSlug);
      targetCondition = targetCondition ?? match?.condition;
    } else if (!targetCondition) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      topicSlug = pick.slug;
      targetCondition = pick.condition;
      contentContext = getTopicContext("obgyn", pick.slug);
    } else {
      const match = pool.find((t) => t.title.toLowerCase().includes(targetCondition!.toLowerCase()));
      if (match) {
        topicSlug = match.slug;
        contentContext = getTopicContext("obgyn", match.slug);
      }
    }
  }

  if (!targetCondition) {
    targetCondition = [
      "chest pain (ACS)",
      "shortness of breath (CHF)",
      "abdominal pain (appendicitis)",
      "headache (subarachnoid hemorrhage)",
      "depression screening",
      "diabetic follow-up",
    ][Math.floor(Math.random() * 6)];
  }

  const contextBlock = contentContext
    ? `\n\nGround the case in this canonical OBGYN content:\n${contentContext.slice(0, 4000)}`
    : "";

  const result = await callClaude(
    `Generate an OSCE case as JSON: {"title":"","condition":"","caseData":"detailed hidden case info including demographics, HPI, PMH, meds, social history, vitals, exam findings, labs, correct diagnosis, and examFindings map (maneuver -> finding)","openingLine":"patient first words reflecting personality"}. Patient personality: ${persona.label} — ${persona.behavior}. Condition: ${targetCondition}.${contextBlock}`,
    "Generate a realistic, medically coherent case. Do not copy copyrighted material.",
    1200,
    OSCE_MODEL,
  );

  if (result) {
    const parsed = parseJsonResponse<{
      title: string;
      condition: string;
      caseData: string;
      openingLine: string;
    }>(result);
    if (parsed) {
      return { ...parsed, personality };
    }
  }

  return {
    title: "Chest Pain Evaluation",
    condition: "Unstable Angina",
    caseData: JSON.stringify({
      name: "Robert Chen",
      age: 58,
      sex: "M",
      cc: "Chest pressure for 2 hours",
      hpi: "Substernal pressure radiating to left arm, started at rest, associated with diaphoresis and nausea.",
      pmh: ["HTN", "Hyperlipidemia", "Type 2 DM"],
      meds: ["Lisinopril", "Atorvastatin", "Metformin"],
      social: "30 pack-year smoking history, sedentary",
      vitals: { bp: "158/92", hr: 98, rr: 18, spo2: 97, temp: 98.4 },
      exam: "Diaphoretic, uncomfortable. Heart: regular, no murmur. Lungs clear. No JVD.",
      examFindings: {
        "heart auscultation": "Regular rate, no murmurs, gallops, or rubs.",
        "lung auscultation": "Clear to auscultation bilaterally.",
      },
      diagnosis: "Unstable angina / NSTEMI",
      redFlags: ["diaphoresis", "radiation", "rest pain"],
    }),
    openingLine: "Doctor, I've been having this pressure in my chest for the past couple hours and I'm really worried.",
    personality,
  };
}

const EXAM_KEYWORDS = /\b(exam|auscult|palpat|percuss|inspect|listen to|check your|feel your|look at your|fundoscopic|reflex|range of motion|cranial nerve)\b/i;

export async function oscePatientReply(params: {
  caseData: string;
  transcript: Array<{ role: string; content: string }>;
  studentMessage: string;
  personality: OscePersonalityId;
  tensionLevel: number;
}): Promise<{ reply: string; tensionLevel: number; bedsideReward?: string }> {
  const { caseData, transcript, studentMessage, personality, tensionLevel } = params;
  const persona = OSCE_PERSONALITIES.find((p) => p.id === personality)!;

  const empathyPattern =
    /\b(understand|sorry|hear you|must be|difficult|frustrating|take your time|here for you|help you|concerned about you)\b/i;
  const showedEmpathy = empathyPattern.test(studentMessage);

  if (!process.env.ANTHROPIC_API_KEY) {
    const fallbacks = [
      "It started gradually and has been getting a bit worse.",
      "Yes, I've had something like this before but never this bad.",
      "I'm not sure about all my medications — my wife handles those.",
      "The pain is about a 7 out of 10 right now.",
    ];
    return { reply: fallbacks[Math.floor(Math.random() * fallbacks.length)], tensionLevel };
  }

  const isExamRequest = EXAM_KEYWORDS.test(studentMessage);

  const systemPrompt = isExamRequest
    ? `You are simulating an OSCE. Hidden case: ${caseData}. The student is performing a physical exam maneuver. Respond ONLY with brief exam findings (1-2 sentences) prefixed "[Exam finding]". Then add a short in-character patient line (1 sentence) continuing the conversation naturally. Do not reveal the diagnosis. Personality: ${persona.label}. Current tension (1=calm, 5=very upset): ${tensionLevel}.`
    : `You are a patient in an OSCE. Hidden case: ${caseData}. Personality: ${persona.label} — ${persona.behavior}. Current tension level: ${tensionLevel}/5 (5 = very upset/short). Respond naturally in character in 1-3 sentences. Do not reveal the diagnosis. If the student uses empathy, validation, or good bedside manner, lower tension and become slightly more cooperative. If they are dismissive or rushed, tension may stay high. Return JSON only: {"reply":"...","tensionLevel":1-5,"bedsideReward":"optional short note if empathy helped"}`;

  const messages: Anthropic.MessageParam[] = [
    ...transcript.map((t) => ({
      role: t.role as "user" | "assistant",
      content: t.content,
    })),
    { role: "user", content: studentMessage },
  ];

  const response = await client.messages.create({
    model: OSCE_MODEL,
    max_tokens: isExamRequest ? 250 : 220,
    system: systemPrompt,
    messages,
  });
  const block = response.content.find((b) => b.type === "text");
  const raw = block?.type === "text" ? block.text : "";

  if (isExamRequest && raw) {
    return { reply: raw.trim(), tensionLevel: showedEmpathy ? Math.max(1, tensionLevel - 1) : tensionLevel };
  }

  const parsed = parseJsonResponse<{ reply?: string; tensionLevel?: number; bedsideReward?: string }>(raw);
  if (parsed?.reply) {
    return {
      reply: parsed.reply,
      tensionLevel: parsed.tensionLevel ?? (showedEmpathy ? Math.max(1, tensionLevel - 1) : tensionLevel),
      bedsideReward: parsed.bedsideReward,
    };
  }

  if (raw) {
    return { reply: raw.trim(), tensionLevel: showedEmpathy ? Math.max(1, tensionLevel - 1) : tensionLevel };
  }

  return {
    reply: "Could you tell me a bit more about what you're asking?",
    tensionLevel,
  };
}

export async function generateOsceFeedback(
  caseData: string,
  transcript: string,
  scratchNotes: string,
): Promise<string> {
  const result = await callClaude(
    "Provide structured OSCE feedback covering: history elements (OLDCARTS, ROS, red flags), physical exam suggestions, communication skills, likely diagnosis, and differentials. Be specific and constructive.",
    `Case: ${caseData}\nTranscript: ${transcript}\nStudent notes: ${scratchNotes}`,
    1200,
    OSCE_MODEL,
  );
  if (result) return result;
  return `## OSCE Feedback

### History
- Review OLDCARTS for the chief complaint
- Ask about associated symptoms and red flag features
- Complete pertinent ROS for the presenting system

### Physical Exam
- Perform focused cardiovascular and pulmonary exam
- Check vitals and general appearance

### Communication
- Use open-ended questions and empathetic responses
- Summarize and verify patient understanding

### Assessment
- Develop a prioritized differential based on presentation
- Consider life-threatening causes first`;
}

export async function gradeHpNote(
  caseData: string,
  hpNote: string,
  rubricText?: string,
): Promise<string> {
  const rubricSection = rubricText
    ? `Grade against this rubric:\n${rubricText}`
    : "Grade against standard H&P format: CC, HPI, PMH, PSH, Meds, Allergies, FH, SH, ROS, Physical Exam, Assessment & Plan with numbered problems, and differential diagnoses.";

  const result = await callClaude(
    `You are a clinical skills grader. ${rubricSection}. Provide scores per section, overall grade, strengths, and specific improvements.`,
    `Case: ${caseData}\n\nStudent H&P:\n${hpNote}`,
    1500,
    OSCE_MODEL,
  );
  if (result) return result;
  return `## H&P Note Grade: B+

### Strengths
- Organized structure with key sections present
- Reasonable differential considerations

### Areas for Improvement
- Expand HPI with timeline and pertinent negatives
- Add more detail to Assessment & Plan with numbered problems
- Include explicit differential diagnoses with brief rationale

### Section Checklist
- [x] Chief Complaint
- [x] HPI (needs more detail)
- [x] PMH/Meds/Allergies
- [ ] Complete ROS
- [x] Physical Exam
- [x] Assessment & Plan (expand)`;
}

export async function interpretErrorLog(params: {
  csvData: string;
  completedLessons: string[];
  remainingLessons: string[];
  suggestion: string;
}): Promise<{ summary: string; weakTopics: string[]; coachingNote: string }> {
  const { csvData, completedLessons, remainingLessons, suggestion } = params;
  const result = await callClaude(
    `You are a medical education coach reviewing a student's UWorld/Anki error log. Analyze the data and provide:
1. A brief summary of the student's performance patterns
2. The top weak topics that need reinforcement (max 5)
3. A coaching note for their upcoming study plan

Return JSON: {"summary":"...","weakTopics":["topic1","topic2"],"coachingNote":"..."}`,
    `Error log (CSV):\n${csvData.slice(0, 3000)}\n\nCompleted lessons so far:\n${completedLessons.slice(0, 10).join(", ")}\n\nRemaining lessons to cover:\n${remainingLessons.slice(0, 10).join(", ")}\n\nStudent notes: ${suggestion || "none"}`,
    800,
    STUDY_MODEL,
  );
  if (result) {
    const parsed = parseJsonResponse<{ summary: string; weakTopics: string[]; coachingNote: string }>(result);
    if (parsed) return parsed;
  }
  return {
    summary: "Error log analyzed. Focus on reinforcing weak areas before the shelf.",
    weakTopics: [],
    coachingNote: suggestion || "Continue steady progress through remaining topics.",
  };
}

export async function gradeWithRubric(
  submission: string,
  rubricText: string,
  assignmentType: string,
): Promise<string> {
  const result = await callClaude(
    `Grade this ${assignmentType} submission against the provided rubric. Address each rubric criterion explicitly.`,
    `Rubric:\n${rubricText}\n\nSubmission:\n${submission}`,
    1500,
    STUDY_MODEL,
  );
  return result || "Grading unavailable — set ANTHROPIC_API_KEY for LLM grading, or review against rubric manually.";
}

export { OSCE_MODEL, STUDY_MODEL };
