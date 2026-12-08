# Dar-ul-Khushnud Admin Panel

This is a secure records system for **Dar-ul-Khushnud**, a care centre for people with intellectual and developmental disabilities. It replaces the paper register with one place for:

- patient profiles
- medical history, which is versioned and never overwritten
- medicines, with low-stock and ending-soon alerts
- medical bills
- BMI, using WHO BMI-for-age for under-18s
- doctor appointments, with **reminder pop-ups**
- reports, CSV import and export, backups, and an audit log

It was built as a university community service project.

**Stack:** Next.js 16 (App Router, TypeScript), Tailwind CSS 4, Lucide icons, PostgreSQL via Prisma 7, JWT session cookies (jose), Zod validation, Recharts and Vitest.

---

## Default login accounts (created by the seed)

| Role   | Email                       | Username | Password     | Notes |
|--------|-----------------------------|----------|--------------|-------|
| Admin  | `admin@darulkhushnud.org`   | `admin`  | `Admin@123`  | **Must change the password at first login** |
| Staff  | `staff@darulkhushnud.org`   | `staff`  | `Staff@123`  | Demo account |
| Viewer | `viewer@darulkhushnud.org`  | `viewer` | `Viewer@123` | Demo account (read-only) |

You can log in with either the username or the email. Before real use, **change all passwords and deactivate the demo Staff and Viewer accounts** (Admin → Users).

> To skip the forced password change during a demo, run the seed with `SEED_ADMIN_MUST_CHANGE=false`.
> To restore the default passwords, run the seed with `SEED_RESET_PASSWORDS=1`.

---

## Quick start (local)

You need Node.js 20.9 or newer, and PostgreSQL 14 or newer (local, Docker, or a free Neon database).

```bash
# Optional: a throwaway Postgres in Docker
docker run -d --name duk-pg -e POSTGRES_USER=duk -e POSTGRES_PASSWORD=duk_dev_pw -e POSTGRES_DB=duk_admin -p 5433:5432 postgres:17

cp .env.example .env          # then edit DATABASE_URL and AUTH_SECRET
npm install                   # also runs `prisma generate`
npm run db:migrate            # creates the tables
npm run db:seed               # default accounts and dummy demo data
npm run dev                   # http://localhost:3000
```

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | yes | PostgreSQL connection string. Neon and Vercel Postgres URLs need `?sslmode=require`. |
| `AUTH_SECRET` | yes | 32 or more random characters used to sign session tokens. Generate one with `openssl rand -base64 32`. |
| `SESSION_IDLE_MINUTES` | no | Minutes of inactivity before automatic logout. Default `15`. |
| `NEXT_PUBLIC_APP_TIMEZONE` | no | The Centre's time zone for appointments and reminders. Default `Asia/Karachi`. |

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` / `npm run typecheck` | ESLint and TypeScript checks (both report zero errors) |
| `npm test` | Unit tests: BMI and WHO z-scores, reminder timing, validation, CSV, roles |
| `npm run db:migrate` | Create or apply migrations (development) |
| `npm run db:deploy` | Apply migrations (production) |
| `npm run db:seed` | Seed accounts and demo data (safe to re-run; adds sample data only to an empty DB) |
| `SEED_RESET=1 npm run db:seed` | **Wipe everything** and re-seed the demo |

---

## Deploy to Vercel (one click)

1. **Create a database.** Create a free PostgreSQL database on [Neon](https://neon.tech), or use Vercel → Storage → Postgres. Copy its connection string.
2. **Import the repo.** Push this repo to GitHub, then go to Vercel → **Add New → Project** → import it. The framework is detected as Next.js.
3. **Set environment variables** (Project → Settings → Environment Variables):
   - `DATABASE_URL`: the connection string from step 1.
   - `AUTH_SECRET`: a long random string.
   - Optionally, `NEXT_PUBLIC_APP_TIMEZONE`.
4. **Deploy.** Vercel runs the `vercel-build` script (`prisma generate && prisma migrate deploy && next build`), which creates or updates the tables on every deploy.
5. **Seed once.** From your machine, run `DATABASE_URL="<production url>" npm run db:seed`.
6. **Log in** as `admin` / `Admin@123` and choose a new password.

HTTPS is automatic. No cron jobs, file storage or extra services are needed.

### How the report's local-PC design was adapted for the cloud

| Report (local PC) | This app (Vercel) |
|---|---|
| `node-cron` scheduler every minute | Every open browser tab asks `GET /api/appointments/upcoming` once a minute. The server works out which reminders are due, and the tab shows a pop-up with **Acknowledge / Snooze 15 min / Open patient**, plus a desktop notification if allowed. The dashboard always lists today's appointments in case a pop-up is missed. |
| Files in a private folder | Attachments (PDF, JPG, PNG, WebP; up to 2 MB) are stored in PostgreSQL and served only to logged-in users. The file type is checked from the file's contents, not its name. |
| Nightly `pg_dump` to a drive | **Admin → Backup** downloads a full JSON backup and CSVs. Neon and Vercel Postgres also offer point-in-time restore. |

> **Privacy note.** Hosting on Vercel puts patient data in the cloud, unlike the report's local-PC design. **Do not enter real patient information until the Centre management has approved cloud hosting.** Until then use only the seeded dummy data, which contains no real people. When going live, choose a database region close to Pakistan, restrict who has Vercel and database access, change every default password, and download a backup regularly.

---

## Features (mapped to the project report)

- **Roles (§5).**
  - **Admin:** everything, including delete, users, audit log, backup and import.
  - **Staff:** add and edit all records, but no delete or admin pages.
  - **Viewer:** read-only.

  Permissions are enforced on the server for every page, action and API route, and the UI hides buttons a role cannot use.
- **Security (§10).**
  - Passwords are hashed with bcrypt (12 rounds).
  - Sessions are an HTTP-only, SameSite cookie with a JWT.
  - The session ends after **15 minutes idle**, with a warning dialog first.
  - The account **locks for 15 minutes after 5 wrong passwords**.
  - New and reset accounts must change their password at first login.
  - All input is validated with Zod on the server and in forms.
  - Prisma queries are parameterised.
  - CSV formula-injection protection and security headers are in place.
- **Patients (§6.1).**
  - Automatic IDs (`DK-0001`).
  - Guardian and emergency contacts, condition, blood group and allergies.
  - Active/Inactive status.
  - **Soft delete with restore**, so history is never lost.
  - A printable summary (Print → Save as PDF).
- **Medical history (§6.2).**
  - A timeline of visits with diagnosis, symptoms, treatment and tests.
  - **Editing creates a new version**; earlier versions stay viewable.
  - Report attachments.
- **Medicines (§6.3).**
  - Active and past lists.
  - Dose, frequency, dates and prescriber.
  - Stock quantity with **low-stock** and **ending within 7 days** alerts.
- **Bills (§6.4).**
  - Category, who paid (Centre, Guardian or Donor) and status.
  - Receipts.
  - Running totals per patient and per month.
- **Appointments and reminders (§6.5, §9).**
  - List and **month calendar** views.
  - Reminders, by default 1 day and 2 hours before. Each lead time is acknowledged separately and can be snoozed.
  - Mark as Completed, Missed or Rescheduled, which books the follow-up and links it.
  - A list of past appointments still marked Scheduled.
- **BMI (§6.7).**
  - `kg/m²` to one decimal.
  - **Adults (18+):** standard categories.
  - **Under 18:** WHO BMI-for-age z-score and percentile, computed from the official WHO LMS tables (2006 Child Growth Standards and 2007 Growth Reference, ages 0–19).
  - A trend chart.
  - Always labelled as a screening indicator for the doctor to interpret.
- **Search, sort and filter (§6.6).**
  - Search by name, Patient ID or guardian phone.
  - Sort by name, ID, admission date or **next appointment**.
  - Filter by doctor, condition and status.
- **Dashboard and reports.**
  - Stat cards and today's appointments.
  - Charts, each with a "View as table" option.
  - Monthly bills, appointment lists and patient summaries, all with CSV export.
- **Admin tools.**
  - User management and password resets.
  - A filterable **audit log**: who changed what, with before and after values.
  - **CSV import** of the paper register, with a dry run, row-by-row errors and all-or-nothing saving.
  - Full backup download.

---

## Language (English / اردو) and accessibility

- **Urdu:** the English / اردو switch in the top bar (and on the login page) changes the whole interface to Urdu. The layout switches to right-to-left, and Urdu text uses the free Noto Nastaliq Urdu font, which is downloaded at build time and served by the app itself. Names, notes and other data typed by staff are never translated. Dates, phone numbers and amounts stay in the usual English format.
- **Accessibility** (My account → Accessibility & language): text size (Normal / Large / Extra large), a high-contrast mode, and a "Skip to main content" link for keyboard users. Animations are reduced for people who switch them off in their operating system.
- **Saved per device.** Each choice is stored in a cookie on that computer, so one staff member can use large Urdu text without changing anyone else's screen. Nothing is stored in the database.
- **Translations** are in `src/lib/i18n/ur.ts`. The English text is the key, so adding a line there translates a new piece of text, and anything missing simply stays in English. Ask a native Urdu speaker at the Centre to review the wording before go-live. `tests/i18n.test.ts` checks that every option list is translated and that no `{placeholder}` was lost.
- **Cost:** no paid service and no extra package. Everything above uses Next.js, Tailwind and Google Fonts, which are free.

## REST API

Every endpoint requires a logged-in session cookie, which you get from `POST /api/auth/login`. Errors use the shape `{ "error": "...", "fieldErrors"?: {...} }`.

The status codes are:

- `400` validation error
- `401` not logged in
- `403` role not allowed, or a password change is required
- `404` not found
- `409` conflict
- `423` account locked

| Method & path | Description | Role |
|---|---|---|
| `POST /api/auth/login` | `{ username, password }`; username may be an email | public |
| `POST /api/auth/logout` | End the session | any |
| `POST /api/auth/change-password` | `{ currentPassword, newPassword, confirmPassword }` | any |
| `GET /api/auth/session` | Current user; keeps the session alive | any |
| `GET /api/patients` | `?search=&sort=name\|code\|admissionDate\|nextAppointment&order=asc\|desc&status=ACTIVE\|INACTIVE\|ALL&doctorId=&condition=&page=&pageSize=` | viewer+ |
| `POST /api/patients` | Create a patient | staff+ |
| `GET / PUT / PATCH / DELETE /api/patients/:id` | Read, replace, partly update, or soft-delete (`DELETE`, admin only) | — |
| `GET / POST /api/patients/:id/records` | Medical records (current versions) | viewer+ / staff+ |
| `GET / PUT / DELETE /api/records/:id` | Read with version history; edit (creates a new version); delete | — |
| `GET / POST /api/patients/:id/medicines` | `{ active, past }` / add | — |
| `PUT / DELETE /api/medicines/:id` | | staff+ / admin |
| `GET / POST /api/patients/:id/bills` | Bills plus totals / add | — |
| `PUT / DELETE /api/bills/:id` | | staff+ / admin |
| `GET / POST /api/patients/:id/bmi` | Readings / add (BMI and category calculated by the server) | — |
| `PUT / DELETE /api/bmi/:id` | | staff+ / admin |
| `GET / POST /api/patients/:id/appointments` | | — |
| `GET / POST /api/appointments` | `?status=&doctorId=&from=&to=&search=&page=`; `status=MISSED_PENDING` lists past appointments still marked Scheduled | — |
| `GET /api/appointments/upcoming?days=7` | Upcoming appointments plus **due reminders** | viewer+ |
| `PATCH /api/appointments/:id` | Update status or notes; `{ reschedule: true, appointmentAt, ... }` books a follow-up | staff+ |
| `POST /api/appointments/:id/acknowledge` | `{ minutesBefore, snoozeMinutes? }` | viewer+ |
| `GET / POST /api/doctors`, `PUT / DELETE /api/doctors/:id` | Doctor list | — |
| `GET /api/reports/monthly-bills?month=YYYY-MM` | Bills for the month with totals | viewer+ |
| `GET /api/reports/appointments?from=&to=` | | viewer+ |
| `GET /api/reports/patient-summary?patientId=` | | viewer+ |
| `GET /api/export/backup` | Full JSON backup | admin |
| `GET /api/export/{patients,appointments,bills}` | CSV (`appointments`: `?from=&to=`; `bills`: `?month=&paidBy=&status=`) | viewer+ |
| `GET /api/import/template` | CSV template for the register import | admin |
| `GET /api/attachments/:id` | Download an attachment | viewer+ |

Example:

```bash
curl -c jar -H "Content-Type: application/json" -d '{"username":"staff","password":"Staff@123"}' http://localhost:3000/api/auth/login
curl -b jar "http://localhost:3000/api/patients?search=DK-0001"
```

---

## Backup and restore

- **Backup:** Admin → **Backup** → *Download full backup* gives JSON with every table except password hashes and file contents. It also offers CSVs of patients, appointments and bills. Store backups on an encrypted drive and keep at least one copy off-site.
- **Database-level backup (recommended):** `pg_dump "$DATABASE_URL" -Fc -f duk-$(date +%F).dump`. Restore with `pg_restore -d "$DATABASE_URL" --clean duk-YYYY-MM-DD.dump`. Neon and Vercel Postgres also offer point-in-time restore from their dashboards.
- **Bringing in the paper register:** Admin → **Import** → download the template → fill it in → *Check file*, which reports each row's errors, then *Import*.

---

## Project structure

```
prisma/            schema.prisma, migrations/, seed.ts
src/proxy.ts       auth gate: session check, sliding idle timeout, forced password change
src/lib/           bmi.ts (+ who/ WHO LMS tables), reminders.ts, dates.ts, csv.ts, permissions.ts,
                   auth/, validation/schemas.ts, services/ (all business rules, role checks and audit logging)
src/actions/       server actions used by the pages
src/app/(auth)/    login, change-password
src/app/(app)/     dashboard, patients, appointments, medicines, bills, doctors, reports,
                   import, users, audit-log, backup, settings
src/app/api/       REST API (calls the same services as the pages)
src/components/    UI kit, forms, charts, reminder poller, idle logout
tests/             vitest unit tests
```

## Checks

```bash
npm run lint && npm run typecheck && npm test && npm run build
```
