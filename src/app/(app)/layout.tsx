import { redirect } from 'next/navigation'
import { AppShell } from '@/components/shell/app-shell'
import { getSessionProfile } from '@/lib/auth'
import { NAMA_PERAN, kelompokMenu } from '@/lib/nav'
import { menuFor } from '@/lib/roles'
import { logout } from '../login/actions'
import { createClient } from '@/lib/supabase/server'

// Kerangka aplikasi: menu tetap ditentukan roles.ts (hak akses tidak berubah); komponen klien hanya menampilkannya.
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profil = await getSessionProfile()
  if (!profil) redirect('/login')
  if (profil.peran === 'pembeli') redirect('/toko')
  const menu = menuFor(profil.peran)
  // Lencana jumlah pesanan pembeli yang menunggu konfirmasi, hanya untuk peran yang punya menu Pesanan.
  let lencana: Record<string, number> = {}
  if (menu.some((m) => m.href === '/pesanan')) {
    const supabase = await createClient()
    const { count } = await supabase.from('customer_orders').select('id', { count: 'exact', head: true }).eq('status', 'menunggu')
    lencana = { '/pesanan': count ?? 0 }
  }
  return (
    <AppShell nama={profil.nama} peran={NAMA_PERAN[profil.peran]} kelompok={kelompokMenu(menu)} keluar={logout} lencana={lencana}>
      {children}
    </AppShell>
  )
}
