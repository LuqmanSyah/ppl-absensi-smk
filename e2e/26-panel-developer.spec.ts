// Panel Developer (D-32): hak akses, aktivitas tanpa data pribadi, dan error yang bisa dicari dengan kode kejadian.
import { expect, test } from "@playwright/test";
import { DEVELOPER_PASSWORD } from "./env";
import { db, login, logout } from "./helpers";

const loginDeveloper = (page: Parameters<typeof login>[0]) => login(page, "developer", DEVELOPER_PASSWORD, "/dev");

test.describe("Panel Developer", () => {
  test("V-01 hanya Developer yang bisa membuka /dev, dan Developer tidak bisa membuka halaman sekolah", async ({ page }) => {
    await page.goto("/dev");
    await expect(page).toHaveURL("/login");

    await login(page, "admin", undefined, "/admin");
    for (const path of ["/dev", "/dev/aktivitas", "/dev/error"]) {
      await page.goto(path);
      await expect(page, `admin membuka ${path}`).toHaveURL("/admin");
    }
    await logout(page);

    await loginDeveloper(page);
    for (const path of ["/admin", "/admin/siswa", "/guru", "/siswa", "/bk", "/orang-tua"]) {
      await page.goto(path);
      await expect(page, `developer membuka ${path}`).toHaveURL("/dev");
    }
  });

  test("V-02 Ringkasan menampilkan kondisi server dan halaman yang dibuka", async ({ page }) => {
    await login(page, "guru1", undefined, "/guru");
    await logout(page);
    await loginDeveloper(page);

    await expect(page.getByTestId("dev-stats")).toContainText("Permintaan");
    await expect(page.getByTestId("dev-system")).toContainText(/Jawaban database\s*[\d.,]+ ms/);
    // Login memakai argon2 yang sengaja lambat, jadi selalu ada di daftar paling lambat.
    await expect(page.getByTestId("slow-routes")).toContainText("POST /login");
    await expect(page.getByTestId("slow-routes"), "panel tidak menghitung dirinya sendiri").not.toContainText("/dev");
  });

  test("V-03 Aktivitas: login gagal terlihat, isian username yang salah tidak", async ({ page }) => {
    await login(page, "SandiSalahKetik9");
    await expect(page.getByText("Username atau password salah.")).toBeVisible();
    await login(page, "guru2", "salah-sekali");
    await expect(page.getByText("Username atau password salah.")).toBeVisible();

    await loginDeveloper(page);
    await page.getByRole("link", { name: "Aktivitas" }).click();
    await page.getByLabel("Jenis").selectOption("ditolak");
    await page.getByRole("button", { name: "Cari" }).click();
    await expect(page).toHaveURL(/jenis=ditolak/);
    const rows = page.getByTestId("activity").locator("tbody tr");
    await expect(rows.nth(0)).toContainText("guru2");
    await expect(rows.nth(0)).toContainText("LOGIN_FAILED");
    await expect(rows.nth(1)).toContainText("Akun tidak dikenal");
    await expect(page.locator("body")).not.toContainText("SandiSalahKetik9");

    await page.getByPlaceholder("Cari username").fill("tidak-ada");
    await page.getByRole("button", { name: "Cari" }).click();
    await expect(page.getByText("Tidak ada aktivitas yang sesuai.")).toBeVisible();
  });

  test("V-04 kode kejadian di halaman error bisa dicari Developer", async ({ page }) => {
    await login(page, "2024001", undefined, "/siswa");
    // Kerusakan sungguhan: tabel yang dibaca halaman izin menghilang.
    await db("ALTER TABLE leave_requests RENAME TO leave_requests_rusak");
    let code: string;
    try {
      const response = await page.goto("/siswa/izin");
      expect(response?.status()).toBe(500);
      await expect(page.getByRole("heading", { name: "Terjadi kesalahan" })).toBeVisible();
      code = (await page.getByText("Kode kejadian:").locator("span").innerText()).trim();
      expect(code).toMatch(/^[0-9a-f]{8}$/);
      expect(response?.headers()["x-request-id"], "kode sama dengan header jawaban").toBe(code);
      await expect(page.locator("body"), "pengguna tidak melihat rincian teknis").not.toContainText("leave_requests");
    } finally {
      await db("ALTER TABLE leave_requests_rusak RENAME TO leave_requests");
    }
    await page.goto("/siswa");
    await logout(page);

    await loginDeveloper(page);
    await expect(page.getByTestId("error-list")).toContainText(code);
    await page.getByRole("link", { name: "Error", exact: true }).click();
    await page.getByPlaceholder("Cari kode kejadian").fill(code);
    await page.getByRole("button", { name: "Cari" }).click();
    const item = page.getByTestId("error-list").getByRole("listitem");
    await expect(item).toHaveCount(1);
    await expect(item).toContainText('relation "leave_requests" does not exist');
    await expect(item).toContainText("GET /siswa/izin");
    await item.locator("summary").click();
    await expect(item).toContainText("42P01");
    await expect(item, "nilai query tidak ikut tampil").not.toContainText("params:");
  });

  test("V-05 halaman 404 bukan error aplikasi", async ({ page }) => {
    await loginDeveloper(page);
    const tile = page.getByTestId("dev-stats").getByText("Error").locator("..");
    const before = await tile.innerText();
    expect((await page.goto("/tidak-ada"))?.status()).toBe(404);
    await expect(page.getByText("Kode kejadian")).toHaveCount(0);
    await page.goto("/dev");
    expect(await tile.innerText()).toBe(before);
  });

  test("V-06 pemeriksaan kesehatan terbuka tanpa login", async ({ request }) => {
    const response = await request.get("/healthz");
    expect(response.status()).toBe(200);
    expect(await response.text()).toBe("ok");
  });
});
