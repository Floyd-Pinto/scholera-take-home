"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Modules from "./modules";
import News from "./news";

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
        <nav aria-label="Demo view">
          {["student", "professor"].map((role) => (
            <Link key={role} href={`${path}?course=${course}&view=${role}`}
              aria-current={role === view ? "page" : undefined}>
              {role === "student" ? "Student" : "Professor"}
            </Link>
          ))}
        </nav>
      </header>
      <main>
        <select aria-label="Course" value={course}
          onChange={(e) => router.push(`${path}?course=${e.target.value}&view=${view}`)}>
          <option value="semester">Data Engineering</option>
          <option value="empty">Field Research (empty course)</option>
        </select>
        <nav className="tabs" aria-label="Course pages">
          <Link href={`/${query}`} aria-current={page === "modules" ? "page" : undefined}>Modules</Link>
          <Link href={`/announcements${query}`} aria-current={page === "news" ? "page" : undefined}>Announcements</Link>
        </nav>
        {/* A new key resets the screen when course or role changes. */}
        <Screen key={query + moduleId} query={query} isProfessor={view === "professor"} moduleId={moduleId} />
      </main>
    </>
  );
}
