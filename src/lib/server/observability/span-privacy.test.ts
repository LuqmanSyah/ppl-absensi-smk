import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { SpanStatusCode } from "@opentelemetry/api";
import { isMonitoring } from "./monitoring";
import { scrubSpan } from "./span-privacy";

type Span = Parameters<typeof scrubSpan>[0];

const span = (value: Partial<Span>): Span => ({
  attributes: {},
  events: [],
  status: { code: SpanStatusCode.UNSET },
  ...value,
});

describe("scrubSpan", () => {
  test("bagian alamat setelah ? dan # dibuang, atribut lain tetap", () => {
    const data = span({
      attributes: {
        "http.url": "http://sekolah.id/siswa/absen?token=RAHASIA",
        "url.full": "http://sekolah.id/admin/siswa?q=RAHASIA#RAHASIA",
        "sveltekit.load.result.location": "/login?next=RAHASIA",
        "http.route": "/siswa/absen",
        "db.query.text": 'select "id" from "users" where "id" = $1',
        "http.response.status_code": 200,
      },
    });
    scrubSpan(data);
    assert.deepEqual(data.attributes, {
      "http.url": "http://sekolah.id/siswa/absen",
      "url.full": "http://sekolah.id/admin/siswa",
      "sveltekit.load.result.location": "/login",
      "http.route": "/siswa/absen",
      "db.query.text": 'select "id" from "users" where "id" = $1',
      "http.response.status_code": 200,
    });
  });

  test("nilai query di pesan error Drizzle dibuang dari event dan status", () => {
    const message = "Failed query: select $1\nparams: RAHASIA";
    const data = span({
      status: { code: SpanStatusCode.ERROR, message },
      events: [
        {
          name: "exception",
          time: [0, 0],
          attributes: {
            "exception.type": "DrizzleQueryError",
            "exception.message": message,
            "exception.stacktrace": `Error: ${message}\n    at load (/app/a.js:1:2)`,
          },
        },
      ],
    });
    scrubSpan(data);
    assert.doesNotMatch(JSON.stringify(data), /RAHASIA/);
    assert.equal(data.status.message, "Failed query: select $1");
    assert.equal(data.events[0].attributes?.["exception.stacktrace"], "at load (/app/a.js:1:2)");
  });

  test("isian yang dikutip PostgreSQL disamarkan, termasuk di status yang tidak membawa kodenya", () => {
    const message = 'invalid input syntax for type integer: "RAHASIA"';
    const data = span({
      status: { code: SpanStatusCode.ERROR, message },
      events: [{ name: "exception", time: [0, 0], attributes: { "exception.type": "22P02", "exception.message": message } }],
    });
    scrubSpan(data);
    assert.equal(data.events[0].attributes?.["exception.message"], 'invalid input syntax for type integer: "…"');
    assert.equal(data.status.message, 'invalid input syntax for type integer: "…"');
  });
});

test("isMonitoring hanya untuk pemeriksaan kesehatan dan panel Developer", () => {
  for (const route of ["/healthz", "/dev", "/dev/error"]) assert.equal(isMonitoring(route), true, route);
  for (const route of ["/", "/admin", "/device", "undefined"]) assert.equal(isMonitoring(route), false, route);
});
