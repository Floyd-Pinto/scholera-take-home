# Scholera: Modules and Announcements

A rough working redesign of two course pages for a professor and a student.

[**LIVE SITE** ](https://scholera-take-home.vercel.app/)

## What to try
1. **Student, on a phone:** search “recovery strategies” and open the reading.
2. **Professor:** create a module, upload a file, publish it.
3. Choose **Announce this module**, review, and post.
4. Switch to **Student** and open Announcements.
5. Choose **Field Research** in the course menu to see an empty course.

The Student / Professor switch is for demonstration. There are no logins.

## What’s new

- Search results highlight matching text. Filter files by type or recency, or jump straight to a week. The latest week is expanded, with past weeks grouped below it.
- File rows show the format and size. PDF, TXT, and MP4 files open in the browser, while PPTX files download.
- Drop files into a draft module to upload them with progress and retry controls. Publish a module immediately or schedule when students can see it.
- Choose **Publish and announce** to go straight to the composer. Students can mark announcements as read, and professors can see how many times each post was opened.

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

The first course request adds the announcement open counter to existing databases and preserves current announcements.

## Deploy
Create a libSQL database on Turso, import this repository into Vercel, and set:

```
TURSO_DATABASE_URL
TURSO_AUTH_TOKEN
```

## Where things are
| Path | Purpose |
|---|---|
| `lib/db.js` | Connection, tables, migration, sample data |
| `app/api/course/route.js` | Read, download, create, upload, publish, announce, record opens |
| `app/modules.jsx`, `app/news.jsx` | The two screens |
| `app/frame.jsx`, `app/useCourse.js` | Shared header and data loading |
| `app/format.js` | Shared file and date formatting |
| `research/` | Research notes and screenshots |

## Cut on purpose
- Logins and permissions (anyone with the link can post)
- Email, editing and deleting
- Files over 4 MB
