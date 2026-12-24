import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { percentile, summarizeRoutes, type RequestSample } from "./request-stats";
import { RingBuffer } from "./ring-buffer";

const sample = (route: string, ms: number, status = 200, method = "GET"): RequestSample => ({ method, route, status, ms });

describe("percentile", () => {
  const values = Array.from({ length: 100 }, (_, i) => i + 1);
  test("nearest-rank", () => {
    assert.equal(percentile(values, 50), 50);
    assert.equal(percentile(values, 95), 95);
    assert.equal(percentile([7], 95), 7);
  });
  test("daftar kosong", () => assert.equal(percentile([], 95), 0));
});

describe("summarizeRoutes", () => {
  test("dikelompokkan per metode dan alamat, p95 terlambat di atas", () => {
    const result = summarizeRoutes([sample("/a", 30), sample("/a", 10), sample("/b", 200), sample("/a", 50, 303, "POST")]);
    assert.deepEqual(
      result.map((r) => [r.key, r.count, r.medianMs, r.maxMs]),
      [
        ["GET /b", 1, 200, 200],
        ["POST /a", 1, 50, 50],
        ["GET /a", 2, 10, 30],
      ],
    );
  });
  test("hanya 5xx yang dihitung error, 404 tidak", () => {
    const [a] = summarizeRoutes([sample("/a", 1, 500), sample("/a", 1, 404), sample("/a", 1)]);
    assert.equal(a.errors, 1);
  });
});

test("RingBuffer membuang isi paling lama", () => {
  const buffer = new RingBuffer<number>(2);
  for (const n of [1, 2, 3]) buffer.push(n);
  assert.deepEqual(buffer.newestFirst(), [3, 2]);
});
