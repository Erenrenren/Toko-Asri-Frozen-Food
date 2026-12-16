import { NextResponse, type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'
import { canAccess, defaultPathFor, type Peran } from '@/lib/roles'

function redirectTo(request: NextRequest, path: string, from: NextResponse) {
  const res = NextResponse.redirect(new URL(path, request.url))
  from.cookies.getAll().forEach((c) => res.cookies.set(c))
  return res
}

const PUBLIK = ['/login', '/daftar', '/toko']

export async function proxy(request: NextRequest) {
  const { response, user, supabase } = await updateSession(request)
  const path = request.nextUrl.pathname

  if (!user) {
    // Pengunjung publik boleh melihat halaman masuk, daftar pembeli, dan katalog toko (/toko) tanpa mengekspos data internal.
    if (PUBLIK.includes(path)) return response
    if (path.startsWith('/api/')) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 })
    }
    return redirectTo(request, '/login', response)
  }

  const { data: profil } = await supabase.from('profiles').select('peran').eq('id', user.id).maybeSingle()
  if (!profil) {
    if (path === '/akun-belum-aktif' || path === '/toko') return response
    return redirectTo(request, '/akun-belum-aktif', response)
  }

  const peran = profil.peran as Peran
  const berandaPeran = defaultPathFor(peran)

  if (path === '/login' || path === '/daftar' || path === '/akun-belum-aktif') {
    return redirectTo(request, berandaPeran, response)
  }

  if (!canAccess(peran, path)) {
    if (path.startsWith('/api/')) {
      return NextResponse.json({ error: 'Tidak diizinkan mengakses endpoint ini.' }, { status: 403 })
    }
    return redirectTo(request, berandaPeran, response)
  }

  return response
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
