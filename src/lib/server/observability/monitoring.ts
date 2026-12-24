/**
 * Pemeriksaan kesehatan (tiap 10 detik) dan panel Developer (memuat ulang sendiri) tidak ikut dihitung dan tidak
 * dibuatkan trace, supaya datanya menggambarkan pemakaian sekolah, bukan alat pemantaunya.
 */
export const isMonitoring = (route: string) => route === "/healthz" || route === "/dev" || route.startsWith("/dev/");
