/**
 * Seed script: default accounts + realistic DUMMY data (no real patient information).
 *
 *   npx prisma db seed                    # first run: creates users + sample data
 *   SEED_RESET=1 npx prisma db seed       # wipe everything and re-seed
 *
 * Re-running without SEED_RESET keeps existing data and only makes sure the default users exist.
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Gender } from "../src/generated/prisma/client";
import { assessBmi } from "../src/lib/bmi";
import { parseDateTime, toDateTimeInput, todayDateOnly } from "../src/lib/dates";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

// Deterministic pseudo-random numbers so every seed produces the same demo data.
let state = 20261208;
function rand() {
  state = (state * 1664525 + 1013904223) % 4294967296;
  return state / 4294967296;
}
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const DAY = 86_400_000;

const today = todayDateOnly();
const daysAgo = (n: number) => new Date(today.getTime() - n * DAY);
const dateStr = (d: Date) => d.toISOString().slice(0, 10);
/** A local (Asia/Karachi) date-time `days` from today at hh:mm. */
const localAt = (days: number, hh: number, mm = 0) =>
  parseDateTime(`${dateStr(new Date(today.getTime() + days * DAY))}T${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`);
const phone = () => `03${between(0, 4)}${between(0, 9)}-${between(1000000, 9999999)}`;

export const DEFAULT_USERS = [
  { username: "admin", email: "admin@darulkhushnud.org", fullName: "Centre Administrator", role: "ADMIN", password: "Admin@123", mustChange: process.env.SEED_ADMIN_MUST_CHANGE !== "false" },
  { username: "staff", email: "staff@darulkhushnud.org", fullName: "Nadia Staff", role: "STAFF", password: "Staff@123", mustChange: false },
  { username: "viewer", email: "viewer@darulkhushnud.org", fullName: "Volunteer Viewer", role: "VIEWER", password: "Viewer@123", mustChange: false },
] as const;

const DOCTORS = [
  { name: "Dr. Ayesha Siddiqui", specialty: "Neurologist", hospital: "Mayo Hospital, Lahore", phone: "042-99211100" },
  { name: "Dr. Kamran Malik", specialty: "Paediatrician", hospital: "Children's Hospital, Lahore", phone: "042-99230501" },
  { name: "Dr. Farah Naz", specialty: "Psychiatrist", hospital: "Services Hospital, Lahore", phone: "042-99203402" },
  { name: "Dr. Usman Tariq", specialty: "General Physician", hospital: "Shalamar Hospital, Lahore", phone: "042-36848101" },
  { name: "Dr. Sana Javed", specialty: "Dentist", hospital: "de'Montmorency College of Dentistry", phone: "042-99231200" },
  { name: "Dr. Bilal Ahmed", specialty: "Orthopaedic Surgeon", hospital: "Jinnah Hospital, Lahore", phone: "042-99231400" },
];

const FIRST_M = ["Ali", "Hamza", "Usman", "Bilal", "Zain", "Saad", "Hassan", "Ahmed", "Fahad", "Imran", "Danish", "Rehan", "Talha", "Waleed", "Omer"];
const FIRST_F = ["Ayesha", "Fatima", "Zainab", "Maryam", "Hira", "Sana", "Iqra", "Amna", "Khadija", "Rabia", "Mahnoor", "Noor", "Areeba", "Laiba", "Hafsa"];
const LAST = ["Khan", "Ahmed", "Malik", "Butt", "Sheikh", "Qureshi", "Chaudhry", "Raza", "Hussain", "Iqbal", "Siddiqui", "Mirza", "Javed", "Abbasi", "Rana"];
const GUARDIAN_FIRST = ["Muhammad Aslam", "Tariq Mehmood", "Shahid Iqbal", "Nasreen Bibi", "Rubina Akhtar", "Khalid Hussain", "Parveen Kausar", "Abdul Rashid", "Zahid Ali", "Shazia Perveen"];
const AREAS = ["Model Town", "Johar Town", "Gulberg III", "Iqbal Town", "Samanabad", "Township", "Shadman", "Garden Town", "Wapda Town", "Faisal Town", "Cantt", "Ichhra"];
const CONDITIONS = ["Down syndrome", "Autism spectrum disorder", "Cerebral palsy", "Intellectual disability", "Epilepsy", "Global developmental delay", "Multiple disabilities"];
const ALLERGIES = [null, null, null, null, "Penicillin", "Peanuts", "Dust and pollen", "Sulfa drugs", "Eggs"];

const MEDS_BY_CONDITION: Record<string, { name: string; dose: string; frequency: string }[]> = {
  Epilepsy: [
    { name: "Sodium valproate 200 mg", dose: "1 tablet", frequency: "Twice daily" },
    { name: "Levetiracetam 250 mg", dose: "1 tablet", frequency: "Twice daily" },
    { name: "Carbamazepine 200 mg", dose: "1 tablet", frequency: "Twice daily" },
  ],
  "Cerebral palsy": [
    { name: "Baclofen 10 mg", dose: "1 tablet", frequency: "Three times daily" },
    { name: "Calcium + Vitamin D", dose: "1 tablet", frequency: "Once daily" },
  ],
  "Autism spectrum disorder": [
    { name: "Risperidone 0.5 mg", dose: "1 tablet", frequency: "At bedtime" },
    { name: "Melatonin 3 mg", dose: "1 tablet", frequency: "At bedtime" },
  ],
  "Down syndrome": [
    { name: "Levothyroxine 50 mcg", dose: "1 tablet", frequency: "Once daily (empty stomach)" },
    { name: "Multivitamin syrup", dose: "5 ml", frequency: "Once daily" },
  ],
  default: [
    { name: "Multivitamin syrup", dose: "5 ml", frequency: "Once daily" },
    { name: "Iron supplement", dose: "1 tablet", frequency: "Once daily" },
    { name: "Omeprazole 20 mg", dose: "1 capsule", frequency: "Once daily before breakfast" },
  ],
};
const SHORT_COURSES = [
  { name: "Amoxicillin 250 mg", dose: "5 ml", frequency: "Three times daily" },
  { name: "Paracetamol 500 mg", dose: "1 tablet", frequency: "As needed" },
  { name: "Cetirizine 10 mg", dose: "1 tablet", frequency: "Once daily" },
  { name: "ORS sachet", dose: "1 sachet in 1 L water", frequency: "As needed" },
];
const VISITS = [
  { diagnosis: "Routine follow-up", symptoms: "No new concerns reported by staff.", treatment: "Continue current medicines." },
  { diagnosis: "Seizure review", symptoms: "Two short seizures reported this month.", treatment: "Dose adjusted; seizure diary to be maintained.", tests: "EEG" },
  { diagnosis: "Upper respiratory infection", symptoms: "Cough, runny nose, mild fever for 3 days.", treatment: "Antibiotic course for 5 days, fluids.", tests: "CBC" },
  { diagnosis: "Dental check-up", symptoms: "Gum swelling on lower jaw.", treatment: "Scaling done; soft brush recommended." },
  { diagnosis: "Behavioural review", symptoms: "Increased irritability at night; poor sleep.", treatment: "Sleep routine plan; melatonin started." },
  { diagnosis: "Thyroid follow-up", symptoms: "Fatigue reported.", treatment: "Levothyroxine continued.", tests: "TSH, T4" },
  { diagnosis: "Physiotherapy assessment", symptoms: "Stiffness in lower limbs.", treatment: "Daily stretching programme; splints reviewed." },
  { diagnosis: "Skin rash", symptoms: "Itchy rash on arms.", treatment: "Antihistamine and moisturiser.", tests: "" },
];
const BILL_ITEMS = [
  { description: "Consultation fee", category: "DOCTOR_FEE", min: 1500, max: 4000 },
  { description: "Blood tests (CBC, LFT)", category: "LAB_TEST", min: 1200, max: 3500 },
  { description: "Monthly medicines", category: "MEDICINE", min: 800, max: 6000 },
  { description: "EEG", category: "LAB_TEST", min: 3500, max: 6000 },
  { description: "Physiotherapy sessions", category: "THERAPY", min: 2000, max: 5000 },
  { description: "Dental treatment", category: "DOCTOR_FEE", min: 1500, max: 7000 },
  { description: "Emergency visit", category: "HOSPITAL", min: 3000, max: 12000 },
] as const;

async function upsertUsers() {
  for (const u of DEFAULT_USERS) {
    const existing = await db.user.findUnique({ where: { username: u.username } });
    if (existing && process.env.SEED_RESET_PASSWORDS !== "1") continue;
    const passwordHash = await bcrypt.hash(u.password, 12);
    await db.user.upsert({
      where: { username: u.username },
      create: { username: u.username, email: u.email, fullName: u.fullName, role: u.role, passwordHash, mustChangePassword: u.mustChange },
      update: { passwordHash, mustChangePassword: u.mustChange, failedAttempts: 0, lockedUntil: null, active: true },
    });
  }
}

async function wipe() {
  await db.$transaction([
    db.auditLog.deleteMany(),
    db.appointmentReminder.deleteMany(),
    db.attachment.deleteMany(),
    db.appointment.deleteMany(),
    db.medicalRecord.deleteMany(),
    db.medicine.deleteMany(),
    db.bill.deleteMany(),
    db.bmiRecord.deleteMany(),
    db.patient.deleteMany(),
    db.doctor.deleteMany(),
    db.user.deleteMany(),
  ]);
  await db.$executeRawUnsafe(`ALTER SEQUENCE "patients_seq_seq" RESTART WITH 1`);
}

/** Approximate growth: typical height (cm) for age, plus individual variation. */
function typicalHeight(ageYears: number, sex: Gender) {
  if (ageYears >= 18) return sex === "MALE" ? 168 : 155;
  const base = 76 + ageYears * 6.2;
  return Math.min(base, sex === "MALE" ? 168 : 155);
}

async function seedData() {
  const admin = await db.user.findUniqueOrThrow({ where: { username: "admin" } });
  const staff = await db.user.findUniqueOrThrow({ where: { username: "staff" } });
  const doctors = await Promise.all(DOCTORS.map((d) => db.doctor.create({ data: d })));
  const docBySpecialty = (s: string) => doctors.find((d) => d.specialty === s) ?? doctors[3];

  const PATIENTS = 30;
  let appointmentCount = 0;
  for (let i = 0; i < PATIENTS; i++) {
    const gender: Gender = i % 2 === 0 ? "MALE" : "FEMALE";
    const first = gender === "MALE" ? FIRST_M[i % FIRST_M.length] : FIRST_F[i % FIRST_F.length];
    const last = LAST[(i * 7) % LAST.length];
    const condition = CONDITIONS[i % CONDITIONS.length];
    // Mix of children (6-17) and adults (18-45)
    const ageYears = i % 3 === 0 ? between(18, 45) : between(6, 17);
    const dob = daysAgo(ageYears * 365 + between(0, 360));
    const admissionDate = daysAgo(between(120, Math.min(ageYears * 365 - 365 * 3, 3000)));
    const guardian = `${pick(GUARDIAN_FIRST)} ${last}`;

    const patient = await db.patient.create({
      data: {
        patientCode: `DK-${String(i + 1).padStart(4, "0")}`,
        fullName: `${first} ${last}`,
        dob,
        gender,
        admissionDate,
        guardianName: guardian,
        guardianPhone: phone().replace("-", ""),
        address: `House ${between(1, 250)}, Street ${between(1, 30)}, ${pick(AREAS)}, Lahore`,
        emergencyContactName: rand() > 0.3 ? `${pick(GUARDIAN_FIRST)} ${last}` : null,
        emergencyContactPhone: rand() > 0.3 ? phone().replace("-", "") : null,
        conditionCategory: condition,
        bloodGroup: pick(["A+", "B+", "O+", "AB+", "A-", "B-", "O-", null]),
        allergies: pick(ALLERGIES),
        notes: i % 4 === 0 ? "Needs assistance with feeding. Responds well to music therapy." : i % 5 === 0 ? "Wheelchair user. Ground-floor room." : null,
        status: i === PATIENTS - 1 ? "INACTIVE" : "ACTIVE",
      },
    });

    // ---- Medical records (2-5) ----
    const specialtyFor = condition === "Epilepsy" || condition === "Cerebral palsy" ? "Neurologist" : condition === "Autism spectrum disorder" ? "Psychiatrist" : ageYears < 18 ? "Paediatrician" : "General Physician";
    const nRecords = between(2, 5);
    for (let r = 0; r < nRecords; r++) {
      const visit = r === 0 ? { diagnosis: `${condition}: initial assessment`, symptoms: "Assessment on admission to the Centre.", treatment: "Care plan agreed with guardian." } : pick(VISITS);
      const doctor = r === 0 ? docBySpecialty(specialtyFor) : visit.diagnosis.startsWith("Dental") ? docBySpecialty("Dentist") : visit.diagnosis.startsWith("Seizure") ? docBySpecialty("Neurologist") : pick(doctors);
      await db.medicalRecord.create({
        data: {
          patientId: patient.id,
          recordDate: r === 0 ? admissionDate : daysAgo(between(5, 360)),
          doctorId: doctor.id,
          doctorName: doctor.name,
          hospital: doctor.hospital,
          diagnosis: visit.diagnosis,
          symptoms: visit.symptoms,
          treatment: visit.treatment,
          testsOrdered: "tests" in visit && visit.tests ? visit.tests : null,
          createdById: r % 2 ? staff.id : admin.id,
        },
      });
    }

    // ---- Medicines ----
    const longTerm = MEDS_BY_CONDITION[condition] ?? MEDS_BY_CONDITION.default;
    const nActive = between(1, Math.min(3, longTerm.length));
    for (let m = 0; m < nActive; m++) {
      const med = longTerm[m];
      const lowStockCase = i % 6 === 0 && m === 0;
      const endingSoonCase = i % 7 === 1 && m === 0;
      await db.medicine.create({
        data: {
          patientId: patient.id,
          ...med,
          startDate: daysAgo(between(30, 400)),
          endDate: endingSoonCase ? new Date(today.getTime() + between(1, 6) * DAY) : null,
          prescribedBy: docBySpecialty(specialtyFor).name,
          notes: m === 0 ? "Give after meals" : null,
          quantityInStock: lowStockCase ? 4 : between(20, 90),
          lowStockThreshold: 10,
        },
      });
    }
    const nPast = between(0, 2);
    for (let m = 0; m < nPast; m++) {
      const course = pick(SHORT_COURSES);
      const start = daysAgo(between(40, 300));
      await db.medicine.create({
        data: { patientId: patient.id, ...course, startDate: start, endDate: new Date(start.getTime() + between(3, 10) * DAY), prescribedBy: docBySpecialty("General Physician").name },
      });
    }

    // ---- BMI readings every ~2 months ----
    const nBmi = between(3, 8);
    const baseHeight = typicalHeight(ageYears, gender) + between(-8, 6);
    let weight = (baseHeight / 100) ** 2 * (ageYears < 18 ? between(14, 20) : between(19, 29));
    for (let b = nBmi - 1; b >= 0; b--) {
      const measuredOn = daysAgo(b * 60 + between(0, 10));
      const growth = ageYears < 18 ? b * 0.9 : 0;
      const heightCm = Math.round((baseHeight - growth) * 10) / 10;
      weight = Math.max(8, weight + (rand() - 0.45) * 1.6);
      const weightKg = Math.round(weight * 10) / 10;
      const result = assessBmi({ heightCm, weightKg, dob, sex: gender, measuredOn });
      await db.bmiRecord.create({
        data: { patientId: patient.id, measuredOn, heightCm, weightKg, bmi: result.bmi, method: result.method, category: result.category, zScore: result.zScore, percentile: result.percentile },
      });
    }

    // ---- Bills over the last 6 months ----
    const nBills = between(3, 8);
    for (let b = 0; b < nBills; b++) {
      const item = pick(BILL_ITEMS);
      const status = rand() > 0.82 ? pick(["UNPAID", "PARTIAL"] as const) : "PAID";
      await db.bill.create({
        data: {
          patientId: patient.id,
          billDate: daysAgo(between(0, 175)),
          description: item.description,
          category: item.category,
          amount: Math.round(between(item.min, item.max) / 50) * 50,
          paidBy: pick(["CENTRE", "CENTRE", "DONOR", "GUARDIAN"] as const),
          status,
        },
      });
    }

    // ---- Appointments: past (completed/missed) and upcoming ----
    const nPast2 = between(2, 4);
    for (let a = 0; a < nPast2; a++) {
      const doctor = a === 0 ? docBySpecialty(specialtyFor) : pick(doctors);
      const missed = rand() > 0.85;
      await db.appointment.create({
        data: {
          patientId: patient.id,
          doctorId: doctor.id,
          appointmentAt: localAt(-between(3, 170), between(9, 15), pick([0, 30])),
          location: doctor.hospital,
          reason: pick(["Routine follow-up", "Medication review", "Test results", "Dental check-up", "Specialist review"]),
          status: missed ? "MISSED" : "COMPLETED",
          visitNotes: missed ? "Transport not available; to be rebooked." : "Seen by doctor. Continue current plan.",
          remindBeforeMinutes: [1440, 120],
        },
      });
      appointmentCount++;
    }
    if (rand() > 0.3 && patient.status === "ACTIVE") {
      const doctor = docBySpecialty(specialtyFor);
      await db.appointment.create({
        data: {
          patientId: patient.id,
          doctorId: doctor.id,
          appointmentAt: localAt(between(2, 30), between(9, 15), pick([0, 30])),
          location: doctor.hospital,
          reason: pick(["3-monthly review", "Medication review", "Follow-up after tests", "Specialist consultation"]),
          remindBeforeMinutes: [1440, 120],
        },
      });
      appointmentCount++;
    }
  }

  // ---- Demo appointments that make the reminder pop-up appear right away ----
  const patients = await db.patient.findMany({ where: { status: "ACTIVE" }, orderBy: { seq: "asc" }, take: 6 });
  const now = new Date();
  const inMinutes = (m: number) => new Date(Math.ceil((now.getTime() + m * 60_000) / 300_000) * 300_000);
  const demo = [
    { p: patients[0], d: docBySpecialty("Neurologist"), at: inMinutes(90), reason: "Seizure medication review" },
    { p: patients[1], d: docBySpecialty("Paediatrician"), at: inMinutes(150), reason: "Growth and nutrition check" },
    { p: patients[2], d: docBySpecialty("Dentist"), at: localAt(1, 11, 0), reason: "Dental cleaning" },
    { p: patients[3], d: docBySpecialty("Psychiatrist"), at: localAt(3, 10, 30), reason: "Behavioural review" },
    // Earlier today, still "Scheduled": shows up in the missed / needs-update list
    { p: patients[4], d: docBySpecialty("General Physician"), at: new Date(now.getTime() - 5 * 3_600_000), reason: "Blood pressure check" },
  ];
  for (const x of demo) {
    if (!x.p) continue;
    await db.appointment.create({
      data: { patientId: x.p.id, doctorId: x.d.id, appointmentAt: x.at, location: x.d.hospital, reason: x.reason, remindBeforeMinutes: [1440, 120] },
    });
    appointmentCount++;
  }

  await db.auditLog.create({ data: { userId: admin.id, username: admin.username, action: "IMPORT", entity: "Seed", details: { patients: PATIENTS, appointments: appointmentCount, note: "Dummy demo data" } } });
  return { patients: PATIENTS, doctors: doctors.length, appointments: appointmentCount };
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  if (process.env.SEED_RESET === "1") {
    console.log("SEED_RESET=1: wiping all data…");
    await wipe();
  }
  await upsertUsers();
  const existing = await db.patient.count();
  if (existing > 0) {
    console.log(`Database already has ${existing} patients: sample data not added (use SEED_RESET=1 to start over).`);
  } else {
    const r = await seedData();
    console.log(`Seeded ${r.patients} patients, ${r.doctors} doctors, ${r.appointments} appointments (dummy data).`);
  }
  console.log("\nLogin accounts:");
  for (const u of DEFAULT_USERS) console.log(`  ${u.role.padEnd(6)}  ${u.email.padEnd(28)}  password: ${u.password}${u.mustChange ? "   (must change at first login)" : ""}`);
  console.log(`\nToday (Centre time): ${toDateTimeInput(new Date()).replace("T", " ")}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
