'use server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { defaultPathFor, type Peran } from '@/lib/roles'
import { susunAlamat, wilayahValid } from '@/lib/wilayah'
import { pesanGalatDaftar, pesanGalatMasuk, pesanGalatProfilPembeli } from '@/lib/galat-akun'

// Alamat dari form: jalan diketik, kecamatan & kelurahan dipilih dari dropdown.
// Mengembalikan null bila tidak diisi, atau pesan galat bila pasangan wilayah tidak valid.
function alamatDariForm(fd: FormData): { alamat: string | null; galat?: string } {
  const jalan = String(fd.get('alamat') ?? '').trim()
  const kecamatan = String(fd.get('kecamatan') ?? '').trim()
  const kelurahan = String(fd.get('kelurahan') ?? '').trim()
  if (!kecamatan && !kelurahan) return { alamat: jalan || null }
  if (!wilayahValid(kecamatan, kelurahan)) return { alamat: null, galat: 'Pilih kecamatan dan kelurahan dari daftar.' }
  return { alamat: susunAlamat(jalan, kelurahan, kecamatan) }
}

export async function login(formData: FormData) {
  const email = String(formData.get('email') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  if (!email || !password) redirect('/login?error=' + encodeURIComponent('Email dan kata sandi wajib diisi.'))
  const supabase = await createClient()
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) redirect('/login?error=' + encodeURIComponent(pesanGalatMasuk(error)))

  if (data.user) {
    const { data: profil } = await supabase
      .from('profiles')
      .select('peran')
      .eq('id', data.user.id)
      .maybeSingle()
    if (profil?.peran) {
      redirect(defaultPathFor(profil.peran as Peran))
    }
    redirect('/akun-belum-aktif')
  }
  redirect('/')
}

export async function daftarPembeliAction(formData: FormData) {
  const nama = String(formData.get('nama') ?? '').trim()
  const email = String(formData.get('email') ?? '').trim()
  const telepon = String(formData.get('telepon') ?? '').trim()
  const { alamat, galat: galatAlamat } = alamatDariForm(formData)
  const password = String(formData.get('password') ?? '')
  if (galatAlamat) redirect('/daftar?error=' + encodeURIComponent(galatAlamat))

  if (!nama || !email || password.length < 6) {
    redirect('/daftar?error=' + encodeURIComponent('Nama, email, dan kata sandi (minimal 6 karakter) wajib diisi.'))
  }

  const supabase = await createClient()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { nama } },
  })

  if (error) {
    redirect('/daftar?error=' + encodeURIComponent(pesanGalatDaftar(error)))
  }

  // Jika proyek Supabase langsung mengaktifkan sesi (tanpa konfirmasi email), daftarkan profil pembeli otomatis.
  if (data.session) {
    const { error: rpcErr } = await supabase.rpc('daftar_pembeli', {
      p_nama: nama,
      p_telepon: telepon || null,
      p_alamat: alamat,
    })
    if (rpcErr) {
      // Akun login sudah terbentuk; arahkan ke halaman aktivasi agar pembeli bisa menyelesaikannya tanpa daftar ulang.
      redirect('/akun-belum-aktif?error=' + encodeURIComponent(`Akun dibuat, tetapi profil pembeli belum siap: ${pesanGalatProfilPembeli(rpcErr)}`))
    }
    redirect('/toko?ok=' + encodeURIComponent('Akun pembeli siap digunakan. Selamat berbelanja!'))
  }

  redirect(
    '/login?ok=' +
      encodeURIComponent('Pendaftaran berhasil. Silakan verifikasi email lalu masuk untuk mengaktifkan akun pembeli.'),
  )
}

export async function aktifkanSebagaiPembeli(formData: FormData) {
  const nama = String(formData.get('nama') ?? '').trim()
  const telepon = String(formData.get('telepon') ?? '').trim()
  const { alamat, galat: galatAlamat } = alamatDariForm(formData)
  if (galatAlamat) redirect('/akun-belum-aktif?error=' + encodeURIComponent(galatAlamat))
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const namaFinal = nama || (user.user_metadata?.nama as string | undefined) || user.email?.split('@')[0] || 'Pembeli'
  const { error } = await supabase.rpc('daftar_pembeli', {
    p_nama: namaFinal,
    p_telepon: telepon || null,
    p_alamat: alamat,
  })
  if (error) {
    redirect('/akun-belum-aktif?error=' + encodeURIComponent(pesanGalatProfilPembeli(error)))
  }
  redirect('/toko')
}

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login?ok=' + encodeURIComponent('Kamu sudah keluar. Sampai jumpa lagi!'))
}
