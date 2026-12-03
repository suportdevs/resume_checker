# ResuScan — ATS Resume Checker

Upload a resume (PDF / DOCX / TXT or pasted text), optionally paste a job description, and get:

- **ATS score (0–100)** across 6 weighted categories: Job Match / Skills, Impact & Content, Structure, Parseability, Length, Contact
- **Prioritized fixes** (critical / warning / tip), each with a concrete "how to fix"
- **Keyword match**: matched and missing keywords from the job description
- **Bullet rewrites**: weak lines ("Responsible for…") rewritten into achievement bullets
- **What the ATS sees**: the raw extracted text, so you can spot scrambled layouts
- **History** stored in PostgreSQL, plus PDF export of reports (Print → Save as PDF)

Everything is free and runs locally. The analysis is rule-based, so there is no paid AI API.

### Accounts, builder and admin
- **Accounts**: sign up / log in using JWT + bcrypt. Scanning still works without an account; logged-in scans go to your history.
- **Resume builder** (`/dashboard` then **New resume**):
  - guided sections with a live A4 preview
  - Modern, Classic and Minimal templates, plus accent colours
  - autosave, duplicate and delete
  - writing tips on each bullet as you type
  - **ATS check** of the resume you're building, with an optional job description
  - **PDF download**: the browser's "Save as PDF", which keeps real, selectable text that an ATS can read
- **Admin panel** (`/admin`):
  - totals, scans per day and score-grade breakdown
  - manage users: make or remove admins, delete (also deletes their data)
  - browse and delete any resume or scan
- **Who is admin**: the **first account registered becomes admin**. You can also set `ADMIN_EMAIL` so that email becomes admin on sign-up. Admins can promote others from the panel.

## Documentation

[বাংলায় প্রজেক্ট ডকুমেন্টেশন](client/docs/PROJECT.md) is also available from the app's **Docs** menu.

## Stack
- `client/`: Next.js 16 (App Router) + Tailwind CSS v4 + lucide-react
- `server/`: Node.js + Express, multer (uploads in memory), unpdf (PDF), mammoth (DOCX), pg
- PostgreSQL: the database and table are created automatically on first start

## Run with Docker (recommended)
Needs Docker Desktop running.
```bash
docker compose up -d --build     # first build takes a few minutes
```
- Web: http://localhost:3000
- API: http://localhost:5000/api/health
- Postgres: `localhost:5433` (user `postgres`, password `postgres`, db `resume_ats`). Port 5433 avoids clashing with a local install on 5432.

Data persists in the `pgdata` volume. To change credentials, copy `.env.example` to `.env` before the first start.

| Task | Command |
|---|---|
| View logs | `docker compose logs -f server` |
| Stop | `docker compose down` |
| Stop and wipe DB | `docker compose down -v` |
| Rebuild after code changes | `docker compose up -d --build` |
| Open psql | `docker compose exec db psql -U postgres -d resume_ats` |

If you deploy somewhere other than localhost, set `PUBLIC_API_URL` and `CLIENT_ORIGIN` in `.env` and rebuild. The API URL is built into the browser bundle when the image is built.

## Local setup (without Docker)
```bash
npm run install:all
cp server/.env.example server/.env      # then set your Postgres password in DATABASE_URL
echo NEXT_PUBLIC_API_URL=http://localhost:5000 > client/.env.local
npm run dev                              # API on :5000, web on :3000
```
Open http://localhost:3000.

If Postgres can't be reached, scanning still works. Only History is disabled, and the server logs the reason.

## Production deployment

1. Run the Express app on the backend host from `server/` with `npm ci` and `npm start`. Set `DATABASE_URL` to the hosted PostgreSQL connection string and `JWT_SECRET` to a persistent random secret. Use the port assigned by the host, or forward HTTPS to port 5000 if you manage the reverse proxy.
2. Point `api.resume.dealerhisab.com` to the backend host and enable TLS for that exact hostname. Confirm `https://api.resume.dealerhisab.com/api/health` returns `{"ok":true,"db":true}`.
3. Import the repository into Vercel with the **Next.js** preset and **Root Directory** set to `client`. The tracked `client/.env.production` supplies the API URL. If `NEXT_PUBLIC_API_URL` is already set in Vercel, update it to `https://api.resume.dealerhisab.com` and redeploy.
4. Set `CLIENT_ORIGIN` on the backend to the Vercel production URL, with `https://` and no trailing slash. Restart the backend and test login and a resume upload from that URL.

For local development, `client/.env.local` can keep `NEXT_PUBLIC_API_URL=http://localhost:5000`. It also overrides `.env.production` when you run a production build on your machine. Vercel builds from Git use the tracked production value.

## API
| Method | Path | Description |
|---|---|---|
| POST | `/api/analyze` | multipart: `resume` file **or** `resumeText`, plus optional `jobDescription`, `jobTitle` |
| GET | `/api/analyses` | list saved reports |
| GET | `/api/analyses/:id` | full report |
| DELETE | `/api/analyses/:id` | delete report |
| GET | `/api/health` | `{ ok, db }` |
| POST | `/api/auth/register` · `/api/auth/login` | returns `{ token, user }` |
| GET / PATCH | `/api/auth/me` | current user; update name or password |
| GET / POST | `/api/resumes` | list / create (auth) |
| GET / PUT / DELETE | `/api/resumes/:id` | read / update / delete your own resume |
| POST | `/api/resumes/:id/duplicate` · `/api/resumes/:id/analyze` | copy; ATS-scan the built resume |
| GET | `/api/admin/stats` · `/users` · `/resumes` · `/analyses` | admin only |
| PATCH / DELETE | `/api/admin/users/:id` | change role / delete user (admin) |
| DELETE | `/api/admin/resumes/:id` | delete any resume (admin) |

Login uses `Authorization: Bearer <token>`. Report links (`/report/:id`) can be opened by anyone with the link, because the report ID is a long random UUID, so the link works like a share link.

## Tests
```bash
npm test     # analyzer unit tests (node:test)
```
The scoring logic lives in [server/src/analyze.js](server/src/analyze.js), a pure function you can tune: word lists, weights and thresholds are at the top.
# resume_checker
