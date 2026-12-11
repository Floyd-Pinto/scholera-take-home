"use client";
import Link from "next/link";
import { useState } from "react";
import { useCourse } from "./useCourse";

const weekName = (week) => (week === 0 ? "Start here" : `Week ${week}`);

function Files({ files, api }) {
  return (
    <ul className="files">
      {files.map((file) => (
        <li key={file.id}>
          <a href={`${api}&file=${file.id}`} download>{file.title}</a>
          {file.week !== undefined && <small>{weekName(file.week)}</small>}
        </li>
      ))}
    </ul>
  );
}

function Draft({ module, send }) {
  const [upload, setUpload] = useState(null); // { file, state, message }
  const [message, setMessage] = useState("");

  async function uploadFile(file) {
    setUpload({ file, state: "uploading" });
    const fields = new FormData();
    fields.set("file", file);
    fields.set("moduleId", module.id);
    try {
      // Checked here too, because Vercel rejects large requests before our code runs.
      if (file.size > 4 * 1024 * 1024) throw new Error("File is larger than 4 MB.");
      await send("upload", fields);
      setUpload(null);
    } catch (error) {
      setUpload({ file, state: "failed", message: error.message });
    }
  }

  async function publish() {
    const fields = new FormData();
    fields.set("moduleId", module.id);
    await send("publish", fields).catch((error) => setMessage(error.message));
  }

  return (
    <div className="draft">
      <label>Add a file (PDF, PPTX, MP4 or TXT, up to 4 MB)
        <input type="file" disabled={upload?.state === "uploading"}
          onChange={(e) => { if (e.target.files[0]) uploadFile(e.target.files[0]); e.target.value = ""; }} />
      </label>
      {upload?.state === "uploading" && <p role="status">Uploading {upload.file.name}… <progress /></p>}
      {upload?.state === "failed" && (
        <p className="error" role="alert">
          {upload.file.name} was not uploaded. {upload.message}{" "}
          <button className="plain" onClick={() => uploadFile(upload.file)}>Retry</button>
          <button className="plain" onClick={() => setUpload(null)}>Remove</button>
        </p>
      )}
      <button onClick={publish} disabled={!module.files.length || upload?.state === "uploading"}>Publish module</button>
      {message && <p className="error" role="alert">{message}</p>}
    </div>
  );
}

export default function Modules({ query, isProfessor }) {
  const api = `/api/course${query}`;
  const { data, error, send } = useCourse(api);
  const [search, setSearch] = useState("");
  const [newOnly, setNewOnly] = useState(false);
  const [message, setMessage] = useState("");

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading modules…</p>;

  const shown = data.modules.filter((m) => !newOnly || m.recent);
  const words = search.trim().toLowerCase();
  const matches = shown.flatMap((m) =>
    m.files.filter((f) => f.title.toLowerCase().includes(words)).map((f) => ({ ...f, week: m.week })));

  async function create(event) {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      await send("create", new FormData(form));
      form.reset();
      setMessage("Draft created. It is hidden from students until you publish.");
    } catch (e) {
      setMessage(e.message);
    }
  }

  return (
    <>
      <h1>Modules</h1>
      {isProfessor && (
        <form className="box" onSubmit={create}>
          <label>New module title<input name="title" required maxLength={100} /></label>
          <label>Week<input name="week" type="number" min="1" max="52" required
            key={data.modules.length} defaultValue={(data.modules[0]?.week ?? 0) + 1} /></label>
          <button>Create draft</button>
          {message && <p role="status">{message}</p>}
        </form>
      )}
      {data.modules.length === 0 ? (
        <p className="box">No modules yet. {isProfessor ? "Create the first one above." : "Your professor has not published any."}</p>
      ) : (
        <>
          <input type="search" aria-label="Search files" placeholder="Search files by name"
            value={search} onChange={(e) => setSearch(e.target.value)} />
          <label className="check">
            <input type="checkbox" checked={newOnly} onChange={(e) => setNewOnly(e.target.checked)} /> New this week
          </label>
          {words ? (
            <div className="box">
              <p>{matches.length ? `${matches.length} found` : "No file has that name."}</p>
              <Files files={matches} api={api} />
            </div>
          ) : (
            shown.map((m, index) => (
              <details className="box" key={m.id} open={index === 0 || !m.published_at}>
                <summary>
                  <small>{weekName(m.week)}</small> {m.title} <small>{m.files.length} {m.files.length === 1 ? "file" : "files"}</small>
                  {!m.published_at && <span className="tag">Draft</span>}
                  {!!m.recent && <span className="tag">New</span>}
                </summary>
                <Files files={m.files} api={api} />
                {isProfessor && !m.published_at && <Draft module={m} send={send} />}
                {isProfessor && m.published_at && (
                  <Link href={`/announcements${query}&module=${m.id}`}>Announce this module</Link>
                )}
              </details>
            ))
          )}
        </>
      )}
    </>
  );
}
