# Issue Tracker System

A web application for tracking issues: users register and log in, create/edit/delete issues, assign them to other users, move them through *Open → In Progress → Closed*, discuss them in comments, and see counts on a dashboard. A separate admin login has elevated rights.

**Live URL:** `https://issue-tracking-system.vercel.app` — _placeholder: replace with the real URL after the first deploy (see [BRD.md](BRD.md#6-deployment)). The app has not been deployed from this repository yet._

## Features
- User registration and login (JWT, bcrypt-hashed passwords)
- Admin Users page (promote/demote admins)
- Separate admin login (`/api/admin/login`, UI at `#/admin`); admin account is seeded from env vars
- Jira-style Create/Edit Issue dialog: issue type, summary, rich-text description (Visual/Text), priority, customer issue, affects versions, components, labels, environment, file attachments (max 3 MB), assignee, secondary assignee, reporter, GDPR / Release Notes / ServiceNow tabs, "Configure Fields" (hide fields) and "Create another"
- Create, edit, delete issues
- Assign issues to any registered user
- Status tracking: Open, In Progress, Closed
- Comments on issues (author or admin may delete)
- Dashboard with counts: total, per status, assigned to me, unassigned (+ user count for admins)
- Search and filter issues by text, status, "mine"

### Permissions
| Action | Creator | Assignee | Other user | Admin |
|---|---|---|---|---|
| View issues / comment | ✔ | ✔ | ✔ | ✔ |
| Change status | ✔ | ✔ | ✔ | ✔ |
| Edit fields / reassign | ✔ | ✔ | ✔ | ✔ |
| Delete issue | ✔ | ✘ | ✘ | ✔ |

## Architecture
```
Browser (Next.js/React app, built to static files in frontend/out)
   │  JSON over HTTPS, Authorization: Bearer <JWT>
Express server (server.js)  ── serves SPA + REST API under /api
   │
PostgreSQL (db.js): Supabase in production, built-in PGlite locally   tables: users, issues, comments, attachments
```
Single deployable web service (Express + built frontend); data lives in Supabase Postgres, so the host needs no disk.

## Tech stack
**Frontend:** Next.js 15 (App Router, static export) · React 19 · TypeScript
**Backend:** Node.js ≥ 20 · Express 4 · bcryptjs · jsonwebtoken
**Database:** PostgreSQL via `pg` (Supabase) · PGlite for local development and tests

## Setup (local)
```bash
git clone <repo-url> && cd issue-tracking-system
npm install
cp .env.example .env     # then edit values (Windows: copy .env.example .env)
npm run build            # installs frontend deps and builds the Next.js app into frontend/out
node --env-file=.env server.js    # or simply: npm start (defaults: admin@example.com / ChangeMe123!)
```
Open http://localhost:3000. Run API tests with `npm test`.

**Frontend development (hot reload):** run `npm start` (API on :3000) and, in a second terminal, `npm run dev:frontend` (Next.js on http://localhost:3001, which proxies `/api` to :3000). Type-check with `npm --prefix frontend run typecheck`.

### Using Supabase (production database)
1. Create a project at https://supabase.com (free tier is fine).
2. Click **Connect** at the top of the project (or open **Project Settings → Database**), find **Connection string**, pick **Transaction pooler** (port 6543, best for Vercel) or **Session pooler** (port 5432, fine for a normal server), copy the URI and replace `[YOUR-PASSWORD]` with your database password.
3. Put it in `.env` as `DATABASE_URL=...` and start the app. Tables are created automatically on the first start (with Row Level Security enabled), and the admin account is seeded.

Without `DATABASE_URL` the app uses a local Postgres (PGlite) stored in `./data/pglite`, so development needs no accounts.

## Environment variables
| Name | Default | Purpose |
|---|---|---|
| `PORT` | 3000 | HTTP port (set by hosting platform) |
| `JWT_SECRET` | `dev-secret-change-me` | Signing key for tokens — **set a strong value in production** |
| `ADMIN_EMAIL` | `admin@example.com` | Admin account created on first start |
| `ADMIN_PASSWORD` | `ChangeMe123!` | Admin password (used only when the account is first created) |
| `DATABASE_URL` | _(empty)_ | **Supabase** Postgres connection string (pooler URI; Transaction pooler on Vercel). Empty = use local PGlite database |
| `PGSSL` | _(unset)_ | Set to `disable` only for a local Postgres without TLS |
| `DB_PATH` | `./data/pglite` | Only when `DATABASE_URL` is empty: local database folder (`:memory:` for tests) |

## API
All endpoints except register/login/health require `Authorization: Bearer <token>`. Errors: `{ "error": "message" }`.

| Method & path | Description |
|---|---|
| `GET /api/health` | Health check |
| `POST /api/auth/register` `{name,email,password≥8}` | Create user, returns `{token,user}` |
| `POST /api/auth/login` `{email,password}` | Login, returns `{token,user}` |
| `POST /api/admin/login` `{email,password}` | Login, admins only (403 otherwise) |
| `GET /api/auth/me` | Current user |
| `GET /api/users` | List users (for assignment) |
| `GET /api/admin/users` | Admin only: all users with role and workload |
| `PUT /api/admin/users/:id/role` `{role:"user"|"admin"}` | Admin only: promote/demote (not yourself; last admin protected) |
| `GET /api/issues?status=&assignee=me&q=` | List/filter issues |
| `POST /api/issues` `{title, issue_type?, description?(HTML), priority?, customer_issue?, environment?, affects_versions?[], components?[], labels?[], assignee_id?, secondary_assignee_id?, reporter_id?, gdpr?, gdpr_notes?, release_notes?, servicenow_ref?}` | Create |
| `GET /api/meta` | Existing versions/components/labels (tag suggestions) |
| `POST /api/issues/:id/attachments` `{filename,mime,data(base64)}` | Upload file (max 3 MB) |
| `GET /api/attachments/:id` | Download file |
| `DELETE /api/attachments/:id` | Delete file (uploader/admin) |
| `GET /api/issues/:id` | Issue with comments |
| `PUT /api/issues/:id` `{title?,description?,priority?,status?,assignee_id?}` | Update (see permissions) |
| `DELETE /api/issues/:id` | Delete (creator/admin) |
| `POST /api/issues/:id/comments` `{body}` | Add comment |
| `DELETE /api/comments/:id` | Delete comment (author/admin) |
| `GET /api/dashboard` | `{total, byStatus, assignedToMe, unassigned, users?}` |

## Deployment
Hosted on **Vercel** (frontend as static files, Express API as one serverless function) with **Supabase** Postgres as the database. Config: [vercel.json](vercel.json) and [api/index.js](api/index.js). Full steps in [BRD.md](BRD.md#6-deployment).

## Project layout
```
server.js, config.js, db.js     Express app entry, constants, Postgres connection, schema + admin seed
middleware/                     auth.js (JWT, requireAdmin), helpers.js
routes/                         auth, users, admin, issues, attachments, meta, comments, dashboard
frontend/                       Next.js + TypeScript app (exported to frontend/out, served by Express)
  app/                          layout.tsx, page.tsx, style.css, form.css, icon.svg
  components/                   App (router), Header, AuthView, Dashboard, IssueView, IssueForm,
                                UsersView, RichText, TagInput, Dropzone, Icons
  context/AppContext.tsx        login token, current user, users, dashboard filters
  hooks/useRoute.ts             hash router (#/, #/new, #/issue/1, #/users, #/login ...)
  lib/                          api.ts (fetch wrapper), types.ts, sanitize.ts, utils.ts
test.js                         API smoke tests (npm test)
vercel.json, api/index.js        Vercel config + serverless entry (wraps the Express app)
```
