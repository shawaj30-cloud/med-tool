import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "med-study.db");

let db: Database.Database | null = null;

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function getDb(): Database.Database {
  if (!db) {
    ensureDataDir();
    db = new Database(DB_PATH);
    db.pragma("journal_mode = WAL");
    db.pragma("foreign_keys = ON");
    initSchema(db);
  }
  return db;
}

function initSchema(database: Database.Database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS rotations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      specialty TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      shelf_date TEXT,
      quiz_sheet_url TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      anki_tags TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS day_plans (
      id TEXT PRIMARY KEY,
      rotation_id TEXT NOT NULL REFERENCES rotations(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      ome_lessons TEXT NOT NULL DEFAULT '[]',
      uworld_topics TEXT NOT NULL DEFAULT '[]',
      anki_tags TEXT NOT NULL DEFAULT '[]',
      focus_mode TEXT NOT NULL DEFAULT 'new_content',
      focus_explanation TEXT NOT NULL DEFAULT '',
      uworld_block_size INTEGER NOT NULL DEFAULT 40,
      anki_new_card_cap INTEGER NOT NULL DEFAULT 30,
      coaching_note TEXT,
      adapted INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      UNIQUE(rotation_id, date)
    );

    CREATE TABLE IF NOT EXISTS daily_checkins (
      id TEXT PRIMARY KEY,
      rotation_id TEXT NOT NULL REFERENCES rotations(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      uworld_total INTEGER NOT NULL,
      uworld_incorrect INTEGER NOT NULL,
      anki_incorrects INTEGER NOT NULL,
      ome_videos_completed INTEGER NOT NULL,
      uworld_system TEXT,
      anki_cards_reviewed INTEGER,
      anki_new_cards INTEGER,
      study_minutes INTEGER,
      focus_rating INTEGER,
      nbme_form TEXT,
      nbme_score REAL,
      created_at TEXT NOT NULL,
      UNIQUE(rotation_id, date)
    );

    CREATE TABLE IF NOT EXISTS mistake_entries (
      id TEXT PRIMARY KEY,
      rotation_id TEXT NOT NULL REFERENCES rotations(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      qid TEXT NOT NULL,
      system_tag TEXT NOT NULL,
      error_reasons TEXT NOT NULL DEFAULT '[]',
      learning_note TEXT,
      anki_tags TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_aids (
      id TEXT PRIMARY KEY,
      rotation_id TEXT REFERENCES rotations(id) ON DELETE SET NULL,
      topic TEXT NOT NULL,
      system_tag TEXT NOT NULL,
      type TEXT NOT NULL,
      content TEXT NOT NULL,
      slides TEXT,
      favorite INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rubrics (
      id TEXT PRIMARY KEY,
      rotation_id TEXT REFERENCES rotations(id) ON DELETE SET NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      file_path TEXT NOT NULL,
      extracted_text TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS osce_sessions (
      id TEXT PRIMARY KEY,
      rotation_id TEXT REFERENCES rotations(id) ON DELETE SET NULL,
      scenario_title TEXT NOT NULL,
      condition TEXT NOT NULL,
      case_data TEXT NOT NULL,
      personality TEXT,
      tension_level INTEGER NOT NULL DEFAULT 3,
      transcript TEXT NOT NULL DEFAULT '[]',
      scratch_notes TEXT NOT NULL DEFAULT '',
      feedback TEXT,
      hp_note TEXT,
      hp_grade TEXT,
      status TEXT NOT NULL DEFAULT 'active',
      voice_enabled INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      completed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS concept_assessments (
      id TEXT PRIMARY KEY,
      rotation_id TEXT NOT NULL REFERENCES rotations(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      topic_slug TEXT NOT NULL,
      concept_id TEXT NOT NULL,
      concept_title TEXT NOT NULL,
      rating INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(rotation_id, date, topic_slug, concept_id)
    );

    CREATE INDEX IF NOT EXISTS idx_concept_assessments_rotation ON concept_assessments(rotation_id);

    CREATE INDEX IF NOT EXISTS idx_day_plans_rotation ON day_plans(rotation_id);
    CREATE INDEX IF NOT EXISTS idx_checkins_rotation ON daily_checkins(rotation_id);
    CREATE INDEX IF NOT EXISTS idx_mistakes_rotation ON mistake_entries(rotation_id);
    CREATE INDEX IF NOT EXISTS idx_mistakes_date ON mistake_entries(date);

    CREATE TABLE IF NOT EXISTS rotation_milestones (
      id TEXT PRIMARY KEY,
      rotation_id TEXT NOT NULL REFERENCES rotations(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      label TEXT NOT NULL,
      date TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_milestones_rotation ON rotation_milestones(rotation_id);
    CREATE INDEX IF NOT EXISTS idx_milestones_date ON rotation_milestones(date);
  `);

  // Migrations for existing databases
  const rotationCols = database.pragma("table_info(rotations)") as Array<{ name: string }>;
  if (!rotationCols.some((c) => c.name === "quiz_sheet_url")) {
    database.exec("ALTER TABLE rotations ADD COLUMN quiz_sheet_url TEXT");
  }

  const osceCols = database.pragma("table_info(osce_sessions)") as Array<{ name: string }>;
  if (!osceCols.some((c) => c.name === "personality")) {
    database.exec("ALTER TABLE osce_sessions ADD COLUMN personality TEXT");
  }
  if (!osceCols.some((c) => c.name === "tension_level")) {
    database.exec("ALTER TABLE osce_sessions ADD COLUMN tension_level INTEGER NOT NULL DEFAULT 3");
  }

  const columns = database.pragma("table_info(day_plans)") as Array<{ name: string }>;
  if (!columns.some((c) => c.name === "completed")) {
    database.exec("ALTER TABLE day_plans ADD COLUMN completed INTEGER NOT NULL DEFAULT 0");
  }
}

export function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
