import type { ApiResponse } from "@/types/api";

export type ApiCallResult<T> =
  | { ok: true; data: T; message?: string }
  | { ok: false; message: string; details?: unknown };

/**
 * Pemanggil API untuk komponen client CRM & portal. Membaca envelope standar
 * `{ success, data, message }` / `{ success: false, error }` sehingga komponen
 * cukup menampilkan `message` bila gagal.
 */
export async function callApi<T>(
  url: string,
  init: { method: "GET" | "POST" | "PATCH" | "DELETE"; body?: unknown },
): Promise<ApiCallResult<T>> {
  try {
    const response = await fetch(url, {
      method: init.method,
      headers: init.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
    const payload = (await response.json()) as ApiResponse<T>;

    if (!payload.success) {
      return { ok: false, message: payload.error.message, details: payload.error.details };
    }
    if (!response.ok) {
      return { ok: false, message: "Permintaan gagal diproses." };
    }
    return { ok: true, data: payload.data, message: payload.message };
  } catch {
    return { ok: false, message: "Tidak dapat menghubungi server. Periksa koneksi Anda." };
  }
}

/** Ambil pesan validasi pertama per field dari error Zod (`error.flatten()`). */
export function firstFieldErrors(details: unknown): Record<string, string> {
  const fieldErrors =
    typeof details === "object" && details !== null && "fieldErrors" in details
      ? (details as { fieldErrors: Record<string, string[] | undefined> }).fieldErrors
      : {};
  return Object.fromEntries(
    Object.entries(fieldErrors)
      .filter(([, messages]) => messages && messages.length > 0)
      .map(([field, messages]) => [field, messages![0]]),
  );
}
