import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { manualAttendanceSchema } from "./attendance";
import { isDateString, removeInvisible } from "./common";
import { leaveSchema } from "./leave";

describe("karakter tak terlihat (laporan uji: alasan kosong dan error 500)", () => {
  test("null, zero-width, dan huruf kosong dibuang; tab dan baris baru tetap", () => {
    assert.equal(removeInvisible("a\u0000b​c‍﻿dㅤe⠀f"), "abcdef");
    assert.equal(removeInvisible("baris 1\nbaris 2\tkolom"), "baris 1\nbaris 2\tkolom");
    assert.equal(removeInvisible("Sakit demam, ke dokter"), "Sakit demam, ke dokter");
  });

  test("alasan berisi karakter tak terlihat saja dianggap kosong", () => {
    const invisible = "​".repeat(20);
    assert.equal(manualAttendanceSchema.safeParse({ status: "HADIR", reason: invisible }).success, false);
    const leave = { type: "SAKIT", dateFrom: "2026-12-10", dateTo: "2026-12-10" };
    assert.equal(leaveSchema.safeParse({ ...leave, reason: `${invisible}abc` }).success, false);
    const ok = leaveSchema.safeParse({ ...leave, reason: "Demam\u0000 tinggi sejak pagi" });
    assert.equal(ok.success && ok.data.reason, "Demam tinggi sejak pagi");
  });
});

describe("tanggal yang benar-benar ada", () => {
  test("tanggal biasa dan 29 Februari tahun kabisat diterima", () => {
    for (const d of ["2026-12-10", "2028-02-29", "2026-01-31"]) assert.equal(isDateString(d), true, d);
  });

  test("tanggal mustahil ditolak", () => {
    for (const d of [
      "2026-13-01",
      "2026-12-00",
      "0000-00-00",
      "2026-02-30",
      "2026-02-29",
      "2026-04-31",
      "0001-01-01",
      "2026-1-1",
    ]) {
      assert.equal(isDateString(d), false, d);
    }
    assert.equal(isDateString(undefined), false);
  });

  test("form izin menolak tanggal mustahil dengan pesan, bukan error 500", () => {
    const parsed = leaveSchema.safeParse({
      type: "IZIN",
      dateFrom: "2026-02-30",
      dateTo: "2026-03-01",
      reason: "Acara keluarga di luar kota",
    });
    assert.equal(parsed.success, false);
  });
});
