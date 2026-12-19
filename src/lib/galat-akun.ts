// Menerjemahkan galat Supabase Auth dan RPC akun ke pesan Bahasa Indonesia yang bisa ditindaklanjuti pengguna.
type Galat = { message?: string; code?: string; status?: number } | null | undefined

export function pesanGalatMasuk(e: Galat): string {
  const m = e?.message ?? ''
  if (e?.code === 'email_not_confirmed' || /email not confirmed/i.test(m))
    return 'Email belum diverifikasi. Buka tautan verifikasi di kotak masuk email kamu, lalu coba masuk lagi.'
  if (e?.code === 'over_request_rate_limit' || /rate limit|too many/i.test(m))
    return 'Terlalu banyak percobaan masuk. Tunggu beberapa menit lalu coba lagi.'
  return 'Email atau kata sandi salah. Periksa lagi lalu coba ulang.'
}

export function pesanGalatDaftar(e: Galat): string {
  const m = e?.message ?? ''
  if (e?.code === 'user_already_exists' || /already registered|already exists/i.test(m))
    return 'Email ini sudah terdaftar. Silakan masuk dengan email tersebut.'
  if (e?.code === 'weak_password' || /password should be|weak password/i.test(m))
    return 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.'
  if (e?.code === 'email_address_invalid' || /invalid.*email|email.*invalid/i.test(m))
    return 'Format email tidak valid. Contoh: nama@email.com'
  if (/rate limit|too many/i.test(m)) return 'Terlalu banyak pendaftaran dari perangkat ini. Coba lagi beberapa menit lagi.'
  return m || 'Pendaftaran gagal. Coba lagi.'
}

// Galat dari RPC daftar_pembeli (menyiapkan profil pembeli).
export function pesanGalatProfilPembeli(e: Galat): string {
  const m = e?.message ?? ''
  if (e?.code === '23505' && /telepon/i.test(m))
    return 'Nomor WhatsApp ini sudah dipakai akun lain. Aktifkan akun tanpa nomor dulu, atau hubungi toko.'
  if (e?.code === '23514' && /telepon/i.test(m)) return 'Nomor WhatsApp harus nomor Indonesia (mis. 0812…).'
  return m || 'Gagal menyiapkan profil pembeli.'
}
