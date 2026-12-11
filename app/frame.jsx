"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Modules from "./modules";
import News from "./news";

const courses = {
  semester: ["DE 240", "Data Engineering"],
  empty: ["DE 250", "Field Research"],
};

export default function Frame({ page }) {
  const router = useRouter();
  const params = useSearchParams();
  const course = params.get("course") === "empty" ? "empty" : "semester";
  const view = params.get("view") === "professor" ? "professor" : "student";
  const moduleId = Number(params.get("module"));
  const path = page === "news" ? "/announcements" : "/";
  const query = `?course=${course}&view=${view}`;
  const Screen = page === "news" ? News : Modules;

  return (
    <>
      <header className="top">
        <strong className="brand">Scholera</strong>
        <select
          aria-label="Switch course"
          value={course}
          onChange={(event) => router.push(`${path}?course=${event.target.value}&view=${view}`)}
        >
          {Object.entries(courses).map(([id, [code, name]]) => (
            <option key={id} value={id}>
              {code} {name}
            </option>
          ))}
        </select>

        <label className="demo">
          Demo: viewing as
          <select
            value={view}
            onChange={(event) => router.push(`${path}?course=${course}&view=${event.target.value}`)}
          >
            <option value="student">Student</option>
            <option value="professor">Professor</option>
          </select>
        </label>
      </header>

      <main>
        <h1>
          {courses[course][1]} <small>{courses[course][0]}</small>
        </h1>

        <nav className="tabs">
          <Link href={`/${query}`} aria-current={page === "modules" ? "page" : undefined}>
            Modules
          </Link>
          <Link
            href={`/announcements${query}`}
            aria-current={page === "news" ? "page" : undefined}
          >
            Announcements
          </Link>
        </nav>

        <Screen
          key={query + moduleId}
          query={query}
          isProfessor={view === "professor"}
          moduleId={moduleId}
        />
      </main>
    </>
  );
}