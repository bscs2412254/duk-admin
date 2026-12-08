# DUK Admin Panel: Project Guide

A short guide to what this project is, how it works, how to use it, and how to hand it over to the NGO.
For full technical details (API, all scripts), see `README.md`.

---

## 1. What it is

**Dar-ul-Khushnud (DUK)** is a care centre for people with intellectual and developmental disabilities. Its staff kept patient information in a paper register, which was slow to search and easy to lose.

This web app replaces the register. Staff log in from any browser and manage:

| Module | What it does |
|---|---|
| **Patients** | Profile, guardian and emergency contacts, condition, allergies, automatic ID (`DK-0001`) |
| **Medical history** | Doctor visits, diagnosis and treatment. Edits keep old versions, so nothing is lost |
| **Medicines** | Current and past medicines, with low-stock and "ending soon" alerts |
| **Bills** | Medical expenses, who paid (Centre / Guardian / Donor) and monthly totals |
| **BMI** | Height and weight tracking. Adults use standard categories; children use the WHO BMI-for-age charts |
| **Appointments** | List and calendar views. **A reminder pop-up appears 1 day and 2 hours before each visit** |
| **Reports** | Dashboard charts, monthly bills, appointment lists, and a printable patient summary (PDF) |
| **Admin** | User accounts, audit log (who changed what), CSV import from the old register, backups |

---

## 2. Tech stack

| Part | Technology | Why |
|---|---|---|
| App framework | **Next.js 16** (React, TypeScript) | One project for both the website and the server; free hosting on Vercel |
| Styling | **Tailwind CSS** + **Lucide** icons | Clean, responsive design that also works on tablets |
| Database | **PostgreSQL** (hosted on **Neon**) | Reliable and free to start with |
| Database access | **Prisma** | Type-safe queries; the tables are defined in `prisma/schema.prisma` |
| Login & security | JWT cookie, bcrypt passwords, Zod validation | Standard, secure approach |
| Charts / tests | Recharts / Vitest | Dashboard graphs and automated checks |
| Hosting | **Vercel** (app) + **Neon** (database) | Free tiers, automatic HTTPS, deploys whenever code is pushed |

**Code:** https://github.com/bscs2412254/duk-admin (private)

---

## 3. How it works

```
 Staff browser  ──HTTPS──►  Vercel (Next.js app)  ──►  Neon (PostgreSQL database)
   pages, forms               login check, rules,        patients, records, bills,
   reminder pop-up            validation, audit log      appointments, users, files
```

- Every request is checked: is the user logged in, and does their role allow this action?
- Every add, edit and delete is written to the **audit log**.
- **Reminders:** every open tab asks the server once a minute, "Is any appointment reminder due?" If one is, it shows a pop-up with **Acknowledge**, **Snooze 15 min** or **Open patient**. Today's appointments are also always listed on the dashboard.
- Uploaded files (reports, receipts, up to 2 MB) are stored inside the database.

### Roles

| Role | Can do |
|---|---|
| **Admin** | Everything: delete, manage users, audit log, backup, import |
| **Staff** | Add and edit all records (cannot delete or use the admin pages) |
| **Viewer** | Read-only (e.g. volunteers, visiting doctors) |

### Security rules

- An account locks for 15 minutes after 5 wrong passwords.
- Users are logged out automatically after 15 minutes of inactivity.
- New users must change their password at first login.

---

## 4. How to use it (day to day)

1. **Log in** with your username or email.
2. **Dashboard:** today's appointments, missed visits, medicine alerts and this month's bills.
3. **Add a patient:** Patients → *Add patient*. The ID is created automatically.
4. **Open a patient** to see their tabs: Overview, Medical record, Medicines, Appointments, BMI, Bills, Documents. Add entries from each tab.
5. **Book an appointment:** choose the patient, doctor, date and time. Reminders are set automatically (1 day and 2 hours before).
6. **After a visit:** mark the appointment *Completed* (add notes), *Missed*, or *Rescheduled* (this books the next one).
7. **Find anyone fast:** search by name, Patient ID or guardian phone; sort and filter lists.
8. **Print:** Patient → *Print summary* → *Save as PDF*.
9. **Admin only:** Users (add staff, reset passwords), Audit log, Import (old register via CSV), Backup.

**Demo logins** (created by the seed. Change or disable them before real use):

| Role | Username | Password |
|---|---|---|
| Admin | `admin` | `Admin@123` (must be changed at first login) |
| Staff | `staff` | `Staff@123` |
| Viewer | `viewer` | `Viewer@123` |

---

## 5. The database

- **Where:** a PostgreSQL database on **Neon** (neon.tech). The app finds it through the `DATABASE_URL` setting.
- **Tables:** users, patients, doctors, medical_records, medicines, bills, bmi_records, appointments, appointment_reminders, attachments, audit_logs.
- **Creating and updating the tables:** this happens automatically on every Vercel deploy (`prisma migrate deploy`). The table design lives in `prisma/schema.prisma`, and each change is stored as a migration in `prisma/migrations/`.
- **Demo data:** `npm run db:seed` adds the login accounts plus about 30 **fake** patients. `SEED_RESET=1 npm run db:seed` **wipes everything** and starts again, so never run that on the real database.
- **Backups:**
  - Admin → **Backup** → download the full backup (JSON) and CSV files. **Do this weekly** and keep copies on an encrypted USB drive and in one other safe place.
  - Neon also keeps a short restore history (point-in-time restore) in its dashboard.

### Settings (environment variables)

| Name | What it is |
|---|---|
| `DATABASE_URL` | The Neon connection string (keep it secret) |
| `AUTH_SECRET` | A long random string used to secure logins (keep it secret; changing it logs everyone out) |
| `SESSION_IDLE_MINUTES` | Optional. Minutes of inactivity before logout (default 15) |
| `NEXT_PUBLIC_APP_TIMEZONE` | Optional. Default `Asia/Karachi` |

Locally these live in a `.env` file, which is **never** uploaded to GitHub. On Vercel they go under Project → Settings → Environment Variables.

---

## 6. How it is deployed (current setup)

1. The code is on GitHub (`main` branch).
2. **Vercel** is connected to the GitHub repository. Every `git push` automatically rebuilds and redeploys the site.
3. **Neon** hosts the database. Its connection string is saved in Vercel as `DATABASE_URL`.
4. The login accounts were created once with `npm run db:seed`.

**To make a change:** edit the code, then run `git add -A`, `git commit -m "what changed"` and `git push`. The site updates in about 2 minutes.

**To run it on a laptop:** run `npm install`, create a `.env` file (copy `.env.example`), then `npm run dev` and open http://localhost:3000.

---

## 7. Handing it over to the NGO

The goal is for the **Centre to own everything**, so it does not depend on a student's personal account after the course ends.

### Step 1: Get approval first
This setup stores patient data **in the cloud** (Vercel and Neon servers). The Centre's management must agree to this **in writing** before any real patient information is entered. Until then, use only the fake demo data.

### Step 2: Create the Centre's own accounts
Use a Centre email address (e.g. `it@darulkhushnud.org`), not a personal one, for:
- **GitHub:** transfer the repository (Settings → *Transfer ownership*), or add the Centre as owner.
- **Neon:** create a new project under the Centre's account (choose the Singapore or Mumbai region).
- **Vercel:** import the repository under the Centre's account.

### Step 3: Fresh, clean setup for real use
1. In the Centre's Vercel project, set a **new** `DATABASE_URL` (the Centre's Neon database) and a **new** `AUTH_SECRET`.
2. Deploy, then run `npm run db:seed` once **on an empty database**.
3. Log in as `admin` and set a strong password.
4. **Deactivate or delete** the demo `staff` and `viewer` accounts (Users page).
5. Create a personal account for each real staff member, with the lowest role they need.
6. Import the paper register with Admin → **Import** (download the template, fill it in, check it, then import).
7. Delete the old student-run database and deployment.

### Step 4: Running costs
- Neon's free tier (0.5 GB) is plenty for a few hundred patients with records and small attachments.
- **Vercel's free "Hobby" plan is meant for personal, non-commercial use.** For an organisation, check Vercel's current terms; the **Pro** plan may be needed. Alternatives that also run Next.js and Postgres are Render and Railway.
- Another option: run it on the Centre's own PC with a local PostgreSQL install (`npm run build` then `npm start`). That keeps data in the building, but backups and uptime become the Centre's job.

### Step 5: Handover checklist
- [ ] Written approval for cloud hosting
- [ ] GitHub, Vercel and Neon owned by Centre accounts
- [ ] New `AUTH_SECRET`, new database, demo accounts disabled
- [ ] Every staff member has their own login (no shared passwords)
- [ ] One person is named as the responsible "Admin"
- [ ] Weekly backup routine agreed (who, where it is stored)
- [ ] Short training session given to staff (using section 4 of this guide)
- [ ] Contact person for technical help or future changes written down

---

*Built for the community service course project. All demo data is fictional.*
