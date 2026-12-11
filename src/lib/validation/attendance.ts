import { z } from "zod";
import { dateField, removeInvisible } from "./common.js";

/** MD-01: absen manual oleh guru saat QR Code/HP/GPS siswa bermasalah. */
export const manualAttendanceSchema = z.object({
  status: z.enum(["HADIR", "TERLAMBAT"], { error: "Pilih status kehadiran." }),
  reason: z
    .string({ error: "Alasan wajib diisi." })
    .overwrite(removeInvisible)
    .trim()
    .min(5, "Tuliskan alasan minimal 5 karakter, misalnya: HP siswa mati.")
    .max(200, "Alasan maksimal 200 karakter."),
});

/** MD-10: catatan tindak lanjut Guru BK. Tanggal relatif terhadap hari ini dicek di server action. */
export const counselingNoteSchema = z.object({
  date: dateField("Tanggal"),
  note: z
    .string({ error: "Catatan wajib diisi." })
    .overwrite(removeInvisible)
    .trim()
    .min(5, "Catatan minimal 5 karakter.")
    .max(2000, "Catatan maksimal 2000 karakter."),
  status: z.enum(["DIPROSES", "SELESAI"], { error: "Pilih status." }),
});
