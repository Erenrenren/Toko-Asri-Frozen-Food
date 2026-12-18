-- Toko Asri Frozen Food (Single-Store) · Gambar produk untuk katalog pembeli.
-- Kolom gambar_url bersifat opsional: path aset lokal (mis. /produk/nugget-ayam.svg)
-- atau URL publik https. Katalog memakai fallback ikon bila gambar kosong/gagal dimuat.

alter table products add column if not exists gambar_url text;
comment on column products.gambar_url is
  'URL gambar produk untuk katalog (path lokal /produk/... atau URL publik https). Opsional.';

-- Isi gambar untuk produk contoh yang sudah ada tanpa menimpa URL yang diisi manual.
update products p
set gambar_url = v.url
from (values
  ('NGT-AYM-500',  '/produk/nugget-ayam.svg'),
  ('SSG-SPI-500',  '/produk/sosis-sapi.svg'),
  ('BKS-SPI-500',  '/produk/bakso-sapi.svg'),
  ('DMP-AYM-250',  '/produk/dumpling-ayam.svg'),
  ('KTG-GRG-1000', '/produk/kentang-goreng.svg'),
  ('CKN-KRP-500',  '/produk/chicken-katsu.svg'),
  ('AYM-POT-1000', '/produk/ayam-potong.svg'),
  ('IKN-DOR-500',  '/produk/ikan-dori.svg'),
  ('UDG-KPS-500',  '/produk/udang-kupas.svg'),
  ('CMI-RNG-500',  '/produk/cumi-ring.svg'),
  ('IKN-SLM-300',  '/produk/salmon-fillet.svg'),
  ('BKS-IKN-500',  '/produk/bakso-ikan.svg'),
  ('ESK-VAN-1000', '/produk/es-krim-vanilla.svg'),
  ('ESK-COK-1000', '/produk/es-krim-cokelat.svg'),
  ('ESK-STR-500',  '/produk/es-krim-stroberi.svg'),
  ('MOC-ASR-200',  '/produk/mochi-es-krim.svg'),
  ('ROT-PRT-400',  '/produk/roti-paratha.svg')
) as v(sku, url)
where p.sku = v.sku and p.gambar_url is null;

-- Fungsi diganti signature-nya (menambah kolom gambar_url), jadi harus di-drop dulu.
drop function if exists katalog_toko();
create function katalog_toko()
returns table (
  product_id uuid,
  sku text,
  nama text,
  satuan text,
  harga_jual numeric,
  stok_tersedia int,
  gambar_url text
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
    p.gambar_url
  from products p
  left join layak l on l.product_id = p.id
  left join terpesan t on t.product_id = p.id
  where p.aktif = true
  order by (greatest(coalesce(l.qty, 0) - coalesce(t.qty, 0), 0) = 0), p.nama;
$$;

revoke all on function katalog_toko() from public;
grant execute on function katalog_toko() to anon, authenticated;
