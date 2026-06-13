import { v4 as uuidv4 } from "uuid";
import { getDb, parseJson } from "./db";
import type {
  Rotation,
  DayPlan,
  DailyCheckIn,
  MistakeEntry,
  StudyAid,
  Rubric,
  OsceSession,
  ErrorReason,
  FocusMode,
  RotationMilestone,
  MilestoneType,
  ConceptAssessment,
  OscePersonalityId,
} from "./types";

// --- Rotations ---

export function listRotations(): Rotation[] {
  const rows = getDb().prepare("SELECT * FROM rotations ORDER BY created_at DESC").all() as Record<string, unknown>[];
  return rows.map(rowToRotation);
}

export function getRotation(id: string): Rotation | null {
  const row = getDb().prepare("SELECT * FROM rotations WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  return row ? rowToRotation(row) : null;
}

export function getActiveRotation(): Rotation | null {
  const row = getDb().prepare("SELECT * FROM rotations WHERE status = 'active' ORDER BY created_at DESC LIMIT 1").get() as Record<string, unknown> | undefined;
  return row ? rowToRotation(row) : null;
}

export function createRotation(data: {
  name: string;
  specialty: string;
  startDate: string;
  endDate: string;
  shelfDate?: string;
  quizSheetUrl?: string;
  ankiTags?: string[];
  milestones?: Array<{ type: MilestoneType; label: string; date: string; notes?: string }>;
}): Rotation {
  const id = uuidv4();
  const now = new Date().toISOString();
  getDb().prepare(`
    INSERT INTO rotations (id, name, specialty, start_date, end_date, shelf_date, quiz_sheet_url, status, anki_tags, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
  `).run(id, data.name, data.specialty, data.startDate, data.endDate, data.shelfDate ?? null, data.quizSheetUrl ?? null, JSON.stringify(data.ankiTags ?? []), now);

  if (data.milestones?.length) {
    createMilestones(id, data.milestones);
    const shelf = data.milestones.find((m) => m.type === "shelf");
    if (shelf && !data.shelfDate) {
      getDb().prepare("UPDATE rotations SET shelf_date = ? WHERE id = ?").run(shelf.date, id);
    }
  }

  return getRotation(id)!;
}

export function createMilestones(
  rotationId: string,
  milestones: Array<{ type: MilestoneType; label: string; date: string; notes?: string }>
): RotationMilestone[] {
  const insert = getDb().prepare(`
    INSERT INTO rotation_milestones (id, rotation_id, type, label, date, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const now = new Date().toISOString();
  const created: RotationMilestone[] = [];
  for (const m of milestones) {
    const id = uuidv4();
    insert.run(id, rotationId, m.type, m.label, m.date, m.notes ?? null, now);
    created.push({ id, rotationId, type: m.type, label: m.label, date: m.date, notes: m.notes ?? null });
  }
  return created;
}

export function listMilestones(rotationId: string): RotationMilestone[] {
  const rows = getDb()
    .prepare("SELECT * FROM rotation_milestones WHERE rotation_id = ? ORDER BY date")
    .all(rotationId) as Record<string, unknown>[];
  return rows.map(rowToMilestone);
}

export function replaceMilestones(
  rotationId: string,
  milestones: Array<{ type: MilestoneType; label: string; date: string; notes?: string }>
): RotationMilestone[] {
  getDb().prepare("DELETE FROM rotation_milestones WHERE rotation_id = ?").run(rotationId);
  const created = createMilestones(rotationId, milestones);
  const shelf = milestones.find((m) => m.type === "shelf");
  if (shelf) {
    getDb().prepare("UPDATE rotations SET shelf_date = ? WHERE id = ?").run(shelf.date, rotationId);
  }
  return created;
}

function rowToMilestone(row: Record<string, unknown>): RotationMilestone {
  return {
    id: row.id as string,
    rotationId: row.rotation_id as string,
    type: row.type as MilestoneType,
    label: row.label as string,
    date: row.date as string,
    notes: row.notes as string | null,
  };
}

export function updateRotationAnkiTags(id: string, tags: string[]) {
  getDb().prepare("UPDATE rotations SET anki_tags = ? WHERE id = ?").run(JSON.stringify(tags), id);
}

export function updateRotationQuizSheetUrl(id: string, quizSheetUrl: string | null) {
  getDb().prepare("UPDATE rotations SET quiz_sheet_url = ? WHERE id = ?").run(quizSheetUrl, id);
}

export function completeRotation(id: string) {
  getDb().prepare("UPDATE rotations SET status = 'completed' WHERE id = ?").run(id);
}

function rowToRotation(row: Record<string, unknown>): Rotation {
  return {
    id: row.id as string,
    name: row.name as string,
    specialty: row.specialty as string,
    startDate: row.start_date as string,
    endDate: row.end_date as string,
    shelfDate: row.shelf_date as string | null,
    quizSheetUrl: (row.quiz_sheet_url as string | null) ?? null,
    status: row.status as "active" | "completed",
    ankiTags: parseJson(row.anki_tags as string, []),
    createdAt: row.created_at as string,
  };
}

// --- Day Plans ---

export function getDayPlans(rotationId: string): DayPlan[] {
  const rows = getDb().prepare("SELECT * FROM day_plans WHERE rotation_id = ? ORDER BY date").all(rotationId) as Record<string, unknown>[];
  return rows.map(rowToDayPlan);
}

export function getDayPlan(rotationId: string, date: string): DayPlan | null {
  const row = getDb().prepare("SELECT * FROM day_plans WHERE rotation_id = ? AND date = ?").get(rotationId, date) as Record<string, unknown> | undefined;
  return row ? rowToDayPlan(row) : null;
}

export function upsertDayPlan(plan: Omit<DayPlan, "id"> & { id?: string }): DayPlan {
  const id = plan.id ?? uuidv4();
  getDb().prepare(`
    INSERT INTO day_plans (id, rotation_id, date, ome_lessons, uworld_topics, anki_tags, focus_mode, focus_explanation, uworld_block_size, anki_new_card_cap, coaching_note, adapted, completed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(rotation_id, date) DO UPDATE SET
      ome_lessons = excluded.ome_lessons,
      uworld_topics = excluded.uworld_topics,
      anki_tags = excluded.anki_tags,
      focus_mode = excluded.focus_mode,
      focus_explanation = excluded.focus_explanation,
      uworld_block_size = excluded.uworld_block_size,
      anki_new_card_cap = excluded.anki_new_card_cap,
      coaching_note = excluded.coaching_note,
      adapted = excluded.adapted,
      completed = excluded.completed
  `).run(
    id, plan.rotationId, plan.date,
    JSON.stringify(plan.omeLessons), JSON.stringify(plan.uworldTopics), JSON.stringify(plan.ankiTags),
    plan.focusMode, plan.focusExplanation, plan.uworldBlockSize, plan.ankiNewCardCap,
    plan.coachingNote, plan.adapted ? 1 : 0, plan.completed ? 1 : 0
  );
  return getDayPlan(plan.rotationId, plan.date)!;
}

export function markDayPlanCompleted(rotationId: string, date: string, completed: boolean): void {
  getDb().prepare("UPDATE day_plans SET completed = ? WHERE rotation_id = ? AND date = ?").run(completed ? 1 : 0, rotationId, date);
}

export function bulkMarkDaysCompleted(rotationId: string, dates: string[]): void {
  const stmt = getDb().prepare("UPDATE day_plans SET completed = 1 WHERE rotation_id = ? AND date = ?");
  const tx = getDb().transaction(() => {
    for (const date of dates) stmt.run(rotationId, date);
  });
  tx();
}

export function bulkCreateDayPlans(plans: Omit<DayPlan, "id">[]): void {
  const insert = getDb().prepare(`
    INSERT OR REPLACE INTO day_plans (id, rotation_id, date, ome_lessons, uworld_topics, anki_tags, focus_mode, focus_explanation, uworld_block_size, anki_new_card_cap, coaching_note, adapted, completed)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const tx = getDb().transaction((items: Omit<DayPlan, "id">[]) => {
    for (const p of items) {
      insert.run(uuidv4(), p.rotationId, p.date, JSON.stringify(p.omeLessons), JSON.stringify(p.uworldTopics), JSON.stringify(p.ankiTags), p.focusMode, p.focusExplanation, p.uworldBlockSize, p.ankiNewCardCap, p.coachingNote, p.adapted ? 1 : 0, p.completed ? 1 : 0);
    }
  });
  tx(plans);
}

function rowToDayPlan(row: Record<string, unknown>): DayPlan {
  return {
    id: row.id as string,
    rotationId: row.rotation_id as string,
    date: row.date as string,
    omeLessons: parseJson(row.ome_lessons as string, []),
    uworldTopics: parseJson(row.uworld_topics as string, []),
    ankiTags: parseJson(row.anki_tags as string, []),
    focusMode: row.focus_mode as FocusMode,
    focusExplanation: row.focus_explanation as string,
    uworldBlockSize: row.uworld_block_size as number,
    ankiNewCardCap: row.anki_new_card_cap as number,
    coachingNote: row.coaching_note as string | null,
    adapted: Boolean(row.adapted),
    completed: Boolean(row.completed),
  };
}

// --- Check-ins ---

export function listCheckIns(rotationId: string): DailyCheckIn[] {
  const rows = getDb().prepare("SELECT * FROM daily_checkins WHERE rotation_id = ? ORDER BY date DESC").all(rotationId) as Record<string, unknown>[];
  return rows.map(rowToCheckIn);
}

export function getCheckIn(rotationId: string, date: string): DailyCheckIn | null {
  const row = getDb().prepare("SELECT * FROM daily_checkins WHERE rotation_id = ? AND date = ?").get(rotationId, date) as Record<string, unknown> | undefined;
  return row ? rowToCheckIn(row) : null;
}

export function upsertCheckIn(data: Omit<DailyCheckIn, "id" | "createdAt"> & { id?: string }): DailyCheckIn {
  const id = data.id ?? uuidv4();
  const now = new Date().toISOString();
  getDb().prepare(`
    INSERT INTO daily_checkins (id, rotation_id, date, uworld_total, uworld_incorrect, anki_incorrects, ome_videos_completed, uworld_system, anki_cards_reviewed, anki_new_cards, study_minutes, focus_rating, nbme_form, nbme_score, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(rotation_id, date) DO UPDATE SET
      uworld_total = excluded.uworld_total,
      uworld_incorrect = excluded.uworld_incorrect,
      anki_incorrects = excluded.anki_incorrects,
      ome_videos_completed = excluded.ome_videos_completed,
      uworld_system = excluded.uworld_system,
      anki_cards_reviewed = excluded.anki_cards_reviewed,
      anki_new_cards = excluded.anki_new_cards,
      study_minutes = excluded.study_minutes,
      focus_rating = excluded.focus_rating,
      nbme_form = excluded.nbme_form,
      nbme_score = excluded.nbme_score
  `).run(id, data.rotationId, data.date, data.uworldTotal, data.uworldIncorrect, data.ankiIncorrects, data.omeVideosCompleted, data.uworldSystem, data.ankiCardsReviewed, data.ankiNewCards, data.studyMinutes, data.focusRating, data.nbmeForm, data.nbmeScore, now);
  return getCheckIn(data.rotationId, data.date)!;
}

function rowToCheckIn(row: Record<string, unknown>): DailyCheckIn {
  return {
    id: row.id as string,
    rotationId: row.rotation_id as string,
    date: row.date as string,
    uworldTotal: row.uworld_total as number,
    uworldIncorrect: row.uworld_incorrect as number,
    ankiIncorrects: row.anki_incorrects as number,
    omeVideosCompleted: row.ome_videos_completed as number,
    uworldSystem: row.uworld_system as string | null,
    ankiCardsReviewed: row.anki_cards_reviewed as number | null,
    ankiNewCards: row.anki_new_cards as number | null,
    studyMinutes: row.study_minutes as number | null,
    focusRating: row.focus_rating as number | null,
    nbmeForm: row.nbme_form as string | null,
    nbmeScore: row.nbme_score as number | null,
    createdAt: row.created_at as string,
  };
}

// --- Mistakes ---

export function listMistakes(rotationId: string): MistakeEntry[] {
  const rows = getDb().prepare("SELECT * FROM mistake_entries WHERE rotation_id = ? ORDER BY created_at DESC").all(rotationId) as Record<string, unknown>[];
  return rows.map(rowToMistake);
}

export function createMistake(data: Omit<MistakeEntry, "id" | "createdAt">): MistakeEntry {
  const id = uuidv4();
  const now = new Date().toISOString();
  getDb().prepare(`
    INSERT INTO mistake_entries (id, rotation_id, date, qid, system_tag, error_reasons, learning_note, anki_tags, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, data.rotationId, data.date, data.qid, data.systemTag, JSON.stringify(data.errorReasons), data.learningNote, JSON.stringify(data.ankiTags), now);
  return listMistakes(data.rotationId).find((m) => m.id === id)!;
}

export function deleteMistake(id: string) {
  getDb().prepare("DELETE FROM mistake_entries WHERE id = ?").run(id);
}

function rowToMistake(row: Record<string, unknown>): MistakeEntry {
  return {
    id: row.id as string,
    rotationId: row.rotation_id as string,
    date: row.date as string,
    qid: row.qid as string,
    systemTag: row.system_tag as string,
    errorReasons: parseJson(row.error_reasons as string, []),
    learningNote: row.learning_note as string | null,
    ankiTags: parseJson(row.anki_tags as string, []),
    createdAt: row.created_at as string,
  };
}

// --- Study Aids ---

export function listStudyAids(rotationId?: string): StudyAid[] {
  const rows = rotationId
    ? (getDb().prepare("SELECT * FROM study_aids WHERE rotation_id = ? OR rotation_id IS NULL ORDER BY created_at DESC").all(rotationId) as Record<string, unknown>[])
    : (getDb().prepare("SELECT * FROM study_aids ORDER BY created_at DESC").all() as Record<string, unknown>[]);
  return rows.map(rowToStudyAid);
}

export function createStudyAid(data: Omit<StudyAid, "id" | "createdAt">): StudyAid {
  const id = uuidv4();
  const now = new Date().toISOString();
  getDb().prepare(`
    INSERT INTO study_aids (id, rotation_id, topic, system_tag, type, content, slides, favorite, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, data.rotationId, data.topic, data.systemTag, data.type, data.content, data.slides, data.favorite ? 1 : 0, now);
  return listStudyAids().find((s) => s.id === id)!;
}

export function toggleStudyAidFavorite(id: string, favorite: boolean) {
  getDb().prepare("UPDATE study_aids SET favorite = ? WHERE id = ?").run(favorite ? 1 : 0, id);
}

function rowToStudyAid(row: Record<string, unknown>): StudyAid {
  return {
    id: row.id as string,
    rotationId: row.rotation_id as string | null,
    topic: row.topic as string,
    systemTag: row.system_tag as string,
    type: row.type as StudyAid["type"],
    content: row.content as string,
    slides: row.slides as string | null,
    favorite: Boolean(row.favorite),
    createdAt: row.created_at as string,
  };
}

// --- Rubrics ---

export function listRubrics(rotationId?: string): Rubric[] {
  const rows = rotationId
    ? (getDb().prepare("SELECT * FROM rubrics WHERE rotation_id = ? OR rotation_id IS NULL ORDER BY created_at DESC").all(rotationId) as Record<string, unknown>[])
    : (getDb().prepare("SELECT * FROM rubrics ORDER BY created_at DESC").all() as Record<string, unknown>[]);
  return rows.map(rowToRubric);
}

export function createRubric(data: Omit<Rubric, "id" | "createdAt">): Rubric {
  const id = uuidv4();
  const now = new Date().toISOString();
  getDb().prepare(`
    INSERT INTO rubrics (id, rotation_id, name, type, file_path, extracted_text, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, data.rotationId, data.name, data.type, data.filePath, data.extractedText, now);
  return listRubrics().find((r) => r.id === id)!;
}

export function getRubric(id: string): Rubric | null {
  const row = getDb().prepare("SELECT * FROM rubrics WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  return row ? rowToRubric(row) : null;
}

function rowToRubric(row: Record<string, unknown>): Rubric {
  return {
    id: row.id as string,
    rotationId: row.rotation_id as string | null,
    name: row.name as string,
    type: row.type as Rubric["type"],
    filePath: row.file_path as string,
    extractedText: row.extracted_text as string,
    createdAt: row.created_at as string,
  };
}

// --- OSCE ---

export function listOsceSessions(rotationId?: string): OsceSession[] {
  const rows = rotationId
    ? (getDb().prepare("SELECT * FROM osce_sessions WHERE rotation_id = ? ORDER BY created_at DESC").all(rotationId) as Record<string, unknown>[])
    : (getDb().prepare("SELECT * FROM osce_sessions ORDER BY created_at DESC").all() as Record<string, unknown>[]);
  return rows.map(rowToOsce);
}

export function getOsceSession(id: string): OsceSession | null {
  const row = getDb().prepare("SELECT * FROM osce_sessions WHERE id = ?").get(id) as Record<string, unknown> | undefined;
  return row ? rowToOsce(row) : null;
}

export function createOsceSession(data: Omit<OsceSession, "id" | "createdAt" | "completedAt" | "transcript" | "scratchNotes" | "feedback" | "hpNote" | "hpGrade" | "status" | "tensionLevel"> & { voiceEnabled?: boolean; personality?: OscePersonalityId | null; tensionLevel?: number }): OsceSession {
  const id = uuidv4();
  const now = new Date().toISOString();
  getDb().prepare(`
    INSERT INTO osce_sessions (id, rotation_id, scenario_title, condition, case_data, personality, tension_level, transcript, scratch_notes, feedback, hp_note, hp_grade, status, voice_enabled, created_at, completed_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, '[]', '', NULL, NULL, NULL, 'active', ?, ?, NULL)
  `).run(id, data.rotationId, data.scenarioTitle, data.condition, data.caseData, data.personality ?? null, data.tensionLevel ?? 3, data.voiceEnabled ? 1 : 0, now);
  return getOsceSession(id)!;
}

export function updateOsceSession(id: string, updates: Partial<Pick<OsceSession, "transcript" | "scratchNotes" | "feedback" | "hpNote" | "hpGrade" | "status" | "tensionLevel">>) {
  const session = getOsceSession(id);
  if (!session) return;
  const completedAt = updates.status === "completed" ? new Date().toISOString() : session.completedAt;
  getDb().prepare(`
    UPDATE osce_sessions SET
      transcript = ?, scratch_notes = ?, feedback = ?, hp_note = ?, hp_grade = ?, status = ?, completed_at = ?, tension_level = ?
    WHERE id = ?
  `).run(
    updates.transcript ?? session.transcript,
    updates.scratchNotes ?? session.scratchNotes,
    updates.feedback ?? session.feedback,
    updates.hpNote ?? session.hpNote,
    updates.hpGrade ?? session.hpGrade,
    updates.status ?? session.status,
    completedAt,
    updates.tensionLevel ?? session.tensionLevel,
    id
  );
}

function rowToOsce(row: Record<string, unknown>): OsceSession {
  return {
    id: row.id as string,
    rotationId: row.rotation_id as string | null,
    scenarioTitle: row.scenario_title as string,
    condition: row.condition as string,
    caseData: row.case_data as string,
    personality: (row.personality as OscePersonalityId | null) ?? null,
    tensionLevel: (row.tension_level as number) ?? 3,
    transcript: row.transcript as string,
    scratchNotes: row.scratch_notes as string,
    feedback: row.feedback as string | null,
    hpNote: row.hp_note as string | null,
    hpGrade: row.hp_grade as string | null,
    status: row.status as OsceSession["status"],
    voiceEnabled: Boolean(row.voice_enabled),
    createdAt: row.created_at as string,
    completedAt: row.completed_at as string | null,
  };
}

// --- Concept Assessments ---

export function listConceptAssessments(rotationId: string, sinceDate?: string): ConceptAssessment[] {
  const rows = sinceDate
    ? (getDb().prepare("SELECT * FROM concept_assessments WHERE rotation_id = ? AND date >= ? ORDER BY date DESC").all(rotationId, sinceDate) as Record<string, unknown>[])
    : (getDb().prepare("SELECT * FROM concept_assessments WHERE rotation_id = ? ORDER BY date DESC").all(rotationId) as Record<string, unknown>[]);
  return rows.map(rowToConceptAssessment);
}

export function upsertConceptAssessments(
  rotationId: string,
  date: string,
  assessments: Array<{ topicSlug: string; conceptId: string; conceptTitle: string; rating: number }>
): ConceptAssessment[] {
  const insert = getDb().prepare(`
    INSERT INTO concept_assessments (id, rotation_id, date, topic_slug, concept_id, concept_title, rating, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(rotation_id, date, topic_slug, concept_id) DO UPDATE SET
      rating = excluded.rating,
      concept_title = excluded.concept_title,
      created_at = excluded.created_at
  `);
  const now = new Date().toISOString();
  const tx = getDb().transaction((items: typeof assessments) => {
    for (const a of items) {
      insert.run(uuidv4(), rotationId, date, a.topicSlug, a.conceptId, a.conceptTitle, a.rating, now);
    }
  });
  tx(assessments);
  return listConceptAssessments(rotationId, date).filter((a) => a.date === date);
}

function rowToConceptAssessment(row: Record<string, unknown>): ConceptAssessment {
  return {
    id: row.id as string,
    rotationId: row.rotation_id as string,
    date: row.date as string,
    topicSlug: row.topic_slug as string,
    conceptId: row.concept_id as string,
    conceptTitle: row.concept_title as string,
    rating: row.rating as number,
    createdAt: row.created_at as string,
  };
}

export type { ErrorReason };
