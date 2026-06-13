export type ErrorReason =
  | "missed_content"
  | "misunderstood_question"
  | "rushed"
  | "overthought"
  | "guessed"
  | "application_error"
  | "fatigue";

export type FocusMode = "new_content" | "mastery" | "refresh";

export type RubricType = "osce" | "hp_note" | "assignment";

export type OsceSessionStatus = "active" | "feedback" | "hp_note" | "completed";

export interface Rotation {
  id: string;
  name: string;
  specialty: string;
  startDate: string;
  endDate: string;
  shelfDate: string | null;
  quizSheetUrl: string | null;
  status: "active" | "completed";
  ankiTags: string[];
  createdAt: string;
}

export interface CoreConcept {
  id: string;
  title: string;
  summary: string;
  topicSlug: string;
  topicTitle: string;
}

export interface ConceptAssessment {
  id: string;
  rotationId: string;
  date: string;
  topicSlug: string;
  conceptId: string;
  conceptTitle: string;
  rating: number;
  createdAt: string;
}

export interface StudyUnitBreakdown {
  omeVideos: number;
  uworldQuestions: number;
  uworldMasteryQuestions: number;
  uworldNewQuestions: number;
  ankiNewCards: number;
  ankiReviewCards: number;
  conceptReviewCount: number;
}

export interface PerformanceReport {
  summary: string;
  uworldAccuracy7d: number;
  uworldAccuracy3d: number;
  avgAnkiIncorrects: number;
  omeProgressPct: number;
  omeExpectedPct: number;
  behindOnOme: boolean;
  weakConcepts: Array<{ topicSlug: string; conceptTitle: string; rating: number }>;
  weakTopicsFromSheet: string[];
  sheetSummary: string | null;
  focusMode: FocusMode;
  balanceNote: string;
  coachingNote: string | null;
}

export type OscePersonalityId = "anxious" | "minimizer" | "frustrated" | "vague";

export interface OscePersonality {
  id: OscePersonalityId;
  label: string;
  behavior: string;
}

export interface DayPlan {
  id: string;
  rotationId: string;
  date: string;
  omeLessons: string[];
  uworldTopics: string[];
  ankiTags: string[];
  focusMode: FocusMode;
  focusExplanation: string;
  uworldBlockSize: number;
  ankiNewCardCap: number;
  coachingNote: string | null;
  adapted: boolean;
  completed: boolean;
}

export interface DailyCheckIn {
  id: string;
  rotationId: string;
  date: string;
  uworldTotal: number;
  uworldIncorrect: number;
  ankiIncorrects: number;
  omeVideosCompleted: number;
  uworldSystem: string | null;
  ankiCardsReviewed: number | null;
  ankiNewCards: number | null;
  studyMinutes: number | null;
  focusRating: number | null;
  nbmeForm: string | null;
  nbmeScore: number | null;
  createdAt: string;
}

export interface MistakeEntry {
  id: string;
  rotationId: string;
  date: string;
  qid: string;
  systemTag: string;
  errorReasons: ErrorReason[];
  learningNote: string | null;
  ankiTags: string[];
  createdAt: string;
}

export interface StudyAid {
  id: string;
  rotationId: string | null;
  topic: string;
  systemTag: string;
  type: "mnemonic" | "trick" | "animated_review";
  content: string;
  slides: string | null;
  favorite: boolean;
  createdAt: string;
}

export interface Rubric {
  id: string;
  rotationId: string | null;
  name: string;
  type: RubricType;
  filePath: string;
  extractedText: string;
  createdAt: string;
}

export interface OsceSession {
  id: string;
  rotationId: string | null;
  scenarioTitle: string;
  condition: string;
  caseData: string;
  personality: OscePersonalityId | null;
  tensionLevel: number;
  transcript: string;
  scratchNotes: string;
  feedback: string | null;
  hpNote: string | null;
  hpGrade: string | null;
  status: OsceSessionStatus;
  voiceEnabled: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface AdaptedDayOutput {
  focusMode: FocusMode;
  focusExplanation: string;
  uworldBlockSize: number;
  ankiNewCardCap: number;
  ankiReviewTarget: number;
  coachingNote: string | null;
  ankiUnsuspendTags: string[];
  reviewQueue: string[];
  unitBreakdown: StudyUnitBreakdown;
  balanceNote: string;
}

export type MilestoneType = "shelf" | "osce" | "nbme" | "custom";

export interface RotationMilestone {
  id: string;
  rotationId: string;
  type: MilestoneType;
  label: string;
  date: string;
  notes: string | null;
}

export interface ParsedOverviewSection {
  id: string;
  title: string;
  content: string;
  placeholder?: string;
}

export interface ParsedOverview {
  title: string;
  category: string;
  sourcePdf: string;
  intro: string;
  studySections: ParsedOverviewSection[];
  personalNotes: string;
  progress: number;
}

export const STUDY_SECTIONS: Omit<ParsedOverviewSection, "content">[] = [
  { id: "definition", title: "Definition & Scope", placeholder: "What is this condition? Key definitions and scope of the problem." },
  { id: "epidemiology", title: "Epidemiology & Risk Factors", placeholder: "Who gets it? Major risk factors and prevalence." },
  { id: "presentation", title: "Presentation", placeholder: "Classic signs, symptoms, and how patients present." },
  { id: "diagnosis", title: "Diagnosis & Workup", placeholder: "First-line tests, imaging, labs, and diagnostic criteria." },
  { id: "management", title: "Management", placeholder: "First-line treatment, when to escalate, and monitoring." },
  { id: "complications", title: "Complications", placeholder: "What can go wrong? Red flags and sequelae." },
  { id: "board_pearls", title: "Board Pearls", placeholder: "High-yield facts, buzzwords, and common traps." },
];

export const MILESTONE_TYPE_LABELS: Record<MilestoneType, string> = {
  shelf: "Shelf Exam",
  osce: "OSCE",
  nbme: "NBME Practice Form",
  custom: "Other",
};

export const MILESTONE_TYPE_COLORS: Record<MilestoneType, string> = {
  shelf: "bg-rose-100 text-rose-800 border-rose-200",
  osce: "bg-violet-100 text-violet-800 border-violet-200",
  nbme: "bg-blue-100 text-blue-800 border-blue-200",
  custom: "bg-slate-100 text-slate-700 border-slate-200",
};

export const ERROR_REASONS: { value: ErrorReason; label: string; category: "content" | "test_taking" }[] = [
  { value: "missed_content", label: "Missed content", category: "content" },
  { value: "application_error", label: "Application error", category: "content" },
  { value: "misunderstood_question", label: "Misunderstood question", category: "test_taking" },
  { value: "rushed", label: "Rushed", category: "test_taking" },
  { value: "overthought", label: "Overthought", category: "test_taking" },
  { value: "guessed", label: "Guessed", category: "test_taking" },
  { value: "fatigue", label: "Fatigue", category: "test_taking" },
];

export const FOCUS_MODE_LABELS: Record<FocusMode, string> = {
  new_content: "New content",
  mastery: "Mastery",
  refresh: "Refresh",
};

export const OSCE_PERSONALITIES: OscePersonality[] = [
  { id: "anxious", label: "Anxious", behavior: "Worried, asks many questions, seeks reassurance before opening up." },
  { id: "minimizer", label: "Minimizer", behavior: "Downplays symptoms and avoids details until directly asked." },
  { id: "frustrated", label: "Frustrated", behavior: "Irritated by delays; gives short answers until the student shows empathy." },
  { id: "vague", label: "Vague historian", behavior: "Uncertain about timeline and details; needs focused, guided questions." },
];
