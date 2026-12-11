"use client";

import { useEffect, useState } from "react";
import { useCourse } from "./useCourse";
import { fileSize, kind } from "./format";

const STUDENTS = 200;
const AUTHOR = "Course staff";

function ago(iso) {
  const minutes = Math.round((Date.now() - new Date(iso)) / 60000);

  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} h ago`;

  return `${Math.floor(minutes / 1440)} d ago`;
}

function Post({ post, api, unread, isProfessor, onOpen }) {
  const [full, setFull] = useState(false);
  const long = post.body.length > 180;

  return (
    <article className="box">
      <h2>
        {unread && <span className="dot" title="Unread" />}
        {post.title}
      </h2>

      <p className="meta">
        {AUTHOR},{" "}
        <time title={new Date(post.posted_at).toLocaleString("en-IN")}>{ago(post.posted_at)}</time>
        {post.week != null && <span className="tag">Week {post.week}</span>}
      </p>

      <p className={long && !full ? "message clamp" : "message"}>{post.body}</p>

      {long && (
        <button
          className="plain"
          onClick={() => {
            setFull(!full);
            onOpen?.();
          }}
        >
          {full ? "Show less" : "Read more"}
        </button>
      )}

      {post.file_id && (
        <a
          className="chip"
          href={api && `${api}&file=${post.file_id}`}
          target="_blank"
          onClick={onOpen}
        >
          <span className="type">{kind(post.filename)}</span> {post.file_title}{" "}
          <small>{fileSize(post.size)}</small>
        </a>
      )}

      {isProfessor && post.id && (
        <p className="meta">
          Posted to {STUDENTS}. Opened {post.opens} {post.opens === 1 ? "time" : "times"}.
        </p>
      )}

      {unread && (
        <button className="plain" onClick={onOpen}>
          Mark as read
        </button>
      )}
    </article>
  );
}

function Composer({ module, send, close }) {
  const [step, setStep] = useState("writing");
  const [title, setTitle] = useState(module ? `Week ${module.week}: ${module.title} is ready` : "");
  const [body, setBody] = useState("");
  const [fileId, setFileId] = useState(() =>
    String(
      (module?.files.find((file) => /reading/i.test(file.title)) ?? module?.files[0])?.id ?? "",
    ),
  );
  const [error, setError] = useState("");
  const [postedAt] = useState(() => new Date().toISOString());
  const file = module?.files.find((file) => String(file.id) === fileId);

  async function post() {
    setStep("posting");

    const fields = new FormData();
    fields.set("title", title);
    fields.set("body", body);
    fields.set("fileId", fileId);

    try {
      await send("announce", fields);
      close(`Posted to ${STUDENTS} students.`);
    } catch (error) {
      setError(error.message);
      setStep("review");
    }
  }

  if (step === "writing") {
    return (
      <form
        className="box"
        onSubmit={(event) => {
          event.preventDefault();
          setStep("review");
        }}
      >
        <label>
          Title
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            required
            maxLength={100}
          />
        </label>

        <label>
          Message
          <textarea
            value={body}
            onChange={(event) => setBody(event.target.value)}
            required
            maxLength={3000}
            rows={4}
          />
        </label>

        {module && (
          <label>
            Attached file
            <select value={fileId} onChange={(event) => setFileId(event.target.value)}>
              <option value="">No file</option>
              {module.files.map((file) => (
                <option key={file.id} value={file.id}>
                  {file.title}
                </option>
              ))}
            </select>
          </label>
        )}

        <button>Review announcement</button>
        <button type="button" className="plain" onClick={() => close("")}>
          Cancel
        </button>
      </form>
    );
  }

  const preview = {
    title,
    body,
    posted_at: postedAt,
    week: file && module.week,
    file_id: file?.id,
    filename: file?.filename,
    file_title: file?.title,
    size: file?.size,
  };

  return (
    <div className="preview">
      <p>Preview. {STUDENTS} students will see this:</p>
      <Post post={preview} />

      {error && (
        <p className="error" role="alert">
          Not posted. {error}
        </p>
      )}

      <button onClick={post} disabled={step === "posting"}>
        {step === "posting" ? `Posting to ${STUDENTS} students…` : `Post to ${STUDENTS} students`}
      </button>

      <button className="plain" onClick={() => setStep("writing")} disabled={step === "posting"}>
        Back to edit
      </button>
    </div>
  );
}

function readSeen() {
  try {
    return JSON.parse(localStorage.getItem("seen")) ?? [];
  } catch {
    return [];
  }
}

export default function News({ query, isProfessor, moduleId }) {
  const api = `/api/course${query}`;
  const { data, error, send } = useCourse(api);
  const [writing, setWriting] = useState(moduleId > 0);
  const [toast, setToast] = useState("");
  const [seen, setSeen] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setSeen(readSeen()), 0);
    return () => clearTimeout(timer);
  }, []);

  if (error) return <p className="error">{error}</p>;

  if (!data) {
    return (
      <div aria-label="Loading">
        {[1, 2].map((number) => (
          <div className="box skeleton" key={number} />
        ))}
      </div>
    );
  }

  const linked = data.modules.find((module) => module.id === moduleId && module.live);

  function open(id) {
    if (isProfessor || seen.includes(id)) return;

    const next = [...seen, id];
    setSeen(next);

    try {
      localStorage.setItem("seen", JSON.stringify(next));
    } catch {}

    const fields = new FormData();
    fields.set("action", "open");
    fields.set("id", id);
    fetch(api, { method: "POST", body: fields });
  }

  return (
    <>
      {toast && (
        <p className="toast" role="status">
          {toast}
        </p>
      )}

      {isProfessor && !writing && (
        <button
          onClick={() => {
            setWriting(true);
            setToast("");
          }}
        >
          + New announcement
        </button>
      )}

      {isProfessor && writing && (
        <Composer
          module={linked}
          send={send}
          close={(text) => {
            setWriting(false);
            setToast(text);
          }}
        />
      )}

      {!data.posts.length && <p className="box">No announcements yet.</p>}

      {data.posts.map((post) => (
        <Post
          key={post.id}
          post={post}
          api={api}
          isProfessor={isProfessor}
          unread={!isProfessor && seen !== null && !seen.includes(post.id)}
          onOpen={() => open(post.id)}
        />
      ))}
    </>
  );
}