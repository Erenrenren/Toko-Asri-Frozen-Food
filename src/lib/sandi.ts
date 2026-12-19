// Penilaian kekuatan kata sandi untuk meteran di form daftar. Hanya panduan tampilan:
// syarat minimal tetap 6 karakter seperti di server.
export type KekuatanSandi = { skor: 0 | 1 | 2 | 3 | 4; label: string; saran?: string }

const LABEL = ['Terlalu pendek', 'Lemah', 'Cukup', 'Kuat', 'Sangat kuat'] as const

export function nilaiSandi(sandi: string): KekuatanSandi {
  if (sandi.length < 6) return { skor: 0, label: LABEL[0], saran: 'Minimal 6 karakter.' }
  let poin = 0
  if (sandi.length >= 10) poin++
  if (/[a-z]/.test(sandi) && /[A-Z]/.test(sandi)) poin++
  if (/\d/.test(sandi)) poin++
  if (/[^A-Za-z0-9]/.test(sandi)) poin++
  if (/^(.)\1+$/.test(sandi) || /^(123456|password|qwerty)/i.test(sandi)) poin = 0
  const skor = Math.max(1, Math.min(4, poin)) as 1 | 2 | 3 | 4
  const saran =
    skor >= 3 ? undefined : sandi.length < 10 ? 'Tambah panjang jadi 10 karakter atau lebih.' : 'Campur huruf besar, angka, atau simbol.'
  return { skor, label: LABEL[skor], saran }
}
