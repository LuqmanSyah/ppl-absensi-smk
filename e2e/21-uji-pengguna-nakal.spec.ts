// PU-19: temuan uji "pengguna nakal" 10 Desember 2026, nomor 4-11 (docs/arsip/perbaikan-hasil-uji.md bagian 5).
// Nomor 1-3 diuji di 11-attendance dan attachment-file.test.ts. Ditambah bug lama MG-14 dan celah yang sama di lampiran (izin diubah siswa tepat saat disetujui).
// Banyak kiriman di sini sengaja dibuat lewat request langsung, bukan lewat form,
// karena itulah cara siswa nakal mengirim isian yang tidak bisa diketik di form (tanggal mustahil, karakter null).
import { expect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { mkdirSync, readdirSync } from "node:fs";
import { Client } from "pg";
import { E2E_DATABASE_URL, E2E_UPLOAD_DIR } from "./env";
import {
  absenUrl,
  db,
  ensureClass,
  ensureLiveSchedule,
  ensureStudent,
  insertLeave,
  insertSession,
  login,
  logout,
  today,
  tooCloseToMidnight,
  uniqueDigits,
} from "./helpers";

/** Akun admin khusus tes (password sama dengan akun seed), supaya akun seed tidak ikut terkunci. */
async function makeAdmin(prefix: string) {
  const username = `${prefix}${uniqueDigits()}`;
  await db(
    "INSERT INTO users (username, password_hash, role) SELECT $1::text, password_hash, 'ADMIN' FROM users WHERE username = 'admin'",
    [username],
  );
  return username;
}

/** Siswa khusus tes di kelas uji tersendiri. */
async function makeStudent(name: string) {
  const nis = `98${uniqueDigits(6)}`;
  const studentId = await ensureStudent(nis, name, await ensureClass("XII E2E NAKAL", { section: 94 }));
  return { nis, studentId };
}

/** Kiriman form langsung ke action, dengan header Origin supaya lolos pemeriksaan CSRF. */
function postForm(request: APIRequestContext, page: Page, path: string, form: Record<string, string>) {
  const origin = new URL(page.url()).origin;
  return request.post(path, { multipart: form, headers: { origin }, maxRedirects: 0 });
}

const dayFromToday = (days: number) => {
  const d = new Date(`${today()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

test.describe("Kunci login (no. 5)", () => {
  test("PU19-05a perangkat yang pernah login tetap bisa masuk walau akunnya dikunci dari perangkat lain", async ({ browser }) => {
    const username = await makeAdmin("guruku");
    const own = await browser.newPage();
    await login(own, username, undefined, "/admin");
    await logout(own);

    // Siswa nakal di perangkat lain menebak password sampai akun terkunci.
    const other = await browser.newPage();
    for (let i = 0; i < 5; i++) {
      await login(other, username, "salah");
      await expect(other.getByText("Username atau password salah.")).toBeVisible();
    }
    await login(other, username);
    await expect(other.getByText(/Terlalu banyak percobaan login yang gagal/)).toBeVisible();

    // Pemilik akun di perangkatnya sendiri tidak ikut terkunci.
    await login(own, username, undefined, "/admin");
  });

  test("PU19-05b percobaan yang dikirim bersamaan tetap dibatasi lima kali", async ({ page }) => {
    const username = await makeAdmin("serbu");
    await page.goto("/login");
    const origin = new URL(page.url()).origin;
    const responses = await Promise.all(
      Array.from({ length: 20 }, () =>
        page.request.post("/login", { form: { username, password: "salah" }, headers: { origin }, maxRedirects: 0 }),
      ),
    );
    expect(responses.every((r) => r.status() < 500)).toBe(true);
    const rows = await db<{ action: string }>("SELECT action FROM audit_logs WHERE detail->>'username' = $1", [username]);
    expect(rows.filter((r) => r.action === "LOGIN_FAILED")).toHaveLength(5);
    expect(rows.filter((r) => r.action === "LOGIN_BLOCKED")).toHaveLength(15);
  });
});

test.describe("Sesi login (no. 6)", () => {
  test("PU19-06a token yang disalin sebelum keluar tidak bisa dipakai lagi", async ({ page, context, browser }) => {
    await login(page, "admin", undefined, "/admin");
    const copied = (await context.cookies()).find((c) => c.name === "session")!;
    await logout(page);

    const thief = await browser.newContext();
    await thief.addCookies([copied]);
    const stolen = await thief.newPage();
    await stolen.goto("/admin");
    await expect(stolen).toHaveURL("/login");
    await thief.close();
  });

  test("PU19-06b ganti password mengeluarkan perangkat lain, perangkat ini tetap login", async ({ browser }) => {
    const username = await makeAdmin("gantipw");
    // Dua perangkat = dua context browser dengan cookie masing-masing.
    const laptop = await browser.newPage();
    await login(laptop, username, undefined, "/admin");
    const phoneContext = await browser.newContext();
    const phonePage = await phoneContext.newPage();
    await login(phonePage, username, undefined, "/admin");

    await laptop.goto("/akun");
    // Keterangan di bawah form harus sama dengan yang benar-benar terjadi (D-18).
    await expect(laptop.getByText("perangkat lain yang sedang login dengan akun ini langsung dikeluarkan")).toBeVisible();
    await laptop.getByLabel("Password lama").fill("password123");
    await laptop.getByLabel("Password baru", { exact: true }).fill("PasswordBaru123");
    await laptop.getByLabel("Ulangi password baru").fill("PasswordBaru123");
    await laptop.getByRole("button", { name: "Ganti password" }).click();
    await expect(laptop.getByRole("alert").filter({ hasText: "perangkat lain sudah dikeluarkan" })).toBeVisible();

    await phonePage.goto("/admin");
    await expect(phonePage).toHaveURL("/login");
    await laptop.goto("/admin");
    await expect(laptop).toHaveURL("/admin");
    await phoneContext.close();
  });

  test("PU19-10 halaman yang sudah login tidak disimpan di cache browser", async ({ page }) => {
    await login(page, "admin", undefined, "/admin");
    const response = await page.goto("/admin");
    expect(response?.headers()["cache-control"]).toContain("no-store");
  });
});

test.describe("Izin dan isian ngawur (no. 4, 8, 9)", () => {
  let student: { nis: string; studentId: number };
  let page: Page;

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    student = await makeStudent("Siswa Nakal Izin");
    page = await browser.newPage();
    await login(page, student.nis, undefined, "/siswa");
    await page.goto("/siswa/izin");
  });

  const leavesOf = (studentId: number) => db<{ id: number }>("SELECT id FROM leave_requests WHERE student_id = $1", [studentId]);

  test("PU19-04 delapan pengajuan izin yang dikirim bersamaan hanya tersimpan satu", async () => {
    const date = dayFromToday(10);
    const form = { type: "IZIN", dateFrom: date, dateTo: date, reason: "Acara keluarga di luar kota" };
    const responses = await Promise.all(
      Array.from({ length: 8 }, () => postForm(page.request, page, "/siswa/izin?/create", form)),
    );
    expect(responses.every((r) => r.status() < 500)).toBe(true);
    expect(await leavesOf(student.studentId)).toHaveLength(1);
  });

  test("PU19-08 tanggal mustahil dan karakter null ditolak dengan pesan, bukan halaman error", async () => {
    const before = (await leavesOf(student.studentId)).length;
    for (const date of ["2026-13-01", "2026-12-00", "0000-00-00", "2026-02-30"]) {
      const r = await postForm(page.request, page, "/siswa/izin?/create", {
        type: "IZIN",
        dateFrom: date,
        dateTo: date,
        reason: "Acara keluarga di luar kota",
      });
      expect(r.status(), date).toBe(400);
    }
    const nul = await postForm(page.request, page, "/siswa/izin?/create", {
      type: "IZIN",
      dateFrom: dayFromToday(12),
      dateTo: dayFromToday(12),
      reason: "Acara\u0000 keluarga di luar kota",
    });
    expect(nul.status()).toBeLessThan(500);
    expect(await leavesOf(student.studentId)).toHaveLength(before + 1);

    const login = await page.request.post("/login", {
      form: { username: "admin\u0000", password: "salah" },
      headers: { origin: new URL(page.url()).origin },
      maxRedirects: 0,
    });
    expect(login.status()).toBeLessThan(500);
  });

  test("PU19-09 alasan berisi karakter tak terlihat saja ditolak", async () => {
    const before = (await leavesOf(student.studentId)).length;
    const r = await postForm(page.request, page, "/siswa/izin?/create", {
      type: "IZIN",
      dateFrom: dayFromToday(14),
      dateTo: dayFromToday(14),
      reason: "​".repeat(20),
    });
    expect(r.status()).toBe(400);
    expect(await leavesOf(student.studentId)).toHaveLength(before);
  });
});

test.describe("Siswa mengubah izin tepat saat wali kelas menyetujuinya", () => {
  const PNG_1PX = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64",
  );

  /** Siswa uji yang sudah login di halaman Izin, dengan satu pengajuan yang masih menunggu. */
  async function pendingLeave(page: Page, name: string) {
    const { nis, studentId } = await makeStudent(name);
    await login(page, nis, undefined, "/siswa");
    await page.goto("/siswa/izin");
    await insertLeave(studentId, { type: "SAKIT", from: dayFromToday(20), reason: "Demam sejak semalam", status: "PENDING" });
    const [leave] = await db<{ id: number }>("SELECT id FROM leave_requests WHERE student_id = $1", [studentId]);
    return leave.id;
  }

  /**
   * Meniru wali kelas yang menekan Setujui tepat bersamaan dengan kiriman siswa. Persetujuannya dimulai tetapi belum
   * selesai (belum COMMIT), sehingga baris izin terkunci. Siswa masih membaca status "menunggu", lalu kirimannya
   * tertahan menunggu kunci itu, tepat di celah antara pemeriksaan dan penyimpanan. Begitu tertahan, persetujuannya
   * diselesaikan. `waitingQuery` adalah awal perintah SQL kiriman siswa yang ditunggu tertahan.
   */
  async function approveWhile<T>(leaveId: number, waitingQuery: string, send: () => Promise<T>) {
    const reviewer = new Client({ connectionString: E2E_DATABASE_URL });
    await reviewer.connect();
    try {
      await reviewer.query("BEGIN");
      await reviewer.query("UPDATE leave_requests SET status = 'APPROVED', reviewed_at = now() WHERE id = $1", [leaveId]);
      const sent = send();
      await expect
        .poll(async () => {
          const [row] = await db<{ n: number }>(
            "SELECT count(*)::int AS n FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND query ILIKE $1",
            [waitingQuery],
          );
          return row.n;
        })
        .toBe(1);
      await reviewer.query("COMMIT");
      return await sent;
    } finally {
      await reviewer.end();
    }
  }

  test("MG14 membatalkan izin: izin yang disetujui tidak ikut terhapus", async ({ page }) => {
    const leaveId = await pendingLeave(page, "Siswa Batal Bersamaan");
    const response = await approveWhile(leaveId, 'delete from "leave_requests"%', () =>
      postForm(page.request, page, "/siswa/izin?/cancel", { leaveId: String(leaveId) }),
    );
    expect(response.status()).toBe(400);
    const rows = await db<{ status: string }>("SELECT status FROM leave_requests WHERE id = $1", [leaveId]);
    expect(rows).toEqual([{ status: "APPROVED" }]);
  });

  test("Menyusulkan lampiran: lampiran tidak tersimpan untuk izin yang baru disetujui, filenya tidak tertinggal", async ({
    page,
  }) => {
    const leaveId = await pendingLeave(page, "Siswa Lampiran Bersamaan");
    mkdirSync(E2E_UPLOAD_DIR, { recursive: true });
    const filesBefore = readdirSync(E2E_UPLOAD_DIR).length;
    const response = await approveWhile(leaveId, 'select "id" from "leave_requests"%for update%', () =>
      page.request.post("/siswa/izin?/attach", {
        multipart: { leaveId: String(leaveId), attachment: { name: "surat.png", mimeType: "image/png", buffer: PNG_1PX } },
        headers: { origin: new URL(page.url()).origin },
        maxRedirects: 0,
      }),
    );
    expect(response.status()).toBe(400);
    expect(await db("SELECT id FROM leave_attachments WHERE leave_request_id = $1", [leaveId])).toEqual([]);
    expect(readdirSync(E2E_UPLOAD_DIR)).toHaveLength(filesBefore);
  });
});

test("PU19-08b karakter null di kolom pencarian admin tidak membuat halaman error", async ({ page }) => {
  await login(page, "admin", undefined, "/admin");
  for (const path of ["/admin/siswa", "/admin/guru", "/admin/orang-tua"]) {
    const response = await page.goto(`${path}?q=a%00b`);
    expect(response?.status(), path).toBe(400);
  }
});

test.describe("Izin disetujui tetapi scan QR (no. 7)", () => {
  test.skip(tooCloseToMidnight(), "Tes absensi butuh jam pelajaran di hari yang sama; jalankan di luar 22:50-00:20 WIB.");

  test("PU19-07 guru melihat tanda pada siswa yang sakitnya sudah disetujui tetapi absen sendiri", async ({ browser }) => {
    const nis = `97${uniqueDigits(6)}`;
    const scheduleId = await ensureLiveSchedule("XII E2E SAKIT", "Uji Izin Hadir", [nis], "Siswa Sembuh");
    const [s] = await db<{ id: number }>("SELECT id FROM students WHERE nis = $1", [nis]);
    await insertLeave(s.id, { type: "SAKIT", from: today(), reason: "Demam sejak semalam", status: "APPROVED" });
    const token = `nakal${uniqueDigits(6)}`.padEnd(43, "x");
    const sessionId = await insertSession(scheduleId, { token });

    const context = await browser.newContext({
      geolocation: { latitude: -6.17515, longitude: 106.8651, accuracy: 10 },
      permissions: ["geolocation"],
    });
    const studentPage = await context.newPage();
    await login(studentPage, nis, undefined, "/siswa");
    await studentPage.goto(absenUrl(sessionId, token));
    await expect(studentPage.getByTestId("attendance-status")).toContainText("Absen masuk berhasil");
    await context.close();

    const teacher = await browser.newPage();
    await login(teacher, "guru1", undefined, "/guru");
    await teacher.goto(`/guru/sesi/${sessionId}`);
    const row = teacher.getByRole("row", { name: /Siswa Sembuh 1/ });
    await expect(row).toContainText("Sakit disetujui");
    await expect(row).toContainText("Hari ini tercatat sakit, tetapi siswa absen sendiri");
  });
});
