-- Toko Asri · Satuan dan kategori produk yang seragam (redesign UI/UX).
-- Form memakai dropdown; database menolak nilai di luar daftar agar data tidak bercabang
-- ("Pcs", "PCS", "pc" menjadi satu: "pcs"). Daftar ini sama dengan SATUAN_PRODUK dan
-- KATEGORI_PRODUK di src/lib/produk.ts.

-- 1) Rapikan satuan lama sebelum constraint dipasang.
update products set satuan = case
  when lower(trim(satuan)) in ('pcs', 'pc', 'pcs.', 'buah', 'biji') then 'pcs'
  when lower(trim(satuan)) in ('pack', 'pak', 'pck', 'bungkus') then 'pack'
  when lower(trim(satuan)) in ('kg', 'kilo', 'kilogram') then 'kg'
  when lower(trim(satuan)) in ('gram', 'gr', 'g') then 'gram'
  when lower(trim(satuan)) in ('box', 'kotak', 'dus', 'karton') then 'box'
  when lower(trim(satuan)) in ('liter', 'l', 'ltr') then 'liter'
  else 'pcs'
end
where satuan is distinct from lower(trim(satuan))
   or lower(trim(satuan)) not in ('pcs', 'pack', 'kg', 'gram', 'box', 'liter');

alter table products
  add constraint products_satuan_baku
  check (satuan in ('pcs', 'pack', 'kg', 'gram', 'box', 'liter'));

-- 2) Kategori produk untuk filter katalog dan grafik penjualan per kategori.
alter table products add column if not exists kategori text not null default 'Olahan siap saji';
alter table products
  add constraint products_kategori_baku
  check (kategori in ('Ayam & daging', 'Seafood', 'Olahan siap saji', 'Es krim & dessert', 'Sayur & kentang', 'Roti & adonan'));
comment on column products.kategori is 'Kategori baku untuk katalog pembeli dan laporan per kategori.';

-- Tebakan awal untuk produk yang sudah ada (bisa diubah lewat form produk).
update products set kategori = case
  when nama ~* '(es krim|mochi)' then 'Es krim & dessert'
  when nama ~* '(ikan|udang|cumi|salmon|dori|seafood)' then 'Seafood'
  when nama ~* '(kentang|sayur|buncis|jagung)' then 'Sayur & kentang'
  when nama ~* '(roti|paratha|adonan|pastry)' then 'Roti & adonan'
  when nama ~* '(nugget|dumpling|katsu|siomay)' then 'Olahan siap saji'
  when nama ~* '(ayam|sapi|daging|sosis|bakso)' then 'Ayam & daging'
  else kategori
end;

-- 3) Katalog pembeli ikut mengirim kategori (signature berubah, jadi drop lalu buat ulang).
drop function if exists katalog_toko();
create function katalog_toko()
returns table (
  product_id uuid,
  sku text,
  nama text,
  satuan text,
  harga_jual numeric,
  stok_tersedia int,
  gambar_url text,
  kategori text
)
language sql stable security definer set search_path = public, pg_temp as
$$
  with hari as (select (now() at time zone 'Asia/Jakarta')::date as tgl),
  layak as (
    select b.product_id, coalesce(sum(b.qty), 0)::int as qty
    from batches b, hari
    where b.qty > 0 and b.tgl_kedaluwarsa > hari.tgl
    group by b.product_id
  ),
  terpesan as (
    select i.product_id, coalesce(sum(i.qty), 0)::int as qty
    from customer_order_items i
    join customer_orders o on o.id = i.order_id
    where o.status in ('menunggu', 'diproses', 'siap_diambil')
    group by i.product_id
  )
  select
    p.id as product_id,
    p.sku,
    p.nama,
    p.satuan,
    p.harga_jual,
    greatest(coalesce(l.qty, 0) - coalesce(t.qty, 0), 0)::int as stok_tersedia,
    p.gambar_url,
    p.kategori
  from products p
  left join layak l on l.product_id = p.id
  left join terpesan t on t.product_id = p.id
  where p.aktif = true
  order by (greatest(coalesce(l.qty, 0) - coalesce(t.qty, 0), 0) = 0), p.nama;
$$;

revoke all on function katalog_toko() from public;
grant execute on function katalog_toko() to anon, authenticated;
