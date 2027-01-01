// `bun run db:seed:testing`: data uji tambahan di atas `bun run db:seed`.
// Menambah 100 siswa (dibagi rata ke kelas yang sudah ada), 10 orang tua (masing-masing 1-2 anak, siswa lainnya
// sengaja tanpa orang tua), 10 guru, dan beberapa mata pelajaran SMK yang relevan. Tiap kelas dipastikan punya
// minimal 4 mata pelajaran di jadwal semester berjalan, sehingga tiap siswa punya 3-4 pelajaran atau lebih.
// Aman dijalankan ulang: akun dan data yang sudah ada dilewati. Password HANYA untuk development.
import argon2 from "argon2";
import { subjectNameKey } from "#lib/academic.js";
import type { SubjectGroup } from "#lib/enums.js";
import { db } from "#lib/server/db.js";
import * as schema from "#lib/server/schema.js";
import { hhmmToMinutes, zonedParts } from "#lib/time.js";

const DEV_PASSWORD = "password123";
const TIMEZONE = process.env.APP_TIMEZONE || "Asia/Jakarta";
const STUDENT_COUNT = 100;
const MIN_SUBJECTS_PER_CLASS = 4;

const time = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00Z`);
const date = (yyyymmdd: string) => new Date(`${yyyymmdd}T00:00:00Z`);

const SUBJECTS: { name: string; code: string; group: SubjectGroup }[] = [
  { name: "Matematika", code: "MTK", group: "UMUM" },
  { name: "Bahasa Indonesia", code: "BIN", group: "UMUM" },
  { name: "Bahasa Inggris", code: "BIG", group: "UMUM" },
  { name: "Informatika", code: "INF", group: "UMUM" },
  { name: "Projek Ilmu Pengetahuan Alam dan Sosial", code: "IPAS", group: "UMUM" },
  { name: "Dasar-dasar Program Keahlian", code: "DPK", group: "KEJURUAN" },
  { name: "Pemrograman Web", code: "PWEB", group: "KEJURUAN" },
  { name: "Basis Data", code: "BD", group: "KEJURUAN" },
  { name: "Desain Antarmuka dan Pengalaman Pengguna (UI/UX)", code: "UIUX", group: "KEJURUAN" },
  { name: "Keamanan Siber", code: "KSB", group: "KEJURUAN" },
  { name: "Komputasi Awan dan DevOps", code: "CLOUD", group: "KEJURUAN" },
  { name: "Administrasi Sistem Jaringan", code: "ASJ", group: "KEJURUAN" },
  { name: "Koding dan Kecerdasan Artifisial", code: "KKA", group: "KEJURUAN" },
  { name: "Desain Grafis dan Multimedia", code: "DGM", group: "KEJURUAN" },
  { name: "Kewirausahaan", code: "KWU", group: "UMUM" },
];

const TEACHERS: { name: string; gender: "L" | "P"; subjects: string[] }[] = [
  { name: "Budi Hartono, S.Pd.", gender: "L", subjects: ["Matematika", "Informatika"] },
  { name: "Siti Nurhaliza, S.Pd.", gender: "P", subjects: ["Bahasa Indonesia", "Kewirausahaan"] },
  { name: "Agus Salim, S.Pd.", gender: "L", subjects: ["Bahasa Inggris", "Projek Ilmu Pengetahuan Alam dan Sosial"] },
  {
    name: "Dewi Anggraeni, S.Kom.",
    gender: "P",
    subjects: ["Desain Antarmuka dan Pengalaman Pengguna (UI/UX)", "Desain Grafis dan Multimedia"],
  },
  { name: "Rudi Hermawan, S.T.", gender: "L", subjects: ["Administrasi Sistem Jaringan", "Komputasi Awan dan DevOps"] },
  { name: "Lina Marlina, S.Kom.", gender: "P", subjects: ["Pemrograman Web", "Dasar-dasar Program Keahlian"] },
  { name: "Hendra Kusuma, S.Kom.", gender: "L", subjects: ["Keamanan Siber", "Administrasi Sistem Jaringan"] },
  { name: "Mega Puspitasari, S.Kom.", gender: "P", subjects: ["Basis Data", "Koding dan Kecerdasan Artifisial"] },
  { name: "Yusuf Maulana, S.Kom.", gender: "L", subjects: ["Pemrograman Web", "Koding dan Kecerdasan Artifisial"] },
  { name: "Ratna Sari, S.Pd.", gender: "P", subjects: ["Matematika", "Dasar-dasar Program Keahlian"] },
];

const MALE = [
  "Andi",
  "Bagus",
  "Rafi",
  "Yoga",
  "Fikri",
  "Arif",
  "Ilham",
  "Galih",
  "Reza",
  "Aditya",
  "Bayu",
  "Dafa",
  "Eko",
  "Farhan",
  "Gilang",
];
const FEMALE = [
  "Ayu",
  "Bunga",
  "Citra",
  "Dinda",
  "Elsa",
  "Fitri",
  "Gita",
  "Hana",
  "Indah",
  "Jihan",
  "Kirana",
  "Laras",
  "Maya",
  "Nabila",
  "Putri",
];
const FAMILY = [
  "Saputra",
  "Hidayat",
  "Kurniawan",
  "Pratama",
  "Setiawan",
  "Nugroho",
  "Wibowo",
  "Permana",
  "Ramadhan",
  "Firmansyah",
  "Gunawan",
  "Hakim",
  "Irawan",
  "Maulana",
  "Santoso",
  "Utomo",
];

/** Slot jam pelajaran yang dicoba untuk menambah jadwal. */
const SLOTS = [
  ["08:00", "09:30"],
  ["09:45", "11:15"],
  ["12:30", "14:00"],
  ["14:00", "15:15"],
] as const;

async function main() {
  const passwordHash = await argon2.hash(DEV_PASSWORD);
  const today = zonedParts(new Date(), TIMEZONE).date;
  const semester = await db.query.semesters.findFirst({
    where: { startDate: { lte: date(today) }, endDate: { gte: date(today) } },
    with: { academicYear: true },
  });
  if (!semester) throw new Error("Semester berjalan belum ada. Jalankan bun run db:seed dulu.");
  const year = semester.academicYear;
  const startYear = Number(year.name.slice(0, 4));

  const summary = await db.transaction(async (tx) => {
    // ---------- Mata pelajaran ----------
    const subjectIds = new Map<string, number>();
    for (const s of await tx.query.subjects.findMany()) subjectIds.set(s.nameKey, s.id);
    let newSubjects = 0;
    for (const s of SUBJECTS) {
      if (subjectIds.has(subjectNameKey(s.name))) continue;
      const [row] = await tx
        .insert(schema.subjects)
        .values({ ...s, nameKey: subjectNameKey(s.name) })
        .returning();
      subjectIds.set(row.nameKey, row.id);
      newSubjects++;
    }
    const subjectId = (name: string) => subjectIds.get(subjectNameKey(name))!;

    // ---------- Guru ----------
    const teacherSubjects = new Map<number, string[]>();
    let newTeachers = 0;
    for (const [i, t] of TEACHERS.entries()) {
      const username = `gurutes${i + 1}`;
      let user = await tx.query.users.findFirst({ where: { username } });
      if (!user) {
        [user] = await tx.insert(schema.users).values({ username, role: "TEACHER", passwordHash }).returning();
      }
      let teacher = await tx.query.teachers.findFirst({ where: { userId: user.id } });
      if (!teacher) {
        const nip = `1990${String(i + 1).padStart(2, "0")}15202501${t.gender === "L" ? 1 : 2}${String(900 + i + 1)}`;
        [teacher] = await tx.insert(schema.teachers).values({ userId: user.id, nip, name: t.name }).returning();
        newTeachers++;
      }
      teacherSubjects.set(teacher.id, t.subjects);
    }

    // ---------- Orang tua ----------
    // 10 orang tua: 1 atau 2 anak (selang-seling), jadi 15 siswa punya orang tua dan 85 lainnya tidak.
    const parentIds: number[] = [];
    let newParents = 0;
    for (let i = 1; i <= 10; i++) {
      const username = `ortutes${i}`;
      let user = await tx.query.users.findFirst({ where: { username } });
      if (!user) {
        [user] = await tx.insert(schema.users).values({ username, role: "PARENT", passwordHash }).returning();
      }
      let parent = await tx.query.parents.findFirst({ where: { userId: user.id } });
      if (!parent) {
        const name = `${i % 2 ? MALE[i] : FEMALE[i]} ${FAMILY[i]}`;
        [parent] = await tx.insert(schema.parents).values({ userId: user.id, name }).returning();
        newParents++;
      }
      parentIds.push(parent.id);
    }
    // Daftar induk untuk siswa ke-0..14: orang tua 1 anak 1, 2 anak, 1 anak, 2 anak, dst.
    const parentOfStudent: number[] = [];
    parentIds.forEach((id, i) => {
      for (let k = 0; k < (i % 2 ? 2 : 1); k++) parentOfStudent.push(id);
    });

    // ---------- Siswa ----------
    const classes = await tx.query.classes.findMany({ where: { academicYearId: year.id }, orderBy: { name: "asc" } });
    if (!classes.length) throw new Error("Belum ada kelas di tahun ajaran berjalan. Jalankan bun run db:seed dulu.");
    const usedNis = new Set((await tx.query.students.findMany({ columns: { nis: true } })).map((s) => s.nis));
    let newStudents = 0;
    for (let n = 0; n < STUDENT_COUNT; n++) {
      const c = classes[n % classes.length];
      const entryYear = startYear - (c.grade - 10);
      const nis = `${entryYear}9${String(n + 1).padStart(3, "0")}`;
      if (usedNis.has(nis)) continue;
      const gender = n % 2 ? "P" : "L";
      const name = `${(gender === "L" ? MALE : FEMALE)[(n * 7) % 15]} ${FAMILY[(n * 5) % FAMILY.length]}`;
      const [su] = await tx.insert(schema.users).values({ username: nis, role: "STUDENT", passwordHash }).returning();
      const [student] = await tx
        .insert(schema.students)
        .values({ userId: su.id, nis, name, gender, entryYear, parentId: parentOfStudent[n] ?? null })
        .returning();
      await tx.insert(schema.classEnrollments).values({ studentId: student.id, classId: c.id, joinedAt: year.startDate });
      newStudents++;
    }

    // ---------- Jadwal: tiap kelas minimal 4 mata pelajaran ----------
    const schedules = await tx.query.schedules.findMany({ where: { semesterId: semester.id, isActive: true } });
    const busy = new Set<string>();
    const mark = (key: string, day: number, start: number, end: number) => {
      for (let m = start; m < end; m += 5) busy.add(`${key}|${day}|${m}`);
    };
    const isFree = (key: string, day: number, start: number, end: number) => {
      for (let m = start; m < end; m += 5) if (busy.has(`${key}|${day}|${m}`)) return false;
      return true;
    };
    for (const s of schedules) {
      const start = s.startTime.getUTCHours() * 60 + s.startTime.getUTCMinutes();
      const end = s.endTime.getUTCHours() * 60 + s.endTime.getUTCMinutes();
      mark(`c${s.classId}`, s.day, start, end);
      mark(`t${s.teacherId}`, s.day, start, end);
    }
    let newSchedules = 0;
    for (const c of classes) {
      const have = new Set(schedules.filter((s) => s.classId === c.id).map((s) => s.subjectId));
      for (const [teacherId, names] of teacherSubjects) {
        for (const name of names) {
          if (have.size >= MIN_SUBJECTS_PER_CLASS) break;
          const sid = subjectId(name);
          if (have.has(sid)) continue;
          const slot = [1, 2, 3, 4, 5]
            .flatMap((day) => SLOTS.map(([a, b]) => ({ day, a, b })))
            .find(({ day, a, b }) => {
              const start = hhmmToMinutes(a);
              const end = hhmmToMinutes(b);
              return isFree(`c${c.id}`, day, start, end) && isFree(`t${teacherId}`, day, start, end);
            });
          if (!slot) continue;
          await tx.insert(schema.schedules).values({
            semesterId: semester.id,
            teacherId,
            classId: c.id,
            subjectId: sid,
            day: slot.day,
            startTime: time(slot.a),
            endTime: time(slot.b),
          });
          mark(`c${c.id}`, slot.day, hhmmToMinutes(slot.a), hhmmToMinutes(slot.b));
          mark(`t${teacherId}`, slot.day, hhmmToMinutes(slot.a), hhmmToMinutes(slot.b));
          have.add(sid);
          newSchedules++;
        }
      }
    }
    return { newSubjects, newTeachers, newParents, newStudents, newSchedules, classes: classes.length };
  });

  console.log("Data uji ditambahkan:", summary);
  console.log(`Login: siswa = NIS (contoh 20269001), gurutes1..10, ortutes1..10. Password: ${DEV_PASSWORD}`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
