# Business Requirements Document — Issue Tracker System

## 1. Purpose
Give small teams a lightweight place to log problems, assign ownership, track progress and discuss them.

## 2. Users / Roles
- **User** — registers, logs in, creates issues, comments, updates the status of any issue.
- **Admin** — logs in via the admin login; may edit/delete any issue or comment and sees total user count.

## 3. Functional requirements
| ID | Requirement |
|---|---|
| FR1 | Users can register (name, email, password ≥ 8 chars) and log in |
| FR2 | Admin can log in through a dedicated admin login |
| FR3 | Users can create, edit and delete issues (any user may edit; delete: creator or admin) |
| FR4 | An issue can be assigned to any registered user |
| FR5 | Issues have status Open, In Progress or Closed (default Open); any logged-in user may change it |
| FR6 | Any logged-in user can comment on an issue |
| FR7 | Dashboard shows counts: total, per status, assigned to me, unassigned |
| FR9 | Create/Edit dialog supports issue type, rich-text description, priority, versions, components, labels, environment, attachments (≤ 3 MB), secondary assignee and reporter |
| FR10 | Admins can view all users and promote/demote admins (not themselves; at least one admin must remain) |
| FR8 | Issues can be searched and filtered |

## 4. Non-functional requirements
Passwords hashed (bcrypt); stateless JWT auth (8 h expiry); input validated server-side; parameterised SQL; HTML escaped in UI; HTTPS in production.

## 5. Data model
`users(id, name, email unique, password_hash, role)` · `issues(id, title, description, status, priority, created_by, assignee_id, created_at, updated_at)` · `comments(id, issue_id, user_id, body, created_at)`. Deleting an issue cascades to its comments; deleting a user nulls assignments.

## 6. Deployment
**Hosting:** Vercel (https://vercel.com). **Live URL:** `https://issue-tracking-system.vercel.app` — _placeholder; record the actual URL here and in README.md after the first deploy. Not yet deployed at the time of writing._

**Approach:** Git-based continuous deployment. Vercel builds from the repository using `vercel.json`:
- `npm run build` compiles the Next.js frontend into static files (`frontend/out`), which Vercel serves from its CDN.
- `api/index.js` exposes the Express application as a single serverless function; `vercel.json` rewrites every `/api/*` request to it. The browser and the API share one domain, so no CORS setup is needed.
- Every push to the main branch deploys to production; other branches get preview URLs.

**Required services:**
- Vercel project (the Hobby plan is enough)
- **Supabase** project (managed PostgreSQL) holding all data, including attachments. Serverless functions have no persistent disk, so an external database is mandatory.

**Environment variables** (Vercel → Project → Settings → Environment Variables; none are committed):
| Name | Value |
|---|---|
| `DATABASE_URL` | Supabase **Transaction pooler** connection string (port 6543) |
| `JWT_SECRET` | long random string (e.g. `node -e "console.log(require(crypto).randomBytes(48).toString(hex))"`) |
| `ADMIN_EMAIL` | email of the first admin account |
| `ADMIN_PASSWORD` | password of the first admin account |

**Steps to deploy**
1. In Supabase create a project, click **Connect**, choose **Transaction pooler**, copy the URI and replace `[YOUR-PASSWORD]`. Tables are created automatically on the first request.
2. Push the project to a GitHub repository.
3. In Vercel: **Add New → Project**, import the repository. Leave the framework as *Other*; the build/output settings are read from `vercel.json`.
4. Add the four environment variables above, then click **Deploy**.
5. Open `https://<your-project>.vercel.app/api/health` (should return `{"ok":true}`), then the site: sign in at `#/admin` with the admin credentials and verify register → create issue → comment → dashboard.
6. Copy the final URL into README.md and this document.

**Steps to update:** commit and push to the main branch (automatic production deploy), or run `vercel --prod` with the Vercel CLI. The schema uses `CREATE TABLE IF NOT EXISTS`; for schema changes add a migration statement to `db.js` before deploying.

**Limits to know about:** Vercel rejects request bodies over about 4.5 MB, so attachments are limited to 3 MB. Functions time out after 30 s (set in `vercel.json`). Free Supabase projects pause after a week of inactivity, so the first request afterwards is slow.

**Backups / operations:** Supabase takes database backups (Project Settings → Database → Backups; daily on paid plans). Rotating `JWT_SECRET` logs everyone out. Logs: Vercel → Project → Logs.

**Alternatives:** any Node ≥ 20 host (Render, Railway, Fly.io) also works with `npm run build && npm start`, because the database is external; only the same environment variables are needed.

## 7. Out of scope
Email notifications, file attachments, password reset, real-time updates.
