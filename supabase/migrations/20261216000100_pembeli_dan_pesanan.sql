-- Toko Asri Frozen Food (Single-Store) · Akses Pembeli, Katalog Aman, & Alur Pesanan Pembeli.
-- Aman dijalankan ulang sebagian dan tidak mengubah/merusak skema ERP/SCM/CRM yang ada.

-- 1. Tambah peran 'pembeli' ke peran_enum (harus di luar transaksi eksplisit pada Postgres).
alter type peran_enum add value if not exists 'pembeli';

-- 2. Tautan opsional pelanggan CRM ke akun login pembeli (1 user <-> 1 customer).
alter table customers add column if not exists user_id uuid references auth.users (id) on delete set null;
create unique index if not exists customers_user_id_uq on customers (user_id) where user_id is not null;

-- 3. Perketat RLS tabel internal agar peran 'pembeli' TIDAK bisa membaca HPP/harga_beli/batch internal langsung.
drop policy if exists products_baca on products;
create policy products_baca on products for select
  using (current_peran()::text in ('pemilik', 'kasir', 'staf_gudang'));

drop policy if exists locations_baca on storage_locations;
create policy locations_baca on storage_locations for select
  using (current_peran()::text in ('pemilik', 'kasir', 'staf_gudang'));

drop policy if exists batches_baca on batches;
create policy batches_baca on batches for select
  using (current_peran()::text in ('pemilik', 'kasir', 'staf_gudang'));

-- 4. Tabel pesanan pembeli (terhubung ke transaksi ERP `sales` saat selesai).
create table if not exists customer_orders (
  id uuid primary key default gen_random_uuid(),
  nomor bigint generated always as identity,
  user_id uuid not null references auth.users (id) on delete restrict,
  customer_id uuid references customers (id) on delete set null,
  nama_pembeli text not null check (btrim(nama_pembeli) <> ''),
  telepon text,
  metode_bayar text not null check (metode_bayar in ('tunai', 'qris', 'transfer')),
  metode_ambil text not null default 'ambil_toko' check (metode_ambil in ('ambil_toko', 'antar_lokal')),
  alamat_kirim text,
  catatan text,
  status text not null default 'menunggu' check (status in ('menunggu', 'diproses', 'siap_diambil', 'selesai', 'dibatalkan')),
  total numeric not null check (total >= 0),
  sale_id uuid unique references sales (id) on delete set null,
  alasan_batal text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_customer_orders_user_created on customer_orders (user_id, created_at desc);
create index if not exists idx_customer_orders_status_created on customer_orders (status, created_at desc);

create table if not exists customer_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references customer_orders (id) on delete cascade,
  product_id uuid not null references products (id) on delete restrict,
  nama_produk text not null,
  satuan text not null,
  qty int not null check (qty > 0),
  harga_jual numeric not null check (harga_jual >= 0),
  subtotal numeric not null check (subtotal >= 0)
);
create index if not exists idx_customer_order_items_order on customer_order_items (order_id);
create index if not exists idx_customer_order_items_product on customer_order_items (product_id);

alter table customer_orders enable row level security;
alter table customer_order_items enable row level security;

drop policy if exists customer_orders_baca on customer_orders;
create policy customer_orders_baca on customer_orders for select
  using (user_id = auth.uid() or current_peran()::text in ('pemilik', 'kasir'));

drop policy if exists customer_order_items_baca on customer_order_items;
create policy customer_order_items_baca on customer_order_items for select
  using (exists (select 1 from customer_orders o where o.id = order_id));

revoke all on customer_orders, customer_order_items from anon;
revoke insert, update, delete on customer_orders, customer_order_items from authenticated;
grant select on customer_orders, customer_order_items to authenticated;

-- 5. Katalog aman untuk publik & pembeli (hanya harga_jual & stok tersedia; TANPA harga_beli/HPP/supplier).
create or replace function katalog_toko()
returns table (
  product_id uuid,
  sku text,
  nama text,
  satuan text,
  harga_jual numeric,
  stok_tersedia int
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
    greatest(coalesce(l.qty, 0) - coalesce(t.qty, 0), 0)::int as stok_tersedia
  from products p
  left join layak l on l.product_id = p.id
  left join terpesan t on t.product_id = p.id
  where p.aktif = true
  order by (greatest(coalesce(l.qty, 0) - coalesce(t.qty, 0), 0) = 0), p.nama;
$$;

-- 6. Registrasi mandiri akun pembeli (aman: hanya membuat peran 'pembeli', tidak pernah mengubah akun pengelola).
create or replace function daftar_pembeli(
  p_nama text,
  p_telepon text default null,
  p_alamat text default null
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as
$$
declare
  v_uid uuid := auth.uid();
  v_nama text := btrim(coalesce(p_nama, ''));
  v_tel text := normalisasi_telepon(p_telepon);
  v_email text;
  v_ada_peran text;
  v_cust uuid;
begin
  if v_uid is null then raise exception 'Silakan masuk terlebih dahulu'; end if;
  if v_nama = '' then raise exception 'Nama lengkap wajib diisi'; end if;

  select peran::text into v_ada_peran from profiles where id = v_uid;
  if v_ada_peran is not null and v_ada_peran <> 'pembeli' then
    raise exception 'Akun pengelola tidak dapat diubah menjadi akun pembeli';
  end if;

  if v_ada_peran is null then
    insert into profiles (id, nama, peran) values (v_uid, v_nama, 'pembeli'::peran_enum);
  else
    update profiles set nama = v_nama where id = v_uid;
  end if;

  select email into v_email from auth.users where id = v_uid;

  select id into v_cust from customers where user_id = v_uid;
  if v_cust is null and v_tel is not null then
    select id into v_cust from customers where telepon = v_tel and user_id is null limit 1;
  end if;

  if v_cust is null then
    insert into customers (nama, telepon, email, alamat, user_id)
    values (v_nama, v_tel, v_email, nullif(btrim(coalesce(p_alamat, '')), ''), v_uid)
    returning id into v_cust;
  else
    update customers
       set user_id = v_uid,
           nama = v_nama,
           telepon = coalesce(v_tel, telepon),
           email = coalesce(v_email, email),
           alamat = coalesce(nullif(btrim(coalesce(p_alamat, '')), ''), alamat),
           aktif = true
     where id = v_cust;
  end if;

  return v_cust;
end $$;

-- 7. Buat pesanan pembeli dengan validasi stok tersedia atomik.
create or replace function buat_pesanan_pembeli(
  p_items jsonb,
  p_metode_bayar text,
  p_metode_ambil text default 'ambil_toko',
  p_alamat_kirim text default null,
  p_catatan text default null
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as
$$
declare
  v_uid uuid := auth.uid();
  v_peran text := current_peran()::text;
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_nama text;
  v_tel text;
  v_cust uuid;
  v_order uuid;
  v_total numeric := 0;
  e jsonb; q numeric; r record;
  v_prod products%rowtype;
  v_layak int; v_terpesan int; v_tersedia int;
begin
  if v_uid is null or v_peran <> 'pembeli' then
    raise exception 'Hanya akun pembeli yang dapat membuat pesanan di halaman toko';
  end if;
  if p_metode_bayar is null or p_metode_bayar not in ('tunai', 'qris', 'transfer') then
    raise exception 'Metode pembayaran tidak valid';
  end if;
  if p_metode_ambil is null or p_metode_ambil not in ('ambil_toko', 'antar_lokal') then
    raise exception 'Metode pengambilan tidak valid';
  end if;
  if p_metode_ambil = 'antar_lokal' and btrim(coalesce(p_alamat_kirim, '')) = '' then
    raise exception 'Alamat pengiriman wajib diisi untuk pengantaran lokal';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang belanja kosong';
  end if;

  for e in select * from jsonb_array_elements(p_items) loop
    q := (e ->> 'qty')::numeric;
    if q is null or q <= 0 or q <> trunc(q) then
      raise exception 'Jumlah barang harus bilangan bulat lebih dari 0';
    end if;
  end loop;

  select nama into v_nama from profiles where id = v_uid;
  select id, telepon into v_cust, v_tel from customers where user_id = v_uid limit 1;
  if v_cust is null then
    v_cust := daftar_pembeli(coalesce(v_nama, 'Pembeli Toko Asri'), null, p_alamat_kirim);
    select telepon into v_tel from customers where id = v_cust;
  end if;

  insert into customer_orders (
    user_id, customer_id, nama_pembeli, telepon, metode_bayar, metode_ambil, alamat_kirim, catatan, status, total
  ) values (
    v_uid, v_cust, coalesce(v_nama, 'Pembeli'), v_tel, p_metode_bayar, p_metode_ambil,
    nullif(btrim(coalesce(p_alamat_kirim, '')), ''),
    nullif(btrim(coalesce(p_catatan, '')), ''),
    'menunggu', 0
  ) returning id into v_order;

  for r in
    select (x ->> 'product_id')::uuid as pid, sum((x ->> 'qty')::int) as qty
    from jsonb_array_elements(p_items) x group by 1 order by 1
  loop
    select * into v_prod from products where id = r.pid and aktif for share;
    if not found then raise exception 'Produk tidak ditemukan atau nonaktif'; end if;

    -- Kunci batch aktif untuk mencegah oversell bersamaan
    perform 1 from batches where product_id = r.pid and qty > 0 and tgl_kedaluwarsa > v_hari for update;
    select coalesce(sum(qty), 0)::int into v_layak
      from batches where product_id = r.pid and qty > 0 and tgl_kedaluwarsa > v_hari;
    select coalesce(sum(i.qty), 0)::int into v_terpesan
      from customer_order_items i
      join customer_orders o on o.id = i.order_id
     where i.product_id = r.pid and o.id <> v_order and o.status in ('menunggu', 'diproses', 'siap_diambil');

    v_tersedia := greatest(v_layak - v_terpesan, 0);
    if r.qty > v_tersedia then
      raise exception 'Stok % tidak mencukupi (tersedia % %)', v_prod.nama, v_tersedia, v_prod.satuan;
    end if;

    insert into customer_order_items (order_id, product_id, nama_produk, satuan, qty, harga_jual, subtotal)
    values (v_order, v_prod.id, v_prod.nama, v_prod.satuan, r.qty, v_prod.harga_jual, r.qty * v_prod.harga_jual);
    v_total := v_total + r.qty * v_prod.harga_jual;
  end loop;

  update customer_orders set total = v_total, updated_at = now() where id = v_order;
  return v_order;
end $$;

-- 8. Pembatalan oleh pembeli (hanya saat status masih 'menunggu').
create or replace function batal_pesanan_pembeli(p_order_id uuid, p_alasan text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as
$$
declare v_ord customer_orders%rowtype;
begin
  if auth.uid() is null or current_peran()::text <> 'pembeli' then
    raise exception 'Tidak diizinkan';
  end if;
  select * into v_ord from customer_orders where id = p_order_id and user_id = auth.uid() for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;
  if v_ord.status <> 'menunggu' then
    raise exception 'Pesanan yang sudah diproses tidak dapat dibatalkan sendiri';
  end if;
  update customer_orders
     set status = 'dibatalkan',
         alasan_batal = coalesce(nullif(btrim(coalesce(p_alasan, '')), ''), 'Dibatalkan oleh pembeli'),
         updated_at = now()
   where id = p_order_id;
end $$;

-- 9. Pemrosesan pesanan pembeli oleh Pemilik / Kasir.
--    Saat status -> 'selesai', otomatis memotong batch FEFO & mencatat penjualan ERP + poin CRM tanpa duplikasi.
create or replace function ubah_status_pesanan_pembeli(
  p_order_id uuid,
  p_status text,
  p_alasan text default null
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as
$$
declare
  v_peran text := current_peran()::text;
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_ord customer_orders%rowtype;
  v_sale uuid;
  v_total numeric := 0;
  v_poin int := 0;
  r record; b record;
  v_prod products%rowtype;
  v_perlu int; v_ambil int;
begin
  if v_peran is null or v_peran not in ('pemilik', 'kasir') then
    raise exception 'Tidak diizinkan: hanya pemilik atau kasir';
  end if;
  if p_status is null or p_status not in ('diproses', 'siap_diambil', 'selesai', 'dibatalkan') then
    raise exception 'Status tujuan tidak valid';
  end if;

  select * into v_ord from customer_orders where id = p_order_id for update;
  if not found then raise exception 'Pesanan tidak ditemukan'; end if;

  if v_ord.status in ('selesai', 'dibatalkan') then
    raise exception 'Pesanan sudah berstatus akhir (%)', v_ord.status;
  end if;

  if not (
    (v_ord.status = 'menunggu' and p_status in ('diproses', 'dibatalkan')) or
    (v_ord.status = 'diproses' and p_status in ('siap_diambil', 'selesai', 'dibatalkan')) or
    (v_ord.status = 'siap_diambil' and p_status in ('selesai', 'dibatalkan'))
  ) then
    raise exception 'Perubahan status dari % ke % tidak diizinkan', v_ord.status, p_status;
  end if;

  if p_status = 'dibatalkan' then
    update customer_orders
       set status = 'dibatalkan',
           alasan_batal = coalesce(nullif(btrim(coalesce(p_alasan, '')), ''), 'Dibatalkan oleh toko'),
           updated_at = now()
     where id = p_order_id;
    return null;
  end if;

  if p_status in ('diproses', 'siap_diambil') then
    update customer_orders set status = p_status, updated_at = now() where id = p_order_id;
    return null;
  end if;

  -- Status -> 'selesai': catat transaksi ERP (sales + sale_items FEFO) & poin pelanggan secara atomik.
  if v_ord.sale_id is not null then
    return v_ord.sale_id;
  end if;

  if v_ord.customer_id is not null then
    perform 1 from customers where id = v_ord.customer_id for update;
  end if;

  insert into sales (metode, total, bayar, kembalian, idempotency_key, request_hash, customer_id)
  values (v_ord.metode_bayar, 0, 0, 0, v_ord.id, md5('order:' || v_ord.id::text), v_ord.customer_id)
  returning id into v_sale;

  for r in
    select product_id, qty, harga_jual from customer_order_items
    where order_id = v_ord.id order by product_id
  loop
    select * into v_prod from products where id = r.product_id;
    v_perlu := r.qty;
    for b in
      select id, qty, harga_beli from batches
      where product_id = r.product_id and qty > 0 and tgl_kedaluwarsa > v_hari
      order by tgl_kedaluwarsa, id
      for update
    loop
      exit when v_perlu = 0;
      v_ambil := least(b.qty, v_perlu);
      update batches set qty = qty - v_ambil where id = b.id;
      insert into sale_items (sale_id, product_id, batch_id, qty, harga_jual, hpp_satuan)
      values (v_sale, r.product_id, b.id, v_ambil, r.harga_jual, coalesce(b.harga_beli, v_prod.harga_beli));
      v_perlu := v_perlu - v_ambil;
    end loop;
    if v_perlu > 0 then
      raise exception 'Stok % tidak mencukupi untuk menyelesaikan pesanan (tersisa %)', v_prod.nama, r.qty - v_perlu;
    end if;
    v_total := v_total + r.qty * r.harga_jual;
  end loop;

  v_poin := case when v_ord.customer_id is null then 0 else poin_dari(v_total) end;
  update sales set total = v_total, bayar = v_total, kembalian = 0, poin = v_poin where id = v_sale;

  if v_ord.customer_id is not null then
    update customers
       set poin = poin + v_poin,
           total_belanja = total_belanja + v_total,
           jumlah_transaksi = jumlah_transaksi + 1,
           terakhir_belanja = now(),
           tier = tier_dari(total_belanja + v_total)
     where id = v_ord.customer_id;
  end if;

  update customer_orders
     set status = 'selesai',
         total = v_total,
         sale_id = v_sale,
         updated_at = now()
   where id = p_order_id;

  return v_sale;
end $$;

revoke all on function katalog_toko() from public;
grant execute on function katalog_toko() to anon, authenticated;

revoke all on function daftar_pembeli(text, text, text),
  buat_pesanan_pembeli(jsonb, text, text, text, text),
  batal_pesanan_pembeli(uuid, text),
  ubah_status_pesanan_pembeli(uuid, text, text) from public, anon;
grant execute on function daftar_pembeli(text, text, text),
  buat_pesanan_pembeli(jsonb, text, text, text, text),
  batal_pesanan_pembeli(uuid, text),
  ubah_status_pesanan_pembeli(uuid, text, text) to authenticated;
