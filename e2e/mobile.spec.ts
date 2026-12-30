// Tampilan di layar HP (S1-03, NFR-01). Dijalankan oleh project "mobile" (Pixel 7).
import { expect, test, type Page } from "@playwright/test";
import { db, login, uniqueDigits } from "./helpers";

async function expectNoHorizontalScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, "halaman tidak boleh bisa digeser ke samping").toBeLessThanOrEqual(1);
}

test("N-03 admin di HP: sidebar disembunyikan, menu dibuka dari tombol Menu", async ({ page }) => {
  await login(page, "admin", undefined, "/admin");
  await expect(page.locator("aside")).toBeHidden();
  await page.locator("header").getByRole("button", { name: "Menu" }).click();
  const drawer = page.getByRole("dialog", { name: "Menu" });
  await expect(drawer.getByText("Data Sekolah")).toBeVisible();
  await drawer.getByRole("navigation", { name: "Navigasi utama" }).getByRole("link", { name: "Siswa" }).click();
  await expect(page).toHaveURL("/admin/siswa");
  await expect(drawer).toBeHidden();
  await expectNoHorizontalScroll(page);

  // Laci bisa ditutup tanpa memilih menu.
  await page.locator("header").getByRole("button", { name: "Menu" }).click();
  await page.getByRole("button", { name: "Tutup menu" }).click();
  await expect(drawer).toBeHidden();
});

test("Guru BK di HP: menu pendek tetap tampil di header", async ({ page }) => {
  await login(page, "bk1", undefined, "/bk");
  const topNav = page.locator("header").getByRole("navigation", { name: "Navigasi utama" });
  await expect(topNav.getByRole("link", { name: "Rekap Kelas" })).toBeVisible();
  await expect(page.locator("header").getByRole("button", { name: "Menu" })).toHaveCount(0);
});

for (const { username, path, name } of [
  { username: "guru1", path: "/guru", name: "Budi Santoso" },
  { username: "2024001", path: "/siswa", name: "Rizky Wijaya" },
  { username: "ortu1", path: "/orang-tua", name: "Ahmad Wijaya" },
]) {
  test(`N-05 ${username} di HP: header berisi nama dan tombol keluar`, async ({ page }) => {
    await login(page, username, undefined, path);
    const header = page.locator("header");
    await expect(header.getByText(name)).toBeVisible();
    await expect(header.getByRole("button", { name: "Keluar" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });
}

test("form tambah siswa bisa dipakai di HP", async ({ page }) => {
  await login(page, "admin", undefined, "/admin");
  await page.goto("/admin/siswa/baru");
  await expect(page.getByLabel("NIS", { exact: true })).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test("siswa di HP: navigasi bawah berisi Beranda, Absen, Riwayat, Izin", async ({ page }) => {
  await login(page, "2024001", undefined, "/siswa");
  const bottomNav = page.getByRole("navigation", { name: "Navigasi utama" }).filter({ visible: true });
  for (const label of ["Beranda", "Absen", "Riwayat", "Izin"]) {
    await expect(bottomNav.getByRole("link", { name: label })).toBeVisible();
  }
  await bottomNav.getByRole("link", { name: "Absen" }).click();
  await expect(page).toHaveURL("/siswa/absen");
  await expect(page.getByRole("heading", { name: "Absen" })).toBeVisible();
  await expectNoHorizontalScroll(page);

  await bottomNav.getByRole("link", { name: "Izin" }).click();
  await expect(page.getByRole("button", { name: "Kirim pengajuan" })).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test("guru di HP: halaman beranda dan riwayat sesi", async ({ page }) => {
  await login(page, "guru1", undefined, "/guru");
  await expect(page.getByRole("heading", { name: "Jadwal hari ini" })).toBeVisible();
  await expectNoHorizontalScroll(page);
  await page.getByRole("link", { name: "Riwayat" }).filter({ visible: true }).click();
  await expect(page.getByRole("heading", { name: "Riwayat sesi" })).toBeVisible();
  await expectNoHorizontalScroll(page);
});

test("guru di HP 360px: filter kelas & bulan, pagination angka, dan reset filter di riwayat sesi", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });

  const schedules = await db<{ id: number; class_name: string }>(
    `SELECT s.id, c.name AS class_name
     FROM schedules s
     JOIN teachers t ON t.id = s.teacher_id
     JOIN users u ON u.id = t.user_id
     JOIN classes c ON c.id = s.class_id
     WHERE u.username = 'guru1'
     ORDER BY c.name ASC`,
  );
  const rpl1 = schedules.find((s) => s.class_name === "XI RPL 1")!;
  const rpl2 = schedules.find((s) => s.class_name === "XI RPL 2")!;
  const [teacher] = await db<{ id: number }>(
    "SELECT t.id FROM teachers t JOIN users u ON u.id = t.user_id WHERE u.username = 'guru1'",
  );
  const prefix = `e2e-hist-${uniqueDigits()}-`;

  try {
    const octDates = ["2025-10-01", "2025-10-02", "2025-10-03", "2025-10-06", "2025-10-07", "2025-10-08"];
    for (const d of octDates) {
      await db(
        `INSERT INTO attendance_sessions (teacher_id, schedule_id, qr_token, opened_at, expires_at, status, session_date)
         VALUES ($1, $2, $3, $4::timestamp, $5::timestamp, 'CLOSED', $6::date)`,
        [teacher.id, rpl1.id, `${prefix}${d}`, `${d} 00:00:00`, `${d} 01:30:00`, d],
      );
    }
    await db(
      `INSERT INTO attendance_sessions (teacher_id, schedule_id, qr_token, opened_at, expires_at, status, session_date)
       VALUES ($1, $2, $3, '2025-09-10 02:00:00', '2025-09-10 03:30:00', 'CLOSED', '2025-09-10')`,
      [teacher.id, rpl2.id, `${prefix}2025-09-10`],
    );

    await login(page, "guru1", undefined, "/guru");
    await page.goto("/guru/sesi");
    await expect(page.getByRole("heading", { name: "Riwayat sesi" })).toBeVisible();
    await expectNoHorizontalScroll(page);

    const items = page.locator("main ul > li");
    const pagination = page.getByRole("navigation", { name: "Navigasi halaman riwayat sesi" });
    await expect(items).toHaveCount(5);
    await expect(page.getByText(/^Menampilkan 1–5 dari \d+ sesi$/)).toBeVisible();
    await expect(pagination).toBeVisible();
    await expect(pagination.getByRole("button", { name: "Halaman 1" })).toHaveAttribute("aria-current", "page");
    await expect(pagination.getByRole("button", { name: "Halaman sebelumnya" })).toBeDisabled();

    // Pindah ke halaman 2 lewat tombol angka halaman.
    await pagination.getByRole("button", { name: "Halaman 2" }).click();
    await expect(pagination.getByRole("button", { name: "Halaman 2" })).toHaveAttribute("aria-current", "page");
    await expectNoHorizontalScroll(page);

    // Mengubah filter mereset halaman kembali ke halaman 1.
    const monthSelect = page.getByLabel("Filter bulan");
    const classSelect = page.getByLabel("Filter kelas");
    await monthSelect.selectOption("Oktober 2025");
    await expect(pagination.getByRole("button", { name: "Halaman 1" })).toHaveAttribute("aria-current", "page");
    await expect(items).toHaveCount(5);
    await expect(page.getByText("Menampilkan 1–5 dari 6 sesi")).toBeVisible();

    // Jika hasil filter <= limit per halaman (1 sesi di September 2025), kontrol pagination disembunyikan.
    await monthSelect.selectOption("September 2025");
    await expect(items).toHaveCount(1);
    await expect(page.getByText("Menampilkan 1–1 dari 1 sesi")).toBeVisible();
    await expect(pagination).toHaveCount(0);

    // Kombinasi filter tanpa hasil menampilkan empty state + tombol Reset filter.
    await classSelect.selectOption("XI RPL 1");
    await expect(items).toHaveCount(0);
    await expect(page.getByText("Tidak ada sesi absensi pada filter ini.")).toBeVisible();

    await page.getByRole("button", { name: "Reset filter" }).click();
    await expect(classSelect).toHaveValue("");
    await expect(monthSelect).toHaveValue("");
    await expect(items).toHaveCount(5);

    // Di layar desktop (md: ke atas), limit menjadi 10 sesi per halaman dan halaman direset ke 1.
    await page.setViewportSize({ width: 1024, height: 768 });
    expect(await items.count()).toBeGreaterThan(5);
    expect(await items.count()).toBeLessThanOrEqual(10);
  } finally {
    await db("DELETE FROM attendance_sessions WHERE qr_token LIKE $1", [`${prefix}%`]);
  }
});

test("siswa di HP 360px: filter mapel & status, pagination angka, dan reset filter di riwayat kehadiran", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });

  // Ambil jadwal XI RPL 1 (Pemrograman Web & Basis Data) dan siswa 2024001.
  const schedules = await db<{ id: number; teacher_id: number; subject_name: string }>(
    `SELECT s.id, s.teacher_id, sub.name AS subject_name
     FROM schedules s
     JOIN classes c ON c.id = s.class_id
     JOIN subjects sub ON sub.id = s.subject_id
     WHERE c.name = 'XI RPL 1'
     ORDER BY s.id ASC`,
  );
  const pweb = schedules.find((s) => s.subject_name === "Pemrograman Web")!;
  const bd = schedules.find((s) => s.subject_name === "Basis Data")!;
  const [student] = await db<{ id: number }>("SELECT id FROM students WHERE nis = '2024001'");

  // Pakai bulan berjalan agar langsung muncul saat membuka /siswa/riwayat tanpa perlu ganti bulan.
  const now = new Date();
  const ym = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit" }).format(now);
  const prefix = `e2e-stu-hist-${uniqueDigits()}-`;
  const createdSessionIds: number[] = [];

  try {
    // Buat 5 sesi Pemrograman Web (HADIR) + 2 sesi Basis Data (1 TERLAMBAT, 1 ALPA) di tanggal awal bulan.
    const pwebDays = ["01", "02", "03", "04", "05"];
    for (const dd of pwebDays) {
      const d = `${ym}-${dd}`;
      const existing = await db<{ id: number }>(
        "SELECT id FROM attendance_sessions WHERE schedule_id = $1 AND session_date = $2::date",
        [pweb.id, d],
      );
      if (existing.length > 0) continue;
      const [sess] = await db<{ id: number }>(
        `INSERT INTO attendance_sessions (teacher_id, schedule_id, qr_token, opened_at, expires_at, status, session_date)
         VALUES ($1, $2, $3, $4::timestamp, $5::timestamp, 'CLOSED', $6::date) RETURNING id`,
        [pweb.teacher_id, pweb.id, `${prefix}pweb-${dd}`, `${d} 00:00:00`, `${d} 01:30:00`, d],
      );
      createdSessionIds.push(sess.id);
      await db(
        `INSERT INTO attendance (session_id, student_id, check_in_at, check_out_at, status, method)
         VALUES ($1, $2, $3::timestamp, $4::timestamp, 'HADIR', 'QR')`,
        [sess.id, student.id, `${d} 00:01:00`, `${d} 01:25:00`],
      );
    }

    for (const [dd, status] of [
      ["06", "TERLAMBAT"],
      ["07", null],
    ] as const) {
      const d = `${ym}-${dd}`;
      const existing = await db<{ id: number }>(
        "SELECT id FROM attendance_sessions WHERE schedule_id = $1 AND session_date = $2::date",
        [bd.id, d],
      );
      if (existing.length > 0) continue;
      const [sess] = await db<{ id: number }>(
        `INSERT INTO attendance_sessions (teacher_id, schedule_id, qr_token, opened_at, expires_at, status, session_date)
         VALUES ($1, $2, $3, $4::timestamp, $5::timestamp, 'CLOSED', $6::date) RETURNING id`,
        [bd.teacher_id, bd.id, `${prefix}bd-${dd}`, `${d} 00:00:00`, `${d} 01:30:00`, d],
      );
      createdSessionIds.push(sess.id);
      if (status) {
        await db(
          `INSERT INTO attendance (session_id, student_id, check_in_at, check_out_at, status, method)
           VALUES ($1, $2, $3::timestamp, $4::timestamp, $5, 'QR')`,
          [sess.id, student.id, `${d} 00:15:00`, `${d} 01:25:00`, status],
        );
      }
    }

    await login(page, "2024001", undefined, "/siswa");
    await page.goto("/siswa/riwayat");
    await expect(page.getByRole("heading", { name: "Riwayat per pelajaran" })).toBeVisible();
    await expectNoHorizontalScroll(page);

    const section = page.getByTestId("student-lesson-history");
    const items = section.locator("ul > li");
    const pagination = section.getByRole("navigation", { name: "Navigasi halaman riwayat pelajaran" });

    await expect(items).toHaveCount(5);
    await expect(section.getByText(/^Menampilkan 1–5 dari \d+ sesi$/)).toBeVisible();
    await expect(pagination).toBeVisible();

    // Pindah ke halaman 2.
    await pagination.getByRole("button", { name: "Halaman 2" }).click();
    await expect(pagination.getByRole("button", { name: "Halaman 2" })).toHaveAttribute("aria-current", "page");

    // Filter Mapel = Basis Data -> mereset ke halaman 1 dan menyembunyikan pagination jika <= 5 sesi.
    const subjectSelect = section.getByLabel("Filter mata pelajaran");
    const statusSelect = section.getByLabel("Filter status kehadiran");
    await subjectSelect.selectOption("Basis Data");
    await expect(pagination).toHaveCount(0);

    // Filter kombinasi kosong (Basis Data + Izin) -> empty state + Reset filter.
    await statusSelect.selectOption("IZIN");
    await expect(items).toHaveCount(0);
    await expect(section.getByText("Tidak ada riwayat pelajaran pada filter ini.")).toBeVisible();

    await section.getByRole("button", { name: "Reset filter" }).click();
    await expect(subjectSelect).toHaveValue("");
    await expect(statusSelect).toHaveValue("");
    await expect(items).toHaveCount(5);

    // Di desktop (md: ke atas), limit berubah ke 10 sesi per halaman.
    await page.setViewportSize({ width: 1024, height: 768 });
    expect(await items.count()).toBeGreaterThan(5);
    expect(await items.count()).toBeLessThanOrEqual(10);
  } finally {
    if (createdSessionIds.length > 0) {
      await db("DELETE FROM attendance WHERE session_id = ANY($1::int[])", [createdSessionIds]);
      await db("DELETE FROM attendance_sessions WHERE id = ANY($1::int[])", [createdSessionIds]);
    }
  }
});
