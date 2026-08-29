import { z } from "zod";

// Pesan validasi client-side: hanya UX (PRD §C.1); server tetap otoritatif (PRD §L).
export const loginSchema = z.object({
  email: z.string().min(1, "Email wajib diisi").email("Format email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export type LoginValues = z.infer<typeof loginSchema>;

// Miror validasi server (PRD §C.1): password min 8 + huruf & angka.
export const registerSchema = z
  .object({
    name: z.string().trim().min(1, "Nama wajib diisi"),
    email: z.string().min(1, "Email wajib diisi").email("Format email tidak valid"),
    password: z
      .string()
      .min(8, "Password minimal 8 karakter dengan huruf dan angka")
      .regex(
        /^(?=.*[A-Za-z])(?=.*\d)/,
        "Password minimal 8 karakter dengan huruf dan angka",
      ),
    confirm_password: z.string().min(1, "Konfirmasi password wajib diisi"),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirm_password"],
  });

export type RegisterValues = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: z.string().min(1, "Email wajib diisi").email("Format email tidak valid"),
});

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password minimal 8 karakter dengan huruf dan angka")
      .regex(
        /^(?=.*[A-Za-z])(?=.*\d)/,
        "Password minimal 8 karakter dengan huruf dan angka",
      ),
    confirm_password: z.string().min(1, "Konfirmasi password wajib diisi"),
  })
  .refine((v) => v.password === v.confirm_password, {
    message: "Konfirmasi password tidak cocok",
    path: ["confirm_password"],
  });

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

// Address (PRD §C.7): semua field wajib kecuali label (opsional),
// postal_code numerik. Pesan UX; server tetap otoritatif (PRD §L).
export const addressSchema = z.object({
  label: z.string().trim().optional(),
  recipient_name: z.string().trim().min(1, "Nama penerima wajib diisi"),
  phone: z.string().trim().min(1, "No. HP wajib diisi"),
  full_address: z.string().trim().min(1, "Alamat lengkap wajib diisi"),
  city: z.string().trim().min(1, "Kota wajib diisi"),
  province: z.string().trim().min(1, "Provinsi wajib diisi"),
  postal_code: z
    .string()
    .trim()
    .min(1, "Kode pos wajib diisi")
    .regex(/^\d+$/, "Kode pos harus angka"),
  is_default: z.boolean(),
});

export type AddressValues = z.infer<typeof addressSchema>;
