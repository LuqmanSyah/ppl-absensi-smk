import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { DrizzleQueryError } from "drizzle-orm";
import { safeError } from "./safe-error";

const pgError = (message: string, code: string, extra = {}) => Object.assign(new Error(message), { code, ...extra });

describe("safeError", () => {
  test("nilai query Drizzle tidak ikut, di pesan maupun di stack", () => {
    const cause = pgError('duplicate key value violates unique constraint "users_username_key"', "23505", {
      detail: "Key (username)=(rahasia-1) already exists.",
    });
    const result = safeError(
      new DrizzleQueryError("insert into users values ($1, $2)", ["rahasia-1", "x\n    at rahasia-2"], cause),
    );
    assert.equal(result.message, "Failed query: insert into users values ($1, $2)");
    assert.equal(result.cause?.code, "23505");
    assert.match(result.stack ?? "", /safe-error\.test/);
    assert.doesNotMatch(JSON.stringify(result), /rahasia/);
  });

  test("isian yang dikutip PostgreSQL disamarkan (kode 22xxx)", () => {
    const result = safeError(pgError('invalid input syntax for type integer: "rahasia"', "22P02"));
    assert.equal(result.message, 'invalid input syntax for type integer: "…"');
  });

  test("koneksi ditolak: AggregateError tanpa pesan memakai kodenya", () => {
    const error = Object.assign(new AggregateError([]), { code: "ECONNREFUSED" });
    assert.equal(safeError(error).message, "ECONNREFUSED");
  });

  test("yang dilempar bukan Error: isinya tidak dicatat", () => {
    assert.doesNotMatch(JSON.stringify(safeError("rahasia")), /rahasia/);
  });

  test("penyebab yang berputar tidak membuat macet", () => {
    const error = new Error("a");
    error.cause = error;
    assert.equal(safeError(error).cause?.cause?.cause?.cause, undefined);
  });
});
