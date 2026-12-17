-- Toko Asri Frozen Food (Single-Store) · Aturan loyalitas: poin hanya untuk akumulasi & tier.
-- Tier pelanggan ditentukan oleh TOTAL POIN TERKUMPUL, bukan total belanja.
-- Tidak ada penukaran/redeem poin menjadi diskon atau potongan harga.

-- 1. Definisi ulang ambang tier dalam satuan poin.
--    1 poin = Rp10.000 transaksi; Silver >= 50 poin, Gold >= 200 poin.
--    Parameter diganti nama agar tidak lagi menyiratkan nominal rupiah.
drop function if exists tier_dari(numeric);
create function tier_dari(p_poin numeric) returns text
language sql immutable as
$$ select case when coalesce(p_poin, 0) >= 200 then 'gold'
               when coalesce(p_poin, 0) >= 50 then 'silver'
               else 'reguler' end $$;

comment on function tier_dari(numeric) is
  'Tier pelanggan dari total poin terkumpul: Silver >= 50 poin, Gold >= 200 poin. Poin tidak dapat ditukar diskon.';

-- 2. Trigger penjaga: tier SELALU diturunkan dari poin, apa pun nilai tier yang dikirim pemanggil.
--    Ini membuat aturan tetap benar walau ada RPC/seed lama yang masih menulis tier dari total belanja.
create or replace function trg_customers_tier() returns trigger
language plpgsql as
$$
begin
  new.tier := tier_dari(new.poin);
  return new;
end $$;

drop trigger if exists customers_tier on customers;
create trigger customers_tier
  before insert or update of poin, tier on customers
  for each row execute function trg_customers_tier();

-- 2b. RPC checkout & penyelesaian pesanan pembeli kini menghitung tier dari poin.
--     Trigger di atas tetap menjadi penjaga terakhir bila ada jalur lain yang menulis tier.
create or replace function checkout(p_items jsonb, p_metode text, p_bayar numeric, p_key uuid, p_customer uuid default null) returns uuid
language plpgsql security definer set search_path = public, pg_temp as
$$
declare
  v_peran peran_enum := current_peran();
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_sale uuid; v_ada sales%rowtype; v_hash text;
  v_total numeric := 0; v_poin int;
  e jsonb; q numeric;
  r record; b record;
  v_prod products%rowtype;
  v_perlu int; v_ambil int;
begin
  if v_peran is null or v_peran not in ('pemilik', 'kasir') then
    raise exception 'Tidak diizinkan: hanya pemilik atau kasir';
  end if;
  if p_key is null then raise exception 'Kunci transaksi wajib diisi'; end if;
  if p_metode is null or p_metode not in ('tunai', 'qris', 'transfer') then raise exception 'Metode pembayaran tidak valid'; end if;
  if p_bayar is null or p_bayar < 0 then raise exception 'Jumlah bayar tidak valid'; end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Keranjang kosong';
  end if;
  for e in select * from jsonb_array_elements(p_items) loop
    q := (e ->> 'qty')::numeric;
    if q is null or q <= 0 or q <> trunc(q) then raise exception 'Jumlah harus bilangan bulat lebih dari 0'; end if;
  end loop;

  -- sidik isi permintaan (baris digabung dan diurut) + pelanggan
  v_hash := md5(
    (select string_agg(pid::text || ':' || qty::text, ',' order by pid)
       from (select (x ->> 'product_id')::uuid as pid, sum(trunc((x ->> 'qty')::numeric))::bigint as qty
               from jsonb_array_elements(p_items) x group by 1) t)
    || '|' || p_metode || '|' || round(p_bayar, 2)::text || '|' || coalesce(p_customer::text, ''));

  -- Idempotensi DULU (sebelum status pelanggan): kirim ulang transaksi yang sudah tercatat mengembalikan
  -- penjualan itu, walau pelanggannya kini nonaktif. Kunci yang sama dengan isi/kasir berbeda ditolak.
  select * into v_ada from sales where idempotency_key = p_key;
  if found then
    if v_ada.kasir_id is distinct from auth.uid() or v_ada.request_hash is distinct from v_hash then
      raise exception 'Kunci transaksi sudah dipakai untuk transaksi lain';
    end if;
    return v_ada.id;
  end if;

  -- Kunci baris pelanggan sebelum batch (penjualan bersamaan ke pelanggan yang sama diserialkan).
  if p_customer is not null then
    perform 1 from customers where id = p_customer and aktif for update;
    if not found then
      -- transaksi bersamaan dengan kunci sama mungkin baru saja selesai: periksa ulang sebelum menolak
      select * into v_ada from sales where idempotency_key = p_key;
      if found and v_ada.kasir_id is not distinct from auth.uid() and v_ada.request_hash is not distinct from v_hash then
        return v_ada.id;
      end if;
      raise exception 'Pelanggan tidak ditemukan atau nonaktif';
    end if;
  end if;

  insert into sales (metode, total, bayar, kembalian, idempotency_key, request_hash, customer_id)
  values (p_metode, 0, 0, 0, p_key, v_hash, p_customer)
  on conflict (idempotency_key) do nothing
  returning id into v_sale;
  if v_sale is null then
    select * into v_ada from sales where idempotency_key = p_key;
    if v_ada.kasir_id is distinct from auth.uid() or v_ada.request_hash is distinct from v_hash then
      raise exception 'Kunci transaksi sudah dipakai untuk transaksi lain';
    end if;
    return v_ada.id;
  end if;

  for r in
    select (x ->> 'product_id')::uuid as pid, sum((x ->> 'qty')::int) as qty
    from jsonb_array_elements(p_items) x group by 1 order by 1
  loop
    select * into v_prod from products where id = r.pid and aktif;
    if not found then raise exception 'Produk tidak ditemukan atau nonaktif'; end if;
    v_perlu := r.qty;
    for b in
      select id, qty, harga_beli from batches
      where product_id = r.pid and qty > 0 and tgl_kedaluwarsa > v_hari
      order by tgl_kedaluwarsa, id
      for update
    loop
      exit when v_perlu = 0;
      v_ambil := least(b.qty, v_perlu);
      update batches set qty = qty - v_ambil where id = b.id;
      insert into sale_items (sale_id, product_id, batch_id, qty, harga_jual, hpp_satuan)
      values (v_sale, r.pid, b.id, v_ambil, v_prod.harga_jual, coalesce(b.harga_beli, v_prod.harga_beli));
      v_perlu := v_perlu - v_ambil;
    end loop;
    if v_perlu > 0 then
      raise exception 'Stok % tidak cukup (layak jual tersisa %)', v_prod.nama, r.qty - v_perlu;
    end if;
    v_total := v_total + r.qty * v_prod.harga_jual;
  end loop;

  if p_bayar < v_total then raise exception 'Pembayaran kurang dari total'; end if;
  if p_metode <> 'tunai' and p_bayar <> v_total then raise exception 'Pembayaran non-tunai harus sama dengan total'; end if;

  v_poin := case when p_customer is null then 0 else poin_dari(v_total) end;
  update sales set total = v_total, bayar = p_bayar, kembalian = p_bayar - v_total, poin = v_poin where id = v_sale;
  if p_customer is not null then
    update customers
       set poin = poin + v_poin,
           total_belanja = total_belanja + v_total,
           jumlah_transaksi = jumlah_transaksi + 1,
           terakhir_belanja = now(),
           tier = tier_dari(poin + v_poin)
     where id = p_customer;
  end if;
  return v_sale;
end $$;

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
           tier = tier_dari(poin + v_poin)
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

-- 3. Backfill data lama agar tier langsung konsisten dengan poin yang sudah terkumpul.
update customers
   set tier = tier_dari(poin)
 where tier is distinct from tier_dari(poin);

-- 4. Pemeriksa integritas: tier harus sesuai poin (bukan total belanja).
create or replace function cek_integritas()
returns table (kode text, nama text, ok boolean, jumlah_masalah int, contoh text)
language plpgsql stable security definer set search_path = public, pg_temp as
$$
#variable_conflict use_column
begin
  if current_peran() is distinct from 'pemilik' then raise exception 'Tidak diizinkan: hanya pemilik'; end if;
  return query
  with m as (
    -- ERP -> CRM: poin pelanggan = jumlah poin penjualannya
    select 'poin_pelanggan'::text as kode, 'Poin pelanggan sama dengan jumlah poin penjualannya'::text as nama, c.id::text as ref
    from customers c where c.poin <> coalesce((select sum(s.poin) from sales s where s.customer_id = c.id), 0)
    union all
    -- ERP -> CRM: total belanja dan jumlah transaksi
    select 'belanja_pelanggan', 'Total belanja dan jumlah transaksi pelanggan sama dengan penjualannya', c.id::text
    from customers c
    where c.total_belanja <> coalesce((select sum(s.total) from sales s where s.customer_id = c.id), 0)
       or c.jumlah_transaksi <> (select count(*) from sales s where s.customer_id = c.id)
    union all
    -- CRM: tier sesuai total poin terkumpul
    select 'tier_pelanggan', 'Tier pelanggan sesuai total poin terkumpul', c.id::text
    from customers c where c.tier <> tier_dari(c.poin)
    union all
    -- ERP: total penjualan = jumlah item
    select 'total_penjualan', 'Total penjualan sama dengan jumlah item (qty x harga jual)', s.id::text
    from sales s where s.total <> coalesce((select sum(si.qty * si.harga_jual) from sale_items si where si.sale_id = s.id), 0)
    union all
    -- SCM/ERP: stok tidak negatif
    select 'stok_negatif', 'Tidak ada batch dengan stok negatif', b.id::text
    from batches b where b.qty < 0
    union all
    -- SCM: penerimaan PO konsisten
    select 'penerimaan_po', 'Penerimaan PO tidak melebihi pesanan dan PO diterima tidak punya sisa', x.po_id::text
    from (
      select i.po_id from purchase_order_items i where i.qty_diterima > i.qty_pesan
      union
      select o.id from purchase_orders o where o.status = 'diterima'
        and exists (select 1 from purchase_order_items i where i.po_id = o.id and i.qty_diterima < i.qty_pesan)
    ) x
    union all
    -- SCM: paling banyak satu saran aktif per produk
    select 'saran_ganda', 'Paling banyak satu saran pembelian aktif per produk', g.product_id::text
    from purchase_suggestions g where g.status in ('terbuka', 'dipesan')
    group by g.product_id having count(*) > 1
  ),
  daftar(kode, nama) as (values
    ('poin_pelanggan', 'Poin pelanggan sama dengan jumlah poin penjualannya'),
    ('belanja_pelanggan', 'Total belanja dan jumlah transaksi pelanggan sama dengan penjualannya'),
    ('tier_pelanggan', 'Tier pelanggan sesuai total poin terkumpul'),
    ('total_penjualan', 'Total penjualan sama dengan jumlah item (qty x harga jual)'),
    ('stok_negatif', 'Tidak ada batch dengan stok negatif'),
    ('penerimaan_po', 'Penerimaan PO tidak melebihi pesanan dan PO diterima tidak punya sisa'),
    ('saran_ganda', 'Paling banyak satu saran pembelian aktif per produk'))
  select d.kode, d.nama, count(m.ref) = 0, count(m.ref)::int,
         coalesce((select string_agg(t.ref, ', ') from (select m2.ref from m m2 where m2.kode = d.kode order by m2.ref limit 3) t), '')
  from daftar d left join m on m.kode = d.kode
  group by d.kode, d.nama
  order by d.kode;
end $$;

revoke all on function cek_integritas() from public, anon;
grant execute on function cek_integritas() to authenticated;
