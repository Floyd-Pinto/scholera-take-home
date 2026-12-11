import { mkdirSync } from "node:fs";
import { createClient } from "@libsql/client";

const topics = [
  "Course orientation",
  "Data formats",
  "SQL foundations",
  "Data modeling",
  "Batch ingestion",
  "Data quality",
  "Storage formats",
  "Data warehouses",
  "Orchestration",
  "Streaming basics",
  "Event time",
  "Testing pipelines",
  "Monitoring",
  "Incident response",
  "Pipeline recovery",
];

const resources = [
  "Reading",
  "Lecture notes",
  "Worked example",
  "Lab guide",
  "Worksheet",
  "Review questions",
  "Checklist",
  "Glossary",
];

let ready;

export function getDb() {
  ready ??= openDb();
  return ready;
}

async function openDb() {
  const url = process.env.TURSO_DATABASE_URL ?? "file:data/scholera.sqlite";
  if (url.startsWith("file:")) mkdirSync("data", { recursive: true });

  const db = createClient({
    url,
    authToken: process.env.TURSO_AUTH_TOKEN,
  });

  await db.executeMultiple(`
    CREATE TABLE IF NOT EXISTS modules (
      id INTEGER PRIMARY KEY,
      course TEXT NOT NULL,
      week INTEGER NOT NULL,
      title TEXT NOT NULL,
      published_at TEXT
    );

    CREATE TABLE IF NOT EXISTS materials (
      id INTEGER PRIMARY KEY,
      module_id INTEGER NOT NULL REFERENCES modules(id),
      title TEXT NOT NULL,
      filename TEXT NOT NULL,
      bytes BLOB NOT NULL
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY,
      course TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      posted_at TEXT NOT NULL,
      file_id INTEGER REFERENCES materials(id),
      opens INTEGER NOT NULL DEFAULT 0
    );
  `);

  const columns = await db.execute("PRAGMA table_info(announcements)");

  if (!columns.rows.some((column) => column.name === "opens")) {
    try {
      await db.execute(
        "ALTER TABLE announcements ADD COLUMN opens INTEGER NOT NULL DEFAULT 0",
      );
    } catch (error) {
      // Another server instance may have added the column after the check.
      if (!/duplicate column name: opens\b/i.test(error.message)) throw error;
    }
  }

  const found = await db.execute(
    "SELECT id FROM modules WHERE course = 'semester' LIMIT 1",
  );

  if (found.rows.length === 0) await seedSemester(db);

  return db;
}

async function seedSemester(db) {
  const statements = [];
  const now = Date.now();
  let fileId = 0;
  let readingId;

  topics.forEach((topic, week) => {
    const moduleId = week + 1;
    const date = new Date(now - (14 - week) * 7 * 86400000).toISOString();

    statements.push({
      sql: "INSERT INTO modules (id, course, week, title, published_at) VALUES (?, 'semester', ?, ?, ?)",
      args: [moduleId, week, topic, date],
    });

    resources.forEach((resource, index) => {
      fileId += 1;

      const isReading = week === 14 && index === 0;
      if (isReading) readingId = fileId;

      const title = isReading ? "Recovery strategies reading" : `${topic} · ${resource}`;
      const text = isReading
        ? "Retry a failed pipeline step only if rerunning it is safe. Use a checkpoint to restart at the last successful step. Test a backfill against a small date range first."
        : `Sample ${resource.toLowerCase()} for ${topic}. Before class, write down one example and explain where you would use it.`;

      statements.push({
        sql: "INSERT INTO materials (id, module_id, title, filename, bytes) VALUES (?, ?, ?, ?, ?)",
        args: [
          fileId,
          moduleId,
          title,
          `week-${week}-${index + 1}.txt`,
          Buffer.from(`${title}\n\n${text}\n`),
        ],
      });
    });
  });

  statements.push({
    sql: "INSERT INTO announcements (course, title, body, posted_at, file_id) VALUES ('semester', ?, ?, ?, ?)",
    args: [
      "Week 14 reading is ready",
      "Please read the recovery strategies handout before our next lab.",
      new Date(now).toISOString(),
      readingId,
    ],
  });

  await db.batch(statements, "write");
}