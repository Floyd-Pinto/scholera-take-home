# Scholera: Modules and Announcements

A rough working redesign of two course pages for a professor and a student.

[**Live demo:** ](https://scholera-take-home.vercel.app/)

## What to try
1. **Student, on a phone:** search “recovery strategies” and download the reading.
2. **Professor:** create a module, upload a file, publish it.
3. Choose **Announce this module**, review, and post.
4. Switch to **Student** and open Announcements.
5. Choose **Field Research** in the course menu to see an empty course.

The Student / Professor switch is for demonstration. There are no logins.

## One idea
Announcing a module opens a message with its reading already attached, so students reach the file from the announcement.

## Stack
Next.js (App Router), React, one route handler as the backend, and SQLite through libSQL (a local file in development, Turso when deployed).

## Run locally
Tested with Node.js 22.

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no settings, data is stored in `data/scholera.sqlite` and sample data is added on first load.

## Deploy
Create a libSQL database on Turso, import this repository into Vercel, and set:

```
TURSO_DATABASE_URL
TURSO_AUTH_TOKEN
```

## Where things are
| Path | Purpose |
|---|---|
| `lib/db.js` | Connection, tables, sample data |
| `app/api/course/route.js` | Read, download, create, upload, publish, announce |
| `app/modules.jsx`, `app/news.jsx` | The two screens |
| `app/frame.jsx`, `app/useCourse.js` | Shared header and data loading |
| `research/` | Research notes and screenshots |

## Cut on purpose
- Logins and permissions (anyone with the link can post)
- Email, scheduling, editing and deleting
- Files over 4 MB