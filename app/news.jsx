"use client";
import { useState } from "react";
import { useCourse } from "./useCourse";

const STUDENTS = 200; 

function Composer({ module, send }) {
  // step: writing -> review -> posting -> sent
  const [step, setStep] = useState("writing");
  const [title, setTitle] = useState(module ? `Week ${module.week} materials are ready` : "");
  const [body, setBody] = useState("");
  const [fileId, setFileId] = useState(() =>
    String((module?.files.find((f) => /reading/i.test(f.title)) ?? module?.files[0])?.id ?? ""));
  const [error, setError] = useState("");
  const file = module?.files.find((f) => String(f.id) === fileId);

  async function post() {
    setStep("posting");
    setError("");
    const fields = new FormData();
    fields.set("title", title);
    fields.set("body", body);
    fields.set("fileId", fileId);
    try {
      await send("announce", fields);
      setStep("sent");
    } catch (e) {
      setError(e.message);
      setStep("review"); // the text is kept, so nothing is retyped
    }
  }

  if (step === "sent") {
    return (
      <div className="box success" role="status">
        <p>Posted. “{title}” is now in the course feed for {STUDENTS} students.</p>
        <button onClick={() => { setTitle(""); setBody(""); setFileId(""); setStep("writing"); }}>Write another</button>
      </div>
    );
  }

  if (step === "writing") {
    return (
      <form className="box" onSubmit={(e) => { e.preventDefault(); setStep("review"); }}>
        <label>Title<input value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={100} /></label>
        <label>Message<textarea value={body} onChange={(e) => setBody(e.target.value)} required maxLength={3000} rows={4} /></label>
        {module && (
          <label>Attached file
            <select value={fileId} onChange={(e) => setFileId(e.target.value)}>
              <option value="">No file</option>
              {module.files.map((f) => <option key={f.id} value={f.id}>{f.title}</option>)}
            </select>
          </label>
        )}
        <button>Review announcement</button>
      </form>
    );
  }

  return (
    <div className="box">
      <h2>{title}</h2>
      <p className="message">{body}</p>
      {file && <p>Attached: {file.title}</p>}
      {error && <p className="error" role="alert">Not posted. {error}</p>}
      <button onClick={post} disabled={step === "posting"}>
        {step === "posting" ? `Posting to ${STUDENTS} students…` : `Post to ${STUDENTS} students`}
      </button>
      <button className="plain" onClick={() => setStep("writing")} disabled={step === "posting"}>Back to edit</button>
    </div>
  );
}

export default function News({ query, isProfessor, moduleId }) {
  const api = `/api/course${query}`;
  const { data, error, send } = useCourse(api);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p>Loading announcements…</p>;
  const linked = data.modules.find((m) => m.id === moduleId && m.published_at);

  return (
    <>
      <h1>Announcements</h1>
      {isProfessor && <Composer module={linked} send={send} />}
      {data.posts.length === 0 && <p className="box">No announcements yet.</p>}
      {data.posts.map((post) => (
        <article className="box" key={post.id}>
          <h2>{post.title}</h2>
          <small>{new Date(post.posted_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</small>
          <p className="message">{post.body}</p>
          {post.file_id && <a href={`${api}&file=${post.file_id}`} download>Download {post.file_title}</a>}
        </article>
      ))}
    </>
  );
}
