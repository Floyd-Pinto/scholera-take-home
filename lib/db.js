import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const topics = [
  "Course orientation", "Data formats", "SQL foundations", "Data modeling",
  "Batch ingestion", "Data quality", "Storage formats", "Data warehouses",
  "Orchestration", "Streaming basics", "Event time", "Testing pipelines",
  "Monitoring", "Incident response", "Pipeline recovery",
];

const resources = [
  "Reading", "Lecture notes", "Worked example", "Lab guide",
  "Worksheet", "Review questions", "Checklist", "Glossary",
];

let database;

export function getDb() {
  if (database) return database;

  mkdirSync("data", { recursive: true });
  const db = new DatabaseSync("data/scholera.sqlite", { timeout: 5000 });
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS modules (
      id INTEGER PRIMARY KEY, course TEXT NOT NULL, week INTEGER NOT NULL,
      title TEXT NOT NULL, published_at TEXT
    );
    CREATE TABLE IF NOT EXISTS materials (
      id INTEGER PRIMARY KEY, module_id INTEGER NOT NULL REFERENCES modules(id),
      title TEXT NOT NULL, filename TEXT NOT NULL, bytes BLOB NOT NULL
    );
    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY, course TEXT NOT NULL, title TEXT NOT NULL,
      body TEXT NOT NULL, posted_at TEXT NOT NULL,
      file_id INTEGER REFERENCES materials(id)
    );
  `);

  db.exec("BEGIN IMMEDIATE");
  try {
    if (!db.prepare("SELECT id FROM modules WHERE course = 'semester' LIMIT 1").get()) {
      seedSemester(db);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    db.close();
    throw error;
  }

  database = db;
  return database;
}

function seedSemester(db) {
  const addModule = db.prepare(`
    INSERT INTO modules (course, week, title, published_at) VALUES ('semester', ?, ?, ?)
  `);
  const addFile = db.prepare(`
    INSERT INTO materials (module_id, title, filename, bytes) VALUES (?, ?, ?, ?)
  `);

  let readingId;
  const now = Date.now();
  topics.forEach((topic, week) => {
    const date = new Date(now - (14 - week) * 7 * 86400000).toISOString();
    const moduleId = addModule.run(week, topic, date).lastInsertRowid;
    resources.forEach((resource, index) => {
      const title = week === 14 && index === 0
        ? "Recovery strategies reading"
        : `${topic} · ${resource}`;
      const text = week === 14 && index === 0
        ? "Retry a failed pipeline step only if rerunning it is safe. Use a checkpoint to restart at the last successful step. Test a backfill against a small date range first."
        : `Sample ${resource.toLowerCase()} for ${topic}. Before class, write down one example and explain where you would use it.`;
      const file = addFile.run(moduleId, title, `week-${week}-${index + 1}.txt`,
        Buffer.from(`${title}\n\n${text}\n`));
      if (week === 14 && index === 0) readingId = file.lastInsertRowid;
    });
  });

  db.prepare(`
    INSERT INTO announcements (course, title, body, posted_at, file_id)
    VALUES ('semester', ?, ?, ?, ?)
  `).run("Week 14 reading is ready",
    "Please read the recovery strategies handout before our next lab.",
    new Date(now).toISOString(), readingId);
}