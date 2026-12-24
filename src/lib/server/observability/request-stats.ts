// Metrik permintaan untuk panel Developer: berapa kali setiap halaman dibuka, berapa yang gagal, dan berapa lama.
// Hanya permintaan terakhir yang disimpan di RAM. Riwayat panjang bukan tugas aplikasi ini, melainkan alat
// pemantauan terpisah.
import { RingBuffer } from "./ring-buffer.js";

export type RequestSample = { method: string; route: string; status: number; ms: number };

export type RouteStats = {
  key: string;
  method: string;
  route: string;
  count: number;
  errors: number;
  /** Separuh permintaan selesai dalam waktu ini. */
  medianMs: number;
  /** 95 dari 100 permintaan selesai dalam waktu ini. Lebih jujur daripada rata-rata. */
  p95Ms: number;
  maxMs: number;
};

export const SAMPLE_SIZE = 2000;
const samples = new RingBuffer<RequestSample>(SAMPLE_SIZE);
let total = 0;

export function recordRequest(sample: RequestSample) {
  total += 1;
  samples.push(sample);
}

export const requestTotal = () => total;
export const requestSamples = () => samples.newestFirst();

/** Persentil dengan cara nearest-rank. `sorted` harus sudah urut dari kecil. */
export function percentile(sorted: readonly number[], p: number) {
  if (sorted.length === 0) return 0;
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
}

/** Ringkasan per halaman, yang p95-nya paling lambat lebih dulu. */
export function summarizeRoutes(list: readonly RequestSample[]): RouteStats[] {
  const groups = Map.groupBy(list, (s) => `${s.method} ${s.route}`);
  return [...groups]
    .map(([key, group]) => {
      const times = group.map((s) => s.ms).sort((a, b) => a - b);
      return {
        key,
        method: group[0].method,
        route: group[0].route,
        count: group.length,
        errors: group.filter((s) => s.status >= 500).length,
        medianMs: percentile(times, 50),
        p95Ms: percentile(times, 95),
        maxMs: times[times.length - 1],
      };
    })
    .sort((a, b) => b.p95Ms - a.p95Ms);
}
