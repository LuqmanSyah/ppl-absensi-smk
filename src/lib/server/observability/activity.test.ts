import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { ACTIVITY_GROUPS, isActivityGroup, isRejected, rejectionCode } from "./activity";

describe("rejectionCode", () => {
  test("kode alasan penolakan tampil", () => {
    assert.equal(rejectionCode("ATTENDANCE_REJECTED", { code: "QR_EXPIRED", sessionId: 1 }), "QR_EXPIRED");
    assert.equal(rejectionCode("SESSION_OPEN_REJECTED", { reason: "NOT_OWNER" }), "NOT_OWNER");
    assert.equal(rejectionCode("LOGIN_FAILED", { username: "guru1", reason: "inactive" }), "inactive");
  });
  test("username yang salah ketik dan alasan tertulis tidak tampil", () => {
    assert.equal(rejectionCode("LOGIN_FAILED", { username: "PASSWORDKU" }), null);
    assert.equal(rejectionCode("ATTENDANCE_MANUAL_REJECTED", { reason: "Alasan wajib diisi." }), null);
  });
  test("alasan absen manual yang berhasil tidak tampil, walaupun bentuknya seperti kode", () =>
    assert.equal(rejectionCode("ATTENDANCE_MANUAL", { reason: "SAKIT" }), null));
  test("tanpa detail", () => assert.equal(rejectionCode("LOGIN_BLOCKED", null), null));
});

test("setiap aksi masuk tepat satu kelompok selain 'ditolak'", () => {
  const { login, absensi, izin, data } = ACTIVITY_GROUPS;
  for (const action of [
    "LOGIN",
    "LOGOUT",
    "PASSWORD_CHANGED",
    "SESSION_OPEN",
    "LEAVE_CREATE",
    "STUDENT_CREATE",
    "EVENT_DELETE",
  ]) {
    const matches = [login, absensi, izin, data].filter((g) => new RegExp(g.pattern).test(action));
    assert.equal(matches.length, 1, action);
  }
});

test("isRejected dan isActivityGroup", () => {
  assert.equal(isRejected("LOGIN_BLOCKED"), true);
  assert.equal(isRejected("LOGIN"), false);
  assert.equal(isActivityGroup("login"), true);
  assert.equal(isActivityGroup("toString"), false);
  assert.equal(isActivityGroup(null), false);
});
