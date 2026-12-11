import { getDb } from "../../../lib/db";

// Read ?course= and ?view= from the address.
function readAddress(request) {
  const params = new URL(request.url).searchParams;
  const course = params.get("course") === "empty" ? "empty" : "semester";
  const isProfessor = params.get("view") === "professor" ? 1 : 0;
  return { params, course, isProfessor };
}

function fail(error, status = 400) {
  return Response.json({ error }, { status });
}

async function query(sql, args) {
  const db = await getDb();
  return db.execute({ sql, args });
}

// Students (isProfessor = 0) only get published modules.
async function loadCourse(course, isProfessor) {
  const modules = await query(
    `SELECT *, datetime(published_at) >= datetime('now', '-7 days') AS recent
     FROM modules WHERE course = ? AND (? = 1 OR published_at IS NOT NULL)
     ORDER BY week DESC, id DESC`, [course, isProfessor]);
  const files = await query(
    `SELECT f.id, f.module_id, f.title, f.filename
     FROM materials f JOIN modules m ON m.id = f.module_id
     WHERE m.course = ? AND (? = 1 OR m.published_at IS NOT NULL)
     ORDER BY f.id`, [course, isProfessor]);
  const posts = await query(
    `SELECT a.*, f.title AS file_title FROM announcements a
     LEFT JOIN materials f ON f.id = a.file_id
     WHERE a.course = ? ORDER BY a.id DESC`, [course]);

  return {
    modules: modules.rows.map((m) => ({ ...m, files: files.rows.filter((f) => f.module_id === m.id) })),
    posts: posts.rows,
  };
}

async function downloadFile(id, course, isProfessor) {
  const result = await query(
    `SELECT f.filename, f.bytes FROM materials f JOIN modules m ON m.id = f.module_id
     WHERE f.id = ? AND m.course = ? AND (? = 1 OR m.published_at IS NOT NULL)`,
    [id, course, isProfessor]);
  const file = result.rows[0];
  if (!file) return fail("File unavailable.", 404);

  const safeName = file.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  return new Response(file.bytes, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${safeName}"`,
    },
  });
}

export async function GET(request) {
  const { params, course, isProfessor } = readAddress(request);
  if (params.has("file")) return downloadFile(Number(params.get("file")), course, isProfessor);
  return Response.json(await loadCourse(course, isProfessor));
}

async function createModule(form, course) {
  const title = String(form.get("title") ?? "").trim();
  const week = Number(form.get("week"));
  if (!title || !Number.isInteger(week) || week < 1 || week > 52) return "Enter a title and a week from 1 to 52.";
  await query("INSERT INTO modules (course, week, title) VALUES (?, ?, ?)", [course, week, title]);
}

async function uploadFile(form, course) {
  const file = form.get("file");
  if (!file?.name || file.size === 0) return "Choose a file that is not empty.";
  if (!/\.(pdf|pptx|mp4|txt)$/i.test(file.name)) return "Only PDF, PPTX, MP4 or TXT files.";
  if (file.size > 4 * 1024 * 1024) return "File is larger than 4 MB.";

  const result = await query(
    `INSERT INTO materials (module_id, title, filename, bytes)
     SELECT id, ?, ?, ? FROM modules WHERE id = ? AND course = ? AND published_at IS NULL`,
    [file.name, file.name, Buffer.from(await file.arrayBuffer()), Number(form.get("moduleId")), course]);
  if (!result.rowsAffected) return "Files can only be added to a draft.";
}

async function publishModule(form, course) {
  const result = await query(
    `UPDATE modules SET published_at = ?
     WHERE id = ? AND course = ? AND published_at IS NULL
       AND EXISTS (SELECT 1 FROM materials WHERE module_id = modules.id)`,
    [new Date().toISOString(), Number(form.get("moduleId")), course]);
  if (!result.rowsAffected) return "Add a file before publishing.";
}

async function postAnnouncement(form, course) {
  const title = String(form.get("title") ?? "").trim();
  const body = String(form.get("body") ?? "").trim();
  const fileId = Number(form.get("fileId")) || null;
  if (!title || !body) return "Enter a title and a message.";
  // An attachment must be a published file from this course.
  if (fileId) {
    const found = await query(
      `SELECT f.id FROM materials f JOIN modules m ON m.id = f.module_id
       WHERE f.id = ? AND m.course = ? AND m.published_at IS NOT NULL`, [fileId, course]);
    if (!found.rows.length) return "Attach a published file.";
  }
  await query(
    "INSERT INTO announcements (course, title, body, posted_at, file_id) VALUES (?, ?, ?, ?, ?)",
    [course, title, body, new Date().toISOString(), fileId]);
}

const actions = { create: createModule, upload: uploadFile, publish: publishModule, announce: postAnnouncement };

export async function POST(request) {
  const { course, isProfessor } = readAddress(request);
  if (!isProfessor) return fail("Only the professor view can make changes.", 403);

  const form = await request.formData();
  const action = actions[form.get("action")];
  if (!action) return fail("Unknown action.");

  const problem = await action(form, course);
  if (problem) return fail(problem);
  return Response.json(await loadCourse(course, isProfessor));
}
