"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCourse } from "./useCourse";
import { day, fileSize, kind } from "./format";

const filters = {
  All: () => true,
  New: (file) => file.recent,
  Readings: (file) => /reading|notes|glossary/i.test(file.title),
  Slides: (file) => kind(file.filename) === "PPTX",
  Videos: (file) => kind(file.filename) === "MP4",
};

function highlight(text, words) {
  const at = words ? text.toLowerCase().indexOf(words) : -1;
  if (at < 0) return text;

  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + words.length)}</mark>
      {text.slice(at + words.length)}
    </>
  );
}

function Files({ files, api, words }) {
  return (
    <ul className="files">
      {files.map((file) => (
        <li key={file.id}>
          <a href={`${api}&file=${file.id}`} target="_blank">
            <span className="type">{kind(file.filename)}</span>
            <span className="name">
              {highlight(words ? file.title : file.title.split(" · ").pop(), words)}
              {words && (
                <small>
                  Week {file.week}, {file.module}
                </small>
              )}
            </span>
            <small>
              {fileSize(file.size)}
              {file.added && `, ${day(file.added)}`}
            </small>
          </a>
        </li>
      ))}
    </ul>
  );
}

// XMLHttpRequest reports upload progress.
function sendFile(api, moduleId, file, onProgress) {
  return new Promise((resolve, reject) => {
    if (file.size > 4 * 1024 * 1024) {
      return reject(new Error("File is larger than 4 MB."));
    }

    const form = new FormData();
    form.set("action", "upload");
    form.set("moduleId", moduleId);
    form.set("file", file);

    const request = new XMLHttpRequest();

    request.upload.onprogress = (event) => {
      onProgress(Math.round((event.loaded / event.total) * 100));
    };

    request.onload = () => {
      if (request.status === 200) return resolve();

      let message = "Upload failed.";

      try {
        message = JSON.parse(request.responseText).error;
      } catch {}

      reject(new Error(message));
    };

    request.onerror = () => reject(new Error("No connection."));
    request.open("POST", api);
    request.send(form);
  });
}

function Draft({ module, api, send, query }) {
  const router = useRouter();
  const [uploads, setUploads] = useState([]);
  const [at, setAt] = useState("");
  const [error, setError] = useState("");
  const busy = uploads.some((upload) => !upload.error);

  const change = (file, patch) =>
    setUploads((list) =>
      list.map((upload) => (upload.file === file ? { ...upload, ...patch } : upload)),
    );

  const drop = (file) =>
    setUploads((list) => list.filter((upload) => upload.file !== file));

  async function upload(file) {
    setUploads((list) => [
      ...list.filter((upload) => upload.file !== file),
      { file, percent: 0 },
    ]);

    try {
      await sendFile(api, module.id, file, (percent) => change(file, { percent }));
      await send("refresh");
      drop(file);
    } catch (error) {
      change(file, { error: error.message });
    }
  }

  async function publish(announce) {
    const fields = new FormData();
    fields.set("moduleId", module.id);

    if (at && !announce) fields.set("at", new Date(at).toISOString());

    try {
      await send("publish", fields);

      if (announce) router.push(`/announcements${query}&module=${module.id}`);
    } catch (error) {
      setError(error.message);
    }
  }

  return (
    <div className="draft">
      <label
        className="drop"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          [...event.dataTransfer.files].forEach(upload);
        }}
      >
        Drop files here or choose (PDF, PPTX, MP4, TXT, up to 4 MB)
        <input
          type="file"
          multiple
          onChange={(event) => {
            [...event.target.files].forEach(upload);
            event.target.value = "";
          }}
        />
      </label>

      {uploads.map(({ file, percent, error }) =>
        error ? (
          <p className="error" role="alert" key={file.name}>
            {file.name} was not uploaded. {error}
            <button className="plain" onClick={() => upload(file)}>
              Retry
            </button>
            <button className="plain" onClick={() => drop(file)}>
              Remove
            </button>
          </p>
        ) : (
          <p role="status" key={file.name}>
            {file.name} {percent}% <progress max="100" value={percent} />
          </p>
        ),
      )}

      <button disabled={!module.files.length || busy} onClick={() => publish(true)}>
        Publish and announce
      </button>

      <button
        className="plain"
        disabled={!module.files.length || busy}
        onClick={() => publish(false)}
      >
        {at ? "Schedule" : "Publish only"}
      </button>

      <label>
        Publish later (optional)
        <input type="datetime-local" value={at} onChange={(event) => setAt(event.target.value)} />
      </label>

      {error && <p className="error">{error}</p>}
    </div>
  );
}

export default function Modules({ query, isProfessor }) {
  const api = `/api/course${query}`;
  const { data, error, send } = useCourse(api);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");

  if (error) return <p className="error">{error}</p>;

  if (!data) {
    return (
      <div aria-label="Loading">
        {[1, 2, 3, 4].map((number) => (
          <div className="box skeleton" key={number} />
        ))}
      </div>
    );
  }

  const current = data.modules.find((module) => module.live);
  const drafts = data.modules.filter((module) => !module.live);
  const past = data.modules.filter((module) => module.live && module !== current);
  const words = search.trim().toLowerCase();

  const matches = data.modules
    .flatMap((module) =>
      module.files.map((file) => ({
        ...file,
        week: module.week,
        module: module.title,
        recent: module.recent,
        added: module.published_at,
      })),
    )
    .filter((file) => file.title.toLowerCase().includes(words) && filters[filter](file));

  async function create(event) {
    event.preventDefault();

    try {
      await send("create", new FormData(event.currentTarget));
      setAdding(false);
      setMessage("");
    } catch (error) {
      setMessage(error.message);
    }
  }

  const card = (module) => (
    <details
      className={module === current ? "box module current" : "box module"}
      id={`week-${module.week}`}
      key={module.id}
      open={module === current || !module.live}
    >
      <summary>
        <b className="week">Week {module.week}</b>
        <span className="title">{module.title}</span>
        {module === current && <span className="tag">Latest week</span>}
        {!!module.recent && <span className="tag">{module.files.length} new</span>}
        {!module.published_at && <span className="tag warn">Draft</span>}
        {!!module.published_at && !module.live && (
          <span className="tag warn">Scheduled {day(module.published_at)}</span>
        )}
        <span className="count">
          {module.files.length} {module.files.length === 1 ? "file" : "files"}
        </span>
      </summary>

      <Files
        files={module.files.map((file) => ({ ...file, added: module.published_at }))}
        api={api}
      />

      {isProfessor && !module.published_at && (
        <Draft module={module} api={api} send={send} query={query} />
      )}

      {isProfessor && !!module.live && (
        <Link href={`/announcements${query}&module=${module.id}`}>Announce this module</Link>
      )}
    </details>
  );

  function jump(id) {
    const target = document.getElementById(id);
    if (!target) return;

    target.closest(".past")?.setAttribute("open", "");
    target.open = true;
    target.scrollIntoView();
  }

  return (
    <>
      {isProfessor && !adding && <button onClick={() => setAdding(true)}>+ New module</button>}

      {adding && (
        <form className="box" onSubmit={create}>
          <label>
            Module title
            <input name="title" required maxLength={100} placeholder="Topic for next week" />
          </label>

          <label>
            Week
            <input
              name="week"
              type="number"
              min="1"
              max="52"
              required
              defaultValue={(data.modules[0]?.week ?? 0) + 1}
            />
          </label>

          <button>Create draft</button>
          <button type="button" className="plain" onClick={() => setAdding(false)}>
            Cancel
          </button>

          {message && <p className="error">{message}</p>}
        </form>
      )}

      {!data.modules.length ? (
        <p className="box">
          No modules yet. {isProfessor ? "Create Week 1." : "Published material will appear here."}
        </p>
      ) : (
        <>
          <div className="sticky">
            <input
              type="search"
              aria-label="Search files"
              placeholder="Search files"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />

            <div className="chips">
              {Object.keys(filters).map((name) => (
                <button key={name} aria-pressed={filter === name} onClick={() => setFilter(name)}>
                  {name}
                </button>
              ))}

              <select aria-label="Jump to week" value="" onChange={(event) => jump(event.target.value)}>
                <option value="">Jump to week</option>
                {data.modules.map((module) => (
                  <option key={module.id} value={`week-${module.week}`}>
                    Week {module.week}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {words || filter !== "All" ? (
            <div className="box">
              <p>{matches.length ? `${matches.length} found` : "No matching files."}</p>
              <Files files={matches} api={api} words={words || " "} />
            </div>
          ) : (
            <>
              {drafts.map(card)}
              {current && card(current)}
              {past.length > 0 && (
                <details className="past">
                  <summary>Past weeks ({past.length})</summary>
                  {past.map(card)}
                </details>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}