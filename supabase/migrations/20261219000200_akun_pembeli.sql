-- Data akun milik pembeli yang sedang masuk (nama, kontak, poin, tier).
-- RLS tabel customers hanya mengizinkan pemilik/kasir membaca, jadi pembeli membaca datanya sendiri
-- lewat fungsi baca-saja ini. Tidak mengubah RLS, trigger, atau RPC yang sudah ada.
-- BELUM dijalankan ke Supabase; jalankan lewat SQL Editor atau `supabase db push`.
create or replace function akun_pembeli()
returns table (
  nama text, telepon text, alamat text, poin integer, tier text,
  total_belanja numeric, jumlah_transaksi integer
)
language sql stable security definer set search_path = public, pg_temp as
$$
  select c.nama, c.telepon, c.alamat, c.poin::integer, c.tier::text, c.total_belanja::numeric, c.jumlah_transaksi::integer
  from customers c
  where c.user_id = auth.uid()
  limit 1
$$;

revoke all on function akun_pembeli() from public, anon;
grant execute on function akun_pembeli() to authenticated;
