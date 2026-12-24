import { test } from "node:test";
import assert from "node:assert/strict";
import { logs, SeverityNumber, type LogRecord } from "@opentelemetry/api";
import { forwardLog } from "./otel-log";

// `logs` harus berasal dari `@opentelemetry/api`, paket yang juga dipakai SDK. Jika tidak, log hilang tanpa pesan error.
test("baris log pino diteruskan lengkap dengan tingkat dan keterangannya", () => {
  const records: LogRecord[] = [];
  logs.setGlobalLoggerProvider({
    getLogger: () => ({ emit: (record: LogRecord) => void records.push(record), enabled: () => true }),
  });
  try {
    forwardLog('{"level":50,"time":1798128815078,"requestId":"4a39653a","err":{"code":"42P01"},"msg":"Error tak terduga"}\n');
  } finally {
    logs.disable();
  }
  assert.deepEqual(records, [
    {
      timestamp: 1798128815078,
      severityNumber: SeverityNumber.ERROR,
      severityText: "error",
      body: "Error tak terduga",
      attributes: { requestId: "4a39653a", err: { code: "42P01" } },
    },
  ]);
});
