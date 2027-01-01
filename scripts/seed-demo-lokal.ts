// Data tambahan untuk demo/presentasi (tanggal 11 Januari 2027, hari Senin).
// File ini terpisah dari `seed.ts` supaya seed utama dan tes E2E tidak berubah.
// Jalankan: `npx tsx --env-file-if-exists=.env scripts/seed-demo.ts`
// Aman dijalankan ulang: data yang sudah ada tidak diubah. Hanya menambah data baru.
// Semua akun memakai password development yang sama dengan seed utama (HANYA untuk development).
import argon2 from "argon2";
import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { classNameFor, defaultYearDates, subjectNameKey } from "#lib/academic.js";
import type { Role, SubjectGroup } from "#lib/enums.js";
import { db } from "#lib/server/db.js";
import * as schema from "#lib/server/schema.js";
import { zonedParts } from "#lib/time.js";

const DEV_PASSWORD = "password123";
const TIMEZONE = process.env.APP_TIMEZONE || "Asia/Jakarta";

const time = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00Z`);
const date = (yyyymmdd: string) => new Date(`${yyyymmdd}T00:00:00Z`);

async function findOrCreate<T>(find: () => Promise<T | undefined>, create: () => Promise<T[]>): Promise<T> {
  return (await find()) ?? (await create())[0];
}

function upsertUser(username: string, role: Role, passwordHash: string) {
  return findOrCreate(
    () => db.query.users.findFirst({ where: { username } }),
    () => db.insert(schema.users).values({ username, role, passwordHash }).returning(),
  );
}

async function main() {
  const passwordHash = await argon2.hash(DEV_PASSWORD);

  // Tahun ajaran dan semester yang memuat hari ini (logika sama dengan seed.ts)
  const today = zonedParts(new Date(), TIMEZONE).date;
  const [year, month] = today.split("-").map(Number);
  const d = defaultYearDates(month >= 7 ? year : year - 1);
  const academicYear = await findOrCreate(
    () => db.query.academicYears.findFirst({ where: { name: d.name } }),
    () =>
      db
        .insert(schema.academicYears)
        .values({ name: d.name, startDate: date(d.startDate), endDate: date(d.endDate) })
        .returning(),
  );
  const semesters = [];
  for (const s of d.semesters) {
    semesters.push(
      await findOrCreate(
        () => db.query.semesters.findFirst({ where: { academicYearId: academicYear.id, number: s.number } }),
        () =>
          db
            .insert(schema.semesters)
            .values({ academicYearId: academicYear.id, number: s.number, startDate: date(s.startDate), endDate: date(s.endDate) })
            .returning(),
      ),
    );
  }
  const currentSemester = semesters.find((s) => s.startDate <= date(today) && s.endDate >= date(today)) ?? semesters[0];

  // Jurusan
  const majors = new Map<string, number>();
  for (const m of [
    { code: "RPL", name: "Rekayasa Perangkat Lunak" },
    { code: "TKJ", name: "Teknik Komputer dan Jaringan" },
  ]) {
    const major = await findOrCreate(
      () => db.query.majors.findFirst({ where: { code: m.code } }),
      () => db.insert(schema.majors).values(m).returning(),
    );
    majors.set(m.code, major.id);
  }

  // Kelas
  const classes = new Map<string, number>();
  for (const c of [
    { grade: 10, major: "RPL", section: 1 },
    { grade: 10, major: "TKJ", section: 1 },
    { grade: 11, major: "TKJ", section: 1 },
    { grade: 12, major: "RPL", section: 1 },
    { grade: 12, major: "TKJ", section: 1 },
  ]) {
    const name = classNameFor(c.grade, c.major, c.section);
    const row = await findOrCreate(
      () => db.query.classes.findFirst({ where: { academicYearId: academicYear.id, name } }),
      () =>
        db
          .insert(schema.classes)
          .values({ academicYearId: academicYear.id, grade: c.grade, majorId: majors.get(c.major)!, section: c.section, name })
          .returning(),
    );
    classes.set(name, row.id);
  }

  // Mata pelajaran
  const subjects = new Map<string, number>();
  const subjectList: { name: string; code: string; group: SubjectGroup }[] = [
    { name: "Bahasa Indonesia", code: "BIND", group: "UMUM" },
    { name: "Matematika", code: "MTK", group: "UMUM" },
    { name: "Administrasi Sistem Jaringan", code: "ASJ", group: "KEJURUAN" },
  ];
  for (const s of subjectList) {
    const nameKey = subjectNameKey(s.name);
    const row = await findOrCreate(
      () => db.query.subjects.findFirst({ where: { nameKey } }),
      () =>
        db
          .insert(schema.subjects)
          .values({ ...s, nameKey })
          .returning(),
    );
    subjects.set(s.name, row.id);
  }

  // Guru, jadwal (hari: 1 = Senin ... 5 = Jumat), dan wali kelas
  const teachers = [
    {
      username: "guru3",
      nip: "198203152008011004",
      name: "Hendra Gunawan",
      homeroom: "XI TKJ 1",
      schedules: [
        { className: "XI TKJ 1", subject: "Matematika", day: 1, start: "08:30", end: "10:00" },
        { className: "X TKJ 1", subject: "Matematika", day: 2, start: "07:00", end: "08:30" },
        { className: "X RPL 1", subject: "Matematika", day: 4, start: "09:00", end: "10:30" },
      ],
    },
    {
      username: "guru4",
      nip: "199105202018032001",
      name: "Maya Sari",
      homeroom: "XII RPL 1",
      schedules: [
        { className: "X RPL 1", subject: "Bahasa Indonesia", day: 1, start: "07:00", end: "08:30" },
        { className: "XI TKJ 1", subject: "Bahasa Indonesia", day: 3, start: "07:00", end: "08:30" },
        { className: "XII RPL 1", subject: "Bahasa Indonesia", day: 5, start: "07:00", end: "08:30" },
      ],
    },
    {
      username: "guru5",
      nip: "198807102014011002",
      name: "Andi Prasetyo",
      homeroom: "XII TKJ 1",
      schedules: [
        { className: "XI TKJ 1", subject: "Administrasi Sistem Jaringan", day: 1, start: "07:00", end: "08:30" },
        { className: "XII TKJ 1", subject: "Administrasi Sistem Jaringan", day: 4, start: "07:00", end: "08:30" },
      ],
    },
  ];
  for (const t of teachers) {
    const user = await upsertUser(t.username, "TEACHER", passwordHash);
    const teacher = await findOrCreate(
      () => db.query.teachers.findFirst({ where: { userId: user.id } }),
      () => db.insert(schema.teachers).values({ userId: user.id, nip: t.nip, name: t.name }).returning(),
    );
    if ((await db.$count(schema.schedules, eq(schema.schedules.teacherId, teacher.id))) === 0) {
      await db.insert(schema.schedules).values(
        t.schedules.map((s) => ({
          semesterId: currentSemester.id,
          teacherId: teacher.id,
          classId: classes.get(s.className)!,
          subjectId: subjects.get(s.subject)!,
          day: s.day,
          startTime: time(s.start),
          endTime: time(s.end),
        })),
      );
    }
    await db
      .update(schema.classes)
      .set({ homeroomTeacherId: teacher.id })
      .where(and(eq(schema.classes.id, classes.get(t.homeroom)!), isNull(schema.classes.homeroomTeacherId)));
  }

  // Orang tua
  const parentIds: number[] = [];
  for (const p of [
    { username: "ortu3", name: "Slamet Riyadi" },
    { username: "ortu4", name: "Ratna Sari" },
    { username: "ortu5", name: "Bambang Hartono" },
  ]) {
    const user = await upsertUser(p.username, "PARENT", passwordHash);
    const parent = await findOrCreate(
      () => db.query.parents.findFirst({ where: { userId: user.id } }),
      () => db.insert(schema.parents).values({ userId: user.id, name: p.name }).returning(),
    );
    parentIds.push(parent.id);
  }

  // Siswa (username = NIS)
  const students = [
    {
      nis: "2025101",
      nisn: "0091234501",
      name: "Aditya Nugraha",
      gender: "L",
      className: "XI TKJ 1",
      entryYear: 2025,
      parent: 0,
    },
    { nis: "2025102", nisn: null, name: "Bunga Cahyani", gender: "P", className: "XI TKJ 1", entryYear: 2025, parent: 0 },
    { nis: "2025103", nisn: null, name: "Candra Kurniawan", gender: "L", className: "XI TKJ 1", entryYear: 2025, parent: null },
    { nis: "2025104", nisn: null, name: "Dinda Maharani", gender: "P", className: "XI TKJ 1", entryYear: 2025, parent: null },
    { nis: "2026101", nisn: "0101234501", name: "Eko Saputra", gender: "L", className: "X RPL 1", entryYear: 2026, parent: 1 },
    { nis: "2026102", nisn: null, name: "Farah Annisa", gender: "P", className: "X RPL 1", entryYear: 2026, parent: null },
    { nis: "2026103", nisn: null, name: "Gilang Ramadhan", gender: "L", className: "X RPL 1", entryYear: 2026, parent: null },
    { nis: "2026104", nisn: null, name: "Hana Pertiwi", gender: "P", className: "X TKJ 1", entryYear: 2026, parent: 1 },
    { nis: "2026105", nisn: null, name: "Irfan Hakim", gender: "L", className: "X TKJ 1", entryYear: 2026, parent: null },
    {
      nis: "2024101",
      nisn: "0071234501",
      name: "Jihan Safitri",
      gender: "P",
      className: "XII RPL 1",
      entryYear: 2024,
      parent: 2,
    },
    { nis: "2024102", nisn: null, name: "Kevin Aprilio", gender: "L", className: "XII RPL 1", entryYear: 2024, parent: null },
    { nis: "2024103", nisn: null, name: "Lestari Dewi", gender: "P", className: "XII TKJ 1", entryYear: 2024, parent: null },
  ] as const;
  for (const s of students) {
    const user = await upsertUser(s.nis, "STUDENT", passwordHash);
    const student = await findOrCreate(
      () => db.query.students.findFirst({ where: { userId: user.id } }),
      () =>
        db
          .insert(schema.students)
          .values({
            userId: user.id,
            nis: s.nis,
            nisn: s.nisn,
            name: s.name,
            gender: s.gender,
            entryYear: s.entryYear,
            parentId: s.parent === null ? null : parentIds[s.parent],
          })
          .returning(),
    );
    if ((await db.$count(schema.classEnrollments, eq(schema.classEnrollments.studentId, student.id))) === 0) {
      await db
        .insert(schema.classEnrollments)
        .values({ studentId: student.id, classId: classes.get(s.className)!, joinedAt: academicYear.startDate });
    }
  }

  // ======================================================================
  // Bagian 2: jadwal semester genap, kalender, riwayat absensi, izin/sakit, dan catatan BK
  // ======================================================================

  // Jadwal semester lain disalin dari semester berjalan, supaya demo tanggal 11 Januari (semester genap)
  // tetap punya jadwal untuk semua guru, termasuk guru1 dan guru2 dari seed utama.
  const baseSchedules = await db.query.schedules.findMany({ where: { semesterId: currentSemester.id } });
  const otherSemester = semesters.find((s) => s.id !== currentSemester.id);
  if (otherSemester) {
    for (const s of baseSchedules) {
      const exists = await db.query.schedules.findFirst({
        where: { semesterId: otherSemester.id, teacherId: s.teacherId, classId: s.classId, subjectId: s.subjectId, day: s.day },
      });
      if (!exists) {
        await db.insert(schema.schedules).values({
          semesterId: otherSemester.id,
          teacherId: s.teacherId,
          classId: s.classId,
          subjectId: s.subjectId,
          day: s.day,
          startTime: s.startTime,
          endTime: s.endTime,
        });
      }
    }
  }

  // Kalender sekolah
  const calendar = [
    { name: "Libur Natal", type: "LIBUR", dateFrom: "2026-12-25", dateTo: "2026-12-25" },
    { name: "Class Meeting Akhir Semester", type: "KEGIATAN", dateFrom: "2026-12-22", dateTo: "2026-12-23" },
    { name: "Libur Tahun Baru", type: "LIBUR", dateFrom: "2027-01-01", dateTo: "2027-01-01" },
  ] as const;
  const blockedDates = new Set<string>();
  for (const e of calendar) {
    await findOrCreate(
      () => db.query.schoolEvents.findFirst({ where: { name: e.name, dateFrom: { eq: date(e.dateFrom) } } }),
      () =>
        db
          .insert(schema.schoolEvents)
          .values({ name: e.name, type: e.type, dateFrom: date(e.dateFrom), dateTo: date(e.dateTo) })
          .returning(),
    );
    for (let t = date(e.dateFrom).getTime(); t <= date(e.dateTo).getTime(); t += 86_400_000) {
      blockedDates.add(new Date(t).toISOString().slice(0, 10));
    }
  }

  // Pengajuan izin/sakit/dispensasi
  type DemoLeave = {
    nis: string;
    type: "IZIN" | "SAKIT" | "DISPENSASI";
    from: string;
    to: string;
    reason: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    createdBy: "student" | string; // "student" atau username pembuat (dispensasi)
    reviewer?: string; // username
  };
  const leaves: DemoLeave[] = [
    {
      nis: "2024001",
      type: "SAKIT",
      from: "2026-12-07",
      to: "2026-12-08",
      reason: "Demam dan flu, istirahat di rumah sesuai anjuran dokter.",
      status: "APPROVED",
      createdBy: "student",
      reviewer: "guru1",
    },
    {
      nis: "2024002",
      type: "IZIN",
      from: "2026-12-15",
      to: "2026-12-15",
      reason: "Menghadiri acara keluarga di luar kota.",
      status: "APPROVED",
      createdBy: "student",
      reviewer: "guru2",
    },
    {
      nis: "2024006",
      type: "IZIN",
      from: "2026-12-10",
      to: "2026-12-10",
      reason: "Keperluan pribadi.",
      status: "REJECTED",
      createdBy: "student",
      reviewer: "guru2",
    },
    {
      nis: "2025102",
      type: "DISPENSASI",
      from: "2026-12-17",
      to: "2026-12-17",
      reason: "Mewakili sekolah pada lomba LKS tingkat kota.",
      status: "APPROVED",
      createdBy: "guru3",
      reviewer: "guru3",
    },
    {
      nis: "2026101",
      type: "SAKIT",
      from: "2026-12-14",
      to: "2026-12-15",
      reason: "Sakit perut, dirawat di rumah.",
      status: "APPROVED",
      createdBy: "student",
      reviewer: "admin",
    },
    {
      nis: "2024003",
      type: "IZIN",
      from: "2027-01-11",
      to: "2027-01-11",
      reason: "Mengantar orang tua kontrol ke rumah sakit.",
      status: "PENDING",
      createdBy: "student",
    },
    {
      nis: "2025101",
      type: "SAKIT",
      from: "2027-01-11",
      to: "2027-01-12",
      reason: "Demam sejak semalam, surat dokter menyusul.",
      status: "PENDING",
      createdBy: "student",
    },
  ];
  const approvedLeaveDays = new Set<string>(); // "nis|tanggal"
  for (const l of leaves) {
    const student = await db.query.students.findFirst({ where: { nis: l.nis } });
    if (!student) continue;
    if (l.status === "APPROVED") {
      for (let t = date(l.from).getTime(); t <= date(l.to).getTime(); t += 86_400_000) {
        approvedLeaveDays.add(`${student.id}|${new Date(t).toISOString().slice(0, 10)}`);
      }
    }
    const exists = await db.query.leaveRequests.findFirst({
      where: { studentId: student.id, type: l.type, dateFrom: { eq: date(l.from) } },
    });
    if (exists) continue;
    const creator =
      l.createdBy === "student" ? { id: student.userId } : await db.query.users.findFirst({ where: { username: l.createdBy } });
    const reviewer = l.reviewer ? await db.query.users.findFirst({ where: { username: l.reviewer } }) : undefined;
    if (!creator) continue;
    const created = new Date(`${l.from}T07:00:00+07:00`);
    created.setUTCDate(created.getUTCDate() - 1);
    await db.insert(schema.leaveRequests).values({
      studentId: student.id,
      type: l.type,
      dateFrom: date(l.from),
      dateTo: date(l.to),
      reason: l.reason,
      status: l.status,
      createdBy: creator.id,
      ...(l.status === "PENDING"
        ? {}
        : {
            createdAt: created,
            reviewedBy: reviewer?.id ?? creator.id,
            reviewedAt: new Date(created.getTime() + 3_600_000 * 3),
          }),
    });
  }

  // Riwayat absensi: sesi lama yang sudah ditutup, 8 minggu terakhir sampai kemarin.
  // Siswa yang tidak punya baris absensi pada sesi itu dianggap alpa (kecuali ada izin/sakit disetujui).
  let seed = 20261231;
  const rand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const alpaRate: Record<string, number> = { "2024004": 0.35, "2025103": 0.3, "2026102": 0.2, "2024005": 0.12 };
  const lateRate: Record<string, number> = { "2024006": 0.3, "2025104": 0.25, "2024003": 0.2 };
  const SCHOOL_LAT = -6.17511;
  const SCHOOL_LNG = 106.865039;
  const at = (day: string, hhmm: string, addMinutes = 0) =>
    new Date(new Date(`${day}T${hhmm}:00+07:00`).getTime() + addMinutes * 60_000);
  const hhmm = (d: Date) => d.toISOString().slice(11, 16);

  const enrollmentCache = new Map<number, { studentId: number; nis: string }[]>();
  async function roster(classId: number) {
    if (!enrollmentCache.has(classId)) {
      const rows = await db.query.classEnrollments.findMany({
        where: { classId, leftAt: { isNull: true } },
        with: { student: true },
      });
      enrollmentCache.set(
        classId,
        rows.map((r) => ({ studentId: r.studentId, nis: r.student!.nis })),
      );
    }
    return enrollmentCache.get(classId)!;
  }

  const yesterday = new Date(date(today).getTime() - 86_400_000);
  const firstDay = new Date(yesterday.getTime() - 55 * 86_400_000);
  let sessionCount = 0;
  for (const sched of baseSchedules) {
    const students = await roster(sched.classId);
    for (let t = firstDay.getTime(); t <= yesterday.getTime(); t += 86_400_000) {
      const day = new Date(t).toISOString().slice(0, 10);
      const dow = new Date(t).getUTCDay() === 0 ? 7 : new Date(t).getUTCDay();
      if (dow !== sched.day || blockedDates.has(day) || date(day) < currentSemester.startDate) continue;
      if (await db.query.attendanceSessions.findFirst({ where: { scheduleId: sched.id, sessionDate: { eq: date(day) } } }))
        continue;
      const start = hhmm(sched.startTime);
      const end = hhmm(sched.endTime);
      const [session] = await db
        .insert(schema.attendanceSessions)
        .values({
          teacherId: sched.teacherId,
          scheduleId: sched.id,
          qrToken: randomBytes(24).toString("hex"),
          openedAt: at(day, start),
          expiresAt: at(day, end),
          status: "CLOSED",
          sessionDate: date(day),
        })
        .returning();
      sessionCount++;
      for (const st of students) {
        if (approvedLeaveDays.has(`${st.studentId}|${day}`)) continue;
        if (rand() < (alpaRate[st.nis] ?? 0.05)) continue; // alpa: tidak ada baris absensi
        const late = rand() < (lateRate[st.nis] ?? 0.08);
        const manual = !late && rand() < 0.03;
        const checkIn = at(day, start, late ? 16 + Math.floor(rand() * 20) : 1 + Math.floor(rand() * 8));
        const checkOut = manual ? null : at(day, end, -Math.floor(rand() * 5));
        const [row] = await db
          .insert(schema.attendance)
          .values({
            sessionId: session.id,
            studentId: st.studentId,
            checkInAt: checkIn,
            checkOutAt: checkOut,
            status: late ? "TERLAMBAT" : "HADIR",
            method: manual ? "MANUAL" : "QR",
            manualReason: manual ? "Ponsel siswa bermasalah, dicatat manual oleh guru." : null,
          })
          .returning();
        if (!manual) {
          const jitter = () => (rand() - 0.5) * 0.0004;
          const events: { eventType: "CHECK_IN" | "CHECK_OUT"; recordedAt: Date }[] = [
            { eventType: "CHECK_IN", recordedAt: checkIn },
          ];
          if (checkOut) events.push({ eventType: "CHECK_OUT", recordedAt: checkOut });
          await db.insert(schema.attendanceEvents).values(
            events.map((e) => ({
              attendanceId: row.id,
              eventType: e.eventType,
              recordedAt: e.recordedAt,
              latitude: SCHOOL_LAT + jitter(),
              longitude: SCHOOL_LNG + jitter(),
              accuracyM: 5 + Math.floor(rand() * 15),
              distanceM: 5 + Math.floor(rand() * 45),
              insideRadius: true,
            })),
          );
        }
      }
    }
  }

  // Catatan Guru BK
  const counselor = await db.query.counselors.findFirst({ where: { user: { username: "bk1" } } });
  if (counselor) {
    for (const n of [
      {
        nis: "2024004",
        date: "2026-12-14",
        status: "DIPROSES",
        note: "Sering alpa dalam sebulan terakhir. Siswa dipanggil, mengaku kesulitan transportasi. Perlu koordinasi dengan orang tua.",
      },
      {
        nis: "2025103",
        date: "2026-12-16",
        status: "DIPROSES",
        note: "Alpa berulang di hari Senin. Wali kelas diminta memantau, jadwal konseling lanjutan minggu depan.",
      },
      {
        nis: "2024006",
        date: "2026-12-09",
        status: "SELESAI",
        note: "Sering terlambat. Sudah dibimbing mengatur waktu, kehadiran membaik setelah konseling.",
      },
    ] as const) {
      const student = await db.query.students.findFirst({ where: { nis: n.nis } });
      if (!student) continue;
      if (
        await db.$count(
          schema.counselingNotes,
          and(eq(schema.counselingNotes.studentId, student.id), eq(schema.counselingNotes.date, date(n.date))),
        )
      )
        continue;
      await db
        .insert(schema.counselingNotes)
        .values({ studentId: student.id, counselorId: counselor.id, date: date(n.date), note: n.note, status: n.status });
    }
  }
  console.log(`Riwayat absensi: ${sessionCount} sesi baru ditambahkan.`);

  console.log(`Seed demo selesai (tahun ajaran ${academicYear.name}). Password semua akun: ${DEV_PASSWORD}`);
  console.log("Guru: guru3 (Hendra, wali XI TKJ 1), guru4 (Maya, wali XII RPL 1), guru5 (Andi, wali XII TKJ 1)");
  console.log("Orang tua: ortu3, ortu4, ortu5. Siswa: 2025101-2025104, 2026101-2026105, 2024101-2024103 (username = NIS)");
}

try {
  await main();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await db.$client.end();
}
