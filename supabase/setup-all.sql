-- ============================================================================
-- Toko Asri - setup lengkap untuk proyek Supabase BARU (demo).
-- Gabungan seluruh migration + seed. Tempel di SQL Editor lalu Run.
-- PERINGATAN: bagian seed menghapus data transaksi/pelanggan yang ada.
-- ============================================================================


-- >>> 20261119000100_scm_schema.sql >>>
-- Toko Asri Â· Tahap 1 (SCM): skema, RLS, trigger saran pembelian, RPC.

create type peran_enum as enum ('pemilik', 'kasir', 'staf_gudang');

create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nama text not null,
  peran peran_enum not null
);

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  kontak text,
  telepon text,
  alamat text,
  aktif boolean not null default true
);

create table storage_locations (
  id uuid primary key default gen_random_uuid(),
  nama text not null,
  tipe text not null check (tipe in ('freezer', 'chiller', 'kering')),
  suhu_min numeric,
  suhu_maks numeric
);

create table products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  nama text not null,
  satuan text not null default 'pcs',
  supplier_id uuid references suppliers (id),
  harga_beli numeric not null default 0 check (harga_beli >= 0),
  harga_jual numeric not null default 0 check (harga_jual >= 0),
  min_stock int not null default 0 check (min_stock >= 0),
  reorder_qty int not null default 1 check (reorder_qty > 0),
  aktif boolean not null default true
);

create table batches (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id),
  location_id uuid not null references storage_locations (id),
  kode_batch text not null,
  qty int not null check (qty >= 0),
  tgl_kedaluwarsa date not null,
  tgl_masuk date not null default current_date,
  unique (product_id, kode_batch)
);
create index on batches (product_id);
create index on batches (tgl_kedaluwarsa);

create table purchase_orders (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references suppliers (id),
  status text not null default 'draft' check (status in ('draft', 'dipesan', 'diterima', 'dibatalkan')),
  dibuat_oleh uuid default auth.uid(),
  created_at timestamptz not null default now()
);

create table purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  po_id uuid not null references purchase_orders (id) on delete cascade,
  product_id uuid not null references products (id),
  qty_pesan int not null check (qty_pesan > 0),
  qty_diterima int not null default 0 check (qty_diterima >= 0 and qty_diterima <= qty_pesan),
  harga_beli numeric not null default 0 check (harga_beli >= 0)
);
create index on purchase_order_items (po_id);

create table purchase_suggestions (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products (id),
  qty_disarankan int not null check (qty_disarankan > 0),
  status text not null default 'terbuka' check (status in ('terbuka', 'dipesan', 'diabaikan', 'selesai')),
  po_id uuid references purchase_orders (id),
  created_at timestamptz not null default now()
);
create unique index one_open_suggestion on purchase_suggestions (product_id) where status in ('terbuka', 'dipesan');

-- ---------- Peran ----------
create function current_peran() returns peran_enum
language sql stable security definer set search_path = public as
$$ select peran from profiles where id = auth.uid() $$;

create function require_gudang() returns void
language plpgsql stable security definer set search_path = public as
$$ begin
  if current_peran() is null or current_peran() not in ('pemilik', 'staf_gudang') then
    raise exception 'Tidak diizinkan: hanya pemilik atau staf gudang';
  end if;
end $$;

-- ---------- RLS ----------
alter table profiles enable row level security;
alter table suppliers enable row level security;
alter table storage_locations enable row level security;
alter table products enable row level security;
alter table batches enable row level security;
alter table purchase_orders enable row level security;
alter table purchase_order_items enable row level security;
alter table purchase_suggestions enable row level security;

create policy profiles_baca on profiles for select using (id = auth.uid() or current_peran() = 'pemilik');
create policy profiles_tulis on profiles for all using (current_peran() = 'pemilik') with check (current_peran() = 'pemilik');

-- baca oleh semua peran yang punya profil; tulis oleh pemilik/staf gudang
create policy products_baca on products for select using (current_peran() is not null);
create policy locations_baca on storage_locations for select using (current_peran() is not null);
create policy batches_baca on batches for select using (current_peran() is not null);
create policy products_tulis on products for all using (current_peran() in ('pemilik', 'staf_gudang')) with check (current_peran() in ('pemilik', 'staf_gudang'));
create policy locations_tulis on storage_locations for all using (current_peran() in ('pemilik', 'staf_gudang')) with check (current_peran() in ('pemilik', 'staf_gudang'));
create policy batches_tulis on batches for all using (current_peran() in ('pemilik', 'staf_gudang')) with check (current_peran() in ('pemilik', 'staf_gudang'));

-- hanya pemilik/staf gudang
create policy suppliers_semua on suppliers for all using (current_peran() in ('pemilik', 'staf_gudang')) with check (current_peran() in ('pemilik', 'staf_gudang'));
-- PO dan itemnya hanya dibaca langsung; perubahan lewat RPC (create_po, set_po_status, receive_goods)
create policy po_baca on purchase_orders for select using (current_peran() in ('pemilik', 'staf_gudang'));
create policy po_items_baca on purchase_order_items for select using (current_peran() in ('pemilik', 'staf_gudang'));
create policy saran_semua on purchase_suggestions for all using (current_peran() in ('pemilik', 'staf_gudang')) with check (current_peran() in ('pemilik', 'staf_gudang'));

grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on purchase_orders, purchase_order_items from authenticated;

-- ---------- Saran pembelian ----------
create function refresh_suggestion(p_product uuid) returns void
language plpgsql security definer set search_path = public as
$$
declare v_stock int; v_min int; v_reorder int; v_aktif boolean;
begin
  select min_stock, reorder_qty, aktif into v_min, v_reorder, v_aktif from products where id = p_product;
  if not found then return; end if;
  select coalesce(sum(qty), 0) into v_stock from batches where product_id = p_product;
  if v_aktif and v_stock <= v_min then
    insert into purchase_suggestions (product_id, qty_disarankan)
    select p_product, v_reorder
    where not exists (select 1 from purchase_suggestions where product_id = p_product and status in ('terbuka', 'dipesan'))
    on conflict do nothing;  -- transaksi bersamaan: indeks unik one_open_suggestion menjadi pagar terakhir
  elsif v_stock > v_min or not v_aktif then
    update purchase_suggestions set status = 'selesai' where product_id = p_product and status = 'terbuka';
  end if;
end $$;

create function trg_batches_saran() returns trigger
language plpgsql security definer set search_path = public as
$$ begin
  if tg_op <> 'INSERT' then perform refresh_suggestion(old.product_id); end if;
  if tg_op <> 'DELETE' and (tg_op = 'INSERT' or new.product_id <> old.product_id) then perform refresh_suggestion(new.product_id); end if;
  return null;
end $$;
create trigger batches_saran after insert or update or delete on batches
  for each row execute function trg_batches_saran();

create function trg_products_saran() returns trigger
language plpgsql security definer set search_path = public as
$$ begin perform refresh_suggestion(new.id); return null; end $$;
create trigger products_saran after insert or update of min_stock, reorder_qty, aktif on products
  for each row execute function trg_products_saran();

-- ---------- RPC ----------
create function create_po(p_supplier uuid, p_items jsonb) returns uuid
language plpgsql security definer set search_path = public as
$$
declare v_po uuid; it jsonb; v_prod products%rowtype; v_qty int;
begin
  perform require_gudang();
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'PO harus memiliki minimal satu item';
  end if;
  insert into purchase_orders (supplier_id) values (p_supplier) returning id into v_po;
  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := (it ->> 'qty')::int;
    if v_qty is null or v_qty <= 0 then raise exception 'Jumlah pesan harus lebih dari 0'; end if;
    select * into v_prod from products where id = (it ->> 'product_id')::uuid;
    if not found then raise exception 'Produk tidak ditemukan'; end if;
    if v_prod.supplier_id is distinct from p_supplier then raise exception 'Produk % bukan dari pemasok ini', v_prod.nama; end if;
    insert into purchase_order_items (po_id, product_id, qty_pesan, harga_beli)
    values (v_po, v_prod.id, v_qty, coalesce((it ->> 'harga_beli')::numeric, v_prod.harga_beli));
  end loop;
  return v_po;
end $$;

create function create_po_from_suggestion(p_suggestion uuid) returns uuid
language plpgsql security definer set search_path = public as
$$
declare v_s purchase_suggestions%rowtype; v_prod products%rowtype; v_po uuid;
begin
  perform require_gudang();
  select * into v_s from purchase_suggestions where id = p_suggestion for update;
  if not found or v_s.status <> 'terbuka' then raise exception 'Saran tidak ditemukan atau sudah diproses'; end if;
  select * into v_prod from products where id = v_s.product_id;
  if v_prod.supplier_id is null then raise exception 'Produk % belum memiliki pemasok', v_prod.nama; end if;
  v_po := create_po(v_prod.supplier_id, jsonb_build_array(jsonb_build_object(
    'product_id', v_prod.id, 'qty', v_s.qty_disarankan, 'harga_beli', v_prod.harga_beli)));
  update purchase_suggestions set status = 'dipesan', po_id = v_po where id = p_suggestion;
  return v_po;
end $$;

create function set_po_status(p_po uuid, p_status text) returns void
language plpgsql security definer set search_path = public as
$$
declare v_status text;
begin
  perform require_gudang();
  select status into v_status from purchase_orders where id = p_po for update;
  if not found then raise exception 'PO tidak ditemukan'; end if;
  if not ((v_status = 'draft' and p_status in ('dipesan', 'dibatalkan'))
       or (v_status = 'dipesan' and p_status = 'dibatalkan')) then
    raise exception 'Perubahan status dari % ke % tidak diizinkan', v_status, p_status;
  end if;
  update purchase_orders set status = p_status where id = p_po;
end $$;

create function receive_goods(p_po uuid, p_items jsonb) returns void
language plpgsql security definer set search_path = public as
$$
declare v_po purchase_orders%rowtype; it jsonb; v_item purchase_order_items%rowtype; v_qty int;
begin
  perform require_gudang();
  select * into v_po from purchase_orders where id = p_po for update;
  if not found then raise exception 'PO tidak ditemukan'; end if;
  if v_po.status <> 'dipesan' then raise exception 'PO harus berstatus dipesan untuk menerima barang'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Tidak ada item yang diterima';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := (it ->> 'qty')::int;
    select * into v_item from purchase_order_items
      where id = (it ->> 'item_id')::uuid and po_id = p_po for update;
    if not found then raise exception 'Item bukan bagian dari PO ini'; end if;
    if v_qty is null or v_qty <= 0 then raise exception 'Jumlah diterima harus lebih dari 0'; end if;
    if v_qty > v_item.qty_pesan - v_item.qty_diterima then
      raise exception 'Jumlah diterima melebihi sisa pesanan (sisa %)', v_item.qty_pesan - v_item.qty_diterima;
    end if;
    if (it ->> 'tgl_kedaluwarsa') is null
       or (it ->> 'tgl_kedaluwarsa')::date <= (now() at time zone 'Asia/Jakarta')::date then
      raise exception 'Tanggal kedaluwarsa wajib diisi dan harus setelah hari ini (WIB)';
    end if;
    insert into batches (product_id, location_id, kode_batch, qty, tgl_kedaluwarsa)
    values (v_item.product_id, (it ->> 'location_id')::uuid, it ->> 'kode_batch', v_qty, (it ->> 'tgl_kedaluwarsa')::date);
    update purchase_order_items set qty_diterima = qty_diterima + v_qty where id = v_item.id;
  end loop;
  if not exists (select 1 from purchase_order_items where po_id = p_po and qty_diterima < qty_pesan) then
    update purchase_orders set status = 'diterima' where id = p_po;
    update purchase_suggestions set status = 'selesai' where po_id = p_po and status = 'dipesan';
    -- stok bisa masih <= minimum setelah penerimaan: periksa ulang agar saran baru muncul
    perform refresh_suggestion(product_id) from purchase_order_items where po_id = p_po;
  end if;
end $$;

-- Pembatalan PO: tolak bila sudah ada barang diterima; saran terkait kembali terbuka.
create function trg_po_batal() returns trigger
language plpgsql security definer set search_path = public as
$$ begin
  if new.status = 'dibatalkan' and old.status <> 'dibatalkan' then
    if exists (select 1 from purchase_order_items where po_id = new.id and qty_diterima > 0) then
      raise exception 'PO yang sudah menerima barang tidak dapat dibatalkan';
    end if;
    update purchase_suggestions set status = 'terbuka', po_id = null where po_id = new.id and status = 'dipesan';
  end if;
  return null;
end $$;
create trigger po_batal after update of status on purchase_orders
  for each row execute function trg_po_batal();

revoke all on function require_gudang(), refresh_suggestion(uuid), trg_po_batal() from public, anon, authenticated;
revoke all on function current_peran(),
  create_po(uuid, jsonb), create_po_from_suggestion(uuid), set_po_status(uuid, text), receive_goods(uuid, jsonb) from public, anon;
grant execute on function current_peran(), create_po(uuid, jsonb), create_po_from_suggestion(uuid), set_po_status(uuid, text), receive_goods(uuid, jsonb) to authenticated;

-- >>> 20261120000100_saran_diabaikan.sql >>>
-- Perbaikan: saran pembelian yang diabaikan tidak dibuat ulang selama stok masih <= minimum.
-- Saat stok pulih (> minimum), saran yang terbuka/diabaikan ditutup sehingga siklus berikutnya mulai bersih.
create or replace function refresh_suggestion(p_product uuid) returns void
language plpgsql security definer set search_path = public as
$$
declare v_stock int; v_min int; v_reorder int; v_aktif boolean;
begin
  select min_stock, reorder_qty, aktif into v_min, v_reorder, v_aktif from products where id = p_product;
  if not found then return; end if;
  select coalesce(sum(qty), 0) into v_stock from batches where product_id = p_product;
  if v_aktif and v_stock <= v_min then
    insert into purchase_suggestions (product_id, qty_disarankan)
    select p_product, v_reorder
    where not exists (select 1 from purchase_suggestions where product_id = p_product and status in ('terbuka', 'dipesan', 'diabaikan'))
    on conflict do nothing;
  elsif v_stock > v_min or not v_aktif then
    update purchase_suggestions set status = 'selesai' where product_id = p_product and status in ('terbuka', 'diabaikan');
  end if;
end $$;

-- >>> 20261120000200_erp_schema.sql >>>
-- Toko Asri Â· Tahap 2 (ERP): biaya per batch, penjualan, penyesuaian stok, RLS.

alter table batches add column harga_beli numeric check (harga_beli >= 0);
update batches b set harga_beli = p.harga_beli from products p where p.id = b.product_id and b.harga_beli is null;

create table sales (
  id uuid primary key default gen_random_uuid(),
  nomor bigint generated always as identity,
  kasir_id uuid default auth.uid(),
  metode text not null check (metode in ('tunai', 'qris', 'transfer')),
  total numeric not null check (total >= 0),
  bayar numeric not null check (bayar >= 0),
  kembalian numeric not null check (kembalian >= 0),
  idempotency_key uuid not null unique,
  created_at timestamptz not null default now()
);
create index on sales (created_at);

create table sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references sales (id) on delete cascade,
  product_id uuid not null references products (id),
  batch_id uuid not null references batches (id),
  qty int not null check (qty > 0),
  harga_jual numeric not null check (harga_jual >= 0),
  hpp_satuan numeric not null check (hpp_satuan >= 0)
);
create index on sale_items (sale_id);

create table stock_adjustments (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references batches (id),
  product_id uuid not null references products (id),
  qty_sebelum int not null check (qty_sebelum >= 0),
  qty_sesudah int not null check (qty_sesudah >= 0),
  alasan text not null check (alasan in ('rusak', 'kedaluwarsa', 'hilang', 'koreksi')),
  catatan text,
  nilai numeric not null default 0,
  dibuat_oleh uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create index on stock_adjustments (created_at);

alter table sales enable row level security;
alter table sale_items enable row level security;
alter table stock_adjustments enable row level security;

create policy sales_baca on sales for select
  using (current_peran() = 'pemilik' or (current_peran() = 'kasir' and kasir_id = auth.uid()));
-- subquery ke sales ikut dibatasi RLS-nya sendiri (invoker)
create policy sale_items_baca on sale_items for select
  using (exists (select 1 from sales s where s.id = sale_id));
create policy adjustments_baca on stock_adjustments for select
  using (current_peran() in ('pemilik', 'staf_gudang'));

-- hanya baca langsung; perubahan lewat RPC (checkout, adjust_stock)
revoke all on sales, sale_items, stock_adjustments from anon;
revoke insert, update, delete on sales, sale_items, stock_adjustments from authenticated;
grant select on sales, sale_items, stock_adjustments to authenticated;

-- stok layak jual per produk: batch yang belum kedaluwarsa (tanggal kalender WIB)
create view stok_layak with (security_invoker = true) as
  select product_id, sum(qty)::int as stok
  from batches
  where qty > 0 and tgl_kedaluwarsa > (now() at time zone 'Asia/Jakarta')::date
  group by product_id;
grant select on stok_layak to authenticated;

-- receive_goods v2: menyimpan biaya per unit batch dari harga item PO
create or replace function receive_goods(p_po uuid, p_items jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as
$$
declare v_po purchase_orders%rowtype; it jsonb; v_item purchase_order_items%rowtype; v_qty int;
begin
  perform require_gudang();
  select * into v_po from purchase_orders where id = p_po for update;
  if not found then raise exception 'PO tidak ditemukan'; end if;
  if v_po.status <> 'dipesan' then raise exception 'PO harus berstatus dipesan untuk menerima barang'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Tidak ada item yang diterima';
  end if;
  for it in select * from jsonb_array_elements(p_items) loop
    v_qty := (it ->> 'qty')::int;
    select * into v_item from purchase_order_items
      where id = (it ->> 'item_id')::uuid and po_id = p_po for update;
    if not found then raise exception 'Item bukan bagian dari PO ini'; end if;
    if v_qty is null or v_qty <= 0 then raise exception 'Jumlah diterima harus lebih dari 0'; end if;
    if v_qty > v_item.qty_pesan - v_item.qty_diterima then
      raise exception 'Jumlah diterima melebihi sisa pesanan (sisa %)', v_item.qty_pesan - v_item.qty_diterima;
    end if;
    if (it ->> 'tgl_kedaluwarsa') is null
       or (it ->> 'tgl_kedaluwarsa')::date <= (now() at time zone 'Asia/Jakarta')::date then
      raise exception 'Tanggal kedaluwarsa wajib diisi dan harus setelah hari ini (WIB)';
    end if;
    insert into batches (product_id, location_id, kode_batch, qty, tgl_kedaluwarsa, harga_beli)
    values (v_item.product_id, (it ->> 'location_id')::uuid, it ->> 'kode_batch', v_qty, (it ->> 'tgl_kedaluwarsa')::date, v_item.harga_beli);
    update purchase_order_items set qty_diterima = qty_diterima + v_qty where id = v_item.id;
  end loop;
  if not exists (select 1 from purchase_order_items where po_id = p_po and qty_diterima < qty_pesan) then
    update purchase_orders set status = 'diterima' where id = p_po;
    update purchase_suggestions set status = 'selesai' where po_id = p_po and status = 'dipesan';
    perform refresh_suggestion(product_id) from purchase_order_items where po_id = p_po;
  end if;
end $$;

-- >>> 20261120000300_erp_checkout.sql >>>
-- Toko Asri Â· Tahap 2 (ERP): checkout kasir. FEFO per batch, atomik, idempoten.
create function checkout(p_items jsonb, p_metode text, p_bayar numeric, p_key uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as
$$
declare
  v_peran peran_enum := current_peran();
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_sale uuid;
  v_total numeric := 0;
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
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then raise exception 'Keranjang kosong'; end if;
  -- validasi tiap baris SEBELUM digabung (agar 0.5 + 0.5 tidak lolos)
  for e in select * from jsonb_array_elements(p_items) loop
    q := (e ->> 'qty')::numeric;
    if q is null or q <= 0 or q <> trunc(q) then raise exception 'Jumlah harus bilangan bulat lebih dari 0'; end if;
  end loop;

  -- idempotensi: kunci sama (termasuk transaksi bersamaan) mengembalikan transaksi yang sudah ada
  insert into sales (metode, total, bayar, kembalian, idempotency_key)
  values (p_metode, 0, 0, 0, p_key)
  on conflict (idempotency_key) do nothing
  returning id into v_sale;
  if v_sale is null then
    select id into v_sale from sales where idempotency_key = p_key;
    return v_sale;
  end if;

  -- urut menurut product_id agar dua kasir dengan keranjang campuran tidak saling deadlock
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
  update sales set total = v_total, bayar = p_bayar, kembalian = p_bayar - v_total where id = v_sale;
  return v_sale;
end $$;

revoke all on function checkout(jsonb, text, numeric, uuid) from public, anon;
grant execute on function checkout(jsonb, text, numeric, uuid) to authenticated;

-- >>> 20261120000400_erp_adjust_report.sql >>>
-- Toko Asri Â· Tahap 2 (ERP): penyesuaian stok dan laporan keuangan.
create function adjust_stock(p_batch uuid, p_qty_baru int, p_alasan text, p_catatan text default null) returns void
language plpgsql security definer set search_path = public, pg_temp as
$$
declare v_b batches%rowtype; v_biaya numeric;
begin
  perform require_gudang();
  if p_qty_baru is null or p_qty_baru < 0 then raise exception 'Jumlah baru harus bilangan bulat â‰¥ 0'; end if;
  if p_alasan is null or p_alasan not in ('rusak', 'kedaluwarsa', 'hilang', 'koreksi') then raise exception 'Alasan penyesuaian tidak valid'; end if;
  select * into v_b from batches where id = p_batch for update;
  if not found then raise exception 'Batch tidak ditemukan'; end if;
  if p_qty_baru = v_b.qty then raise exception 'Jumlah baru sama dengan jumlah saat ini'; end if;
  if p_qty_baru > v_b.qty and p_alasan <> 'koreksi' then
    raise exception 'Penambahan stok hanya boleh dengan alasan koreksi';
  end if;
  select coalesce(v_b.harga_beli, harga_beli) into v_biaya from products where id = v_b.product_id;
  update batches set qty = p_qty_baru where id = p_batch;
  insert into stock_adjustments (batch_id, product_id, qty_sebelum, qty_sesudah, alasan, catatan, nilai)
  values (p_batch, v_b.product_id, v_b.qty, p_qty_baru, p_alasan, nullif(trim(p_catatan), ''), (v_b.qty - p_qty_baru) * v_biaya);
end $$;

create function laporan_keuangan(p_dari date, p_sampai date)
returns table (tanggal date, jumlah_transaksi int, penjualan numeric, hpp numeric, laba_kotor numeric, kerugian_stok numeric)
language plpgsql stable security definer set search_path = public, pg_temp as
$$
#variable_conflict use_column
begin
  if current_peran() is distinct from 'pemilik' then raise exception 'Tidak diizinkan: hanya pemilik'; end if;
  if p_dari is null or p_sampai is null or p_sampai < p_dari then raise exception 'Rentang tanggal tidak valid'; end if;
  if p_sampai - p_dari > 365 then raise exception 'Rentang laporan maksimal 366 hari'; end if;
  return query
  with hari as (select d::date as tgl from generate_series(p_dari, p_sampai, interval '1 day') d),
  jual as (
    select (created_at at time zone 'Asia/Jakarta')::date as tgl, count(*)::int as n, sum(total) as pj
    from sales where (created_at at time zone 'Asia/Jakarta')::date between p_dari and p_sampai group by 1),
  biaya as (
    select (sa.created_at at time zone 'Asia/Jakarta')::date as tgl, sum(si.qty * si.hpp_satuan) as h
    from sale_items si join sales sa on sa.id = si.sale_id
    where (sa.created_at at time zone 'Asia/Jakarta')::date between p_dari and p_sampai group by 1),
  rugi as (
    select (created_at at time zone 'Asia/Jakarta')::date as tgl, sum(nilai) as r
    from stock_adjustments where nilai > 0 and (created_at at time zone 'Asia/Jakarta')::date between p_dari and p_sampai group by 1)
  select hari.tgl, coalesce(jual.n, 0), coalesce(jual.pj, 0), coalesce(biaya.h, 0),
         coalesce(jual.pj, 0) - coalesce(biaya.h, 0), coalesce(rugi.r, 0)
  from hari left join jual on jual.tgl = hari.tgl left join biaya on biaya.tgl = hari.tgl left join rugi on rugi.tgl = hari.tgl
  order by hari.tgl;
end $$;

create function laporan_produk(p_dari date, p_sampai date)
returns table (product_id uuid, nama text, qty_terjual bigint, penjualan numeric, hpp numeric, laba_kotor numeric)
language plpgsql stable security definer set search_path = public, pg_temp as
$$
#variable_conflict use_column
begin
  if current_peran() is distinct from 'pemilik' then raise exception 'Tidak diizinkan: hanya pemilik'; end if;
  if p_dari is null or p_sampai is null or p_sampai < p_dari then raise exception 'Rentang tanggal tidak valid'; end if;
  if p_sampai - p_dari > 365 then raise exception 'Rentang laporan maksimal 366 hari'; end if;
  return query
  select p.id, p.nama, sum(si.qty)::bigint, sum(si.qty * si.harga_jual), sum(si.qty * si.hpp_satuan),
         sum(si.qty * (si.harga_jual - si.hpp_satuan))
  from sale_items si join sales sa on sa.id = si.sale_id join products p on p.id = si.product_id
  where (sa.created_at at time zone 'Asia/Jakarta')::date between p_dari and p_sampai
  group by p.id, p.nama
  order by sum(si.qty * (si.harga_jual - si.hpp_satuan)) desc, p.nama;
end $$;

revoke all on function adjust_stock(uuid, int, text, text), laporan_keuangan(date, date), laporan_produk(date, date) from public, anon;
grant execute on function adjust_stock(uuid, int, text, text), laporan_keuangan(date, date), laporan_produk(date, date) to authenticated;

-- >>> 20261120000500_erp_hardening.sql >>>
-- Toko Asri Â· Tahap 2: hardening hasil tinjauan akhir.
--  1) checkout: keranjang NULL ditolak.
--  2) kunci idempotensi terikat pada isi transaksi dan kasir (sidik request_hash).
--  3) stok batch hanya berubah lewat RPC: tulis langsung ke batches dicabut (audit dan HPP tidak bisa dilewati).

alter table sales add column request_hash text;

create or replace function checkout(p_items jsonb, p_metode text, p_bayar numeric, p_key uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as
$$
declare
  v_peran peran_enum := current_peran();
  v_hari date := (now() at time zone 'Asia/Jakarta')::date;
  v_sale uuid; v_ada sales%rowtype; v_hash text;
  v_total numeric := 0;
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
  -- validasi tiap baris SEBELUM digabung (agar 0.5 + 0.5 tidak lolos)
  for e in select * from jsonb_array_elements(p_items) loop
    q := (e ->> 'qty')::numeric;
    if q is null or q <= 0 or q <> trunc(q) then raise exception 'Jumlah harus bilangan bulat lebih dari 0'; end if;
  end loop;

  -- sidik isi permintaan (baris digabung dan diurut) agar kunci tidak bisa dipakai ulang untuk isi lain
  v_hash := md5(
    (select string_agg(pid::text || ':' || qty::text, ',' order by pid)
       from (select (x ->> 'product_id')::uuid as pid, sum(trunc((x ->> 'qty')::numeric))::bigint as qty
               from jsonb_array_elements(p_items) x group by 1) t)
    || '|' || p_metode || '|' || round(p_bayar, 2)::text);

  -- idempotensi: kunci sama (termasuk transaksi bersamaan) hanya mengembalikan transaksi yang SAMA isinya dan kasirnya
  insert into sales (metode, total, bayar, kembalian, idempotency_key, request_hash)
  values (p_metode, 0, 0, 0, p_key, v_hash)
  on conflict (idempotency_key) do nothing
  returning id into v_sale;
  if v_sale is null then
    select * into v_ada from sales where idempotency_key = p_key;
    if v_ada.kasir_id is distinct from auth.uid() or v_ada.request_hash is distinct from v_hash then
      raise exception 'Kunci transaksi sudah dipakai untuk transaksi lain';
    end if;
    return v_ada.id;
  end if;

  -- urut menurut product_id agar dua kasir dengan keranjang campuran tidak saling deadlock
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
  update sales set total = v_total, bayar = p_bayar, kembalian = p_bayar - v_total where id = v_sale;
  return v_sale;
end $$;

-- batches: hanya baca langsung; perubahan lewat RPC (receive_goods, checkout, adjust_stock)
drop policy if exists batches_tulis on batches;
revoke insert, update, delete, truncate on batches from authenticated;

-- >>> 20261120000600_crm_schema.sql >>>
-- Toko Asri Â· Tahap 3 (CRM): pelanggan, poin, tier, segmentasi.

-- Aturan loyalitas (sumber tunggal; dicerminkan di src/lib/loyalty.ts dan diuji dengan angka yang sama):
--   1 poin per Rp10.000 (dibulatkan ke bawah per transaksi); tier dari total belanja kumulatif.
create function poin_dari(p_total numeric) returns int
language sql immutable as $$ select greatest(floor(coalesce(p_total, 0) / 10000), 0)::int $$;

create function tier_dari(p_total_belanja numeric) returns text
language sql immutable as
$$ select case when coalesce(p_total_belanja, 0) >= 2000000 then 'gold'
               when coalesce(p_total_belanja, 0) >= 500000 then 'silver'
               else 'reguler' end $$;

-- Telepon: hanya digit, awalan 0 -> 62 ('+' dan pemisah dibuang). Kosong -> null.
create function normalisasi_telepon(p text) returns text
language plpgsql immutable as
$$
declare d text;
begin
  if p is null or btrim(p) = '' then return null; end if;
  d := regexp_replace(p, '\D', '', 'g');
  if d = '' then raise exception 'Nomor telepon tidak valid'; end if;
  if left(d, 1) = '0' then d := '62' || substr(d, 2); end if;
  return d;
end $$;

create table customers (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (btrim(nama) <> ''),
  telepon text,
  email text,
  alamat text,
  catatan text,
  aktif boolean not null default true,
  tgl_daftar timestamptz not null default now(),
  poin int not null default 0 check (poin >= 0),
  total_belanja numeric not null default 0 check (total_belanja >= 0),
  jumlah_transaksi int not null default 0 check (jumlah_transaksi >= 0),
  terakhir_belanja timestamptz,
  tier text not null default 'reguler' check (tier in ('reguler', 'silver', 'gold'))
);
create unique index customers_telepon_uq on customers (telepon);   -- null boleh banyak
create index on customers (tier);

create function trg_customers_telepon() returns trigger
language plpgsql as $$ begin new.telepon := normalisasi_telepon(new.telepon); return new; end $$;
create trigger customers_telepon before insert or update of telepon on customers
  for each row execute function trg_customers_telepon();

alter table sales add column customer_id uuid references customers (id);
alter table sales add column poin int not null default 0 check (poin >= 0);
create index on sales (customer_id);

alter table customers enable row level security;
create policy customers_baca on customers for select using (current_peran() in ('pemilik', 'kasir'));
create policy customers_tambah on customers for insert with check (current_peran() in ('pemilik', 'kasir'));
create policy customers_ubah on customers for update
  using (current_peran() in ('pemilik', 'kasir')) with check (current_peran() in ('pemilik', 'kasir'));

-- Hak per kolom: kolom hitungan (poin, total_belanja, jumlah_transaksi, terakhir_belanja, tier, tgl_daftar)
-- hanya berubah lewat RPC checkout; tanpa delete (pelanggan dinonaktifkan, bukan dihapus).
revoke all on customers from authenticated, anon;
grant select on customers to authenticated;
grant insert (nama, telepon, email, alamat, catatan) on customers to authenticated;
grant update (nama, telepon, email, alamat, catatan, aktif) on customers to authenticated;

-- Segmentasi (hanya pemilik): tier x aktivitas, tanggal kalender WIB.
create view pelanggan_segmen with (security_invoker = true) as
select c.id, c.nama, c.telepon, c.tier, c.poin, c.total_belanja, c.jumlah_transaksi, c.terakhir_belanja, c.tgl_daftar,
       h.sejak_belanja as hari_sejak_belanja,
       case when c.terakhir_belanja is null then (case when h.sejak_daftar <= 30 then 'baru' else 'tidak_aktif' end)
            when h.sejak_belanja <= 30 then 'aktif'
            when h.sejak_belanja <= 90 then 'berisiko'
            else 'tidak_aktif' end as aktivitas
from customers c
cross join lateral (
  select (now() at time zone 'Asia/Jakarta')::date - (c.tgl_daftar at time zone 'Asia/Jakarta')::date as sejak_daftar,
         case when c.terakhir_belanja is null then null
              else (now() at time zone 'Asia/Jakarta')::date - (c.terakhir_belanja at time zone 'Asia/Jakarta')::date end as sejak_belanja
) h
where c.aktif and current_peran() = 'pemilik';
grant select on pelanggan_segmen to authenticated;

-- >>> 20261120000700_crm_checkout.sql >>>
-- Toko Asri Â· Tahap 3 (CRM): checkout v3. Pelanggan opsional; poin, total belanja, dan tier
-- diperbarui dalam transaksi database yang sama dengan penjualan.
drop function checkout(jsonb, text, numeric, uuid);

create function checkout(p_items jsonb, p_metode text, p_bayar numeric, p_key uuid, p_customer uuid default null) returns uuid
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
  -- validasi tiap baris SEBELUM digabung (agar 0.5 + 0.5 tidak lolos)
  for e in select * from jsonb_array_elements(p_items) loop
    q := (e ->> 'qty')::numeric;
    if q is null or q <= 0 or q <> trunc(q) then raise exception 'Jumlah harus bilangan bulat lebih dari 0'; end if;
  end loop;

  -- Kunci baris pelanggan PERTAMA (sebelum batch): penjualan bersamaan ke pelanggan yang sama diserialkan
  -- sehingga hitungan tidak hilang, dan kirim ulang berkunci sama menunggu lalu melihat transaksi yang sudah ada.
  if p_customer is not null then
    perform 1 from customers where id = p_customer and aktif for update;
    if not found then raise exception 'Pelanggan tidak ditemukan atau nonaktif'; end if;
  end if;

  -- sidik isi permintaan (baris digabung dan diurut) + pelanggan
  v_hash := md5(
    (select string_agg(pid::text || ':' || qty::text, ',' order by pid)
       from (select (x ->> 'product_id')::uuid as pid, sum(trunc((x ->> 'qty')::numeric))::bigint as qty
               from jsonb_array_elements(p_items) x group by 1) t)
    || '|' || p_metode || '|' || round(p_bayar, 2)::text || '|' || coalesce(p_customer::text, ''));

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

  -- urut menurut product_id agar dua kasir dengan keranjang campuran tidak saling deadlock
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
           tier = tier_dari(total_belanja + v_total)
     where id = p_customer;
  end if;
  return v_sale;
end $$;

revoke all on function checkout(jsonb, text, numeric, uuid, uuid) from public, anon;
grant execute on function checkout(jsonb, text, numeric, uuid, uuid) to authenticated;

-- >>> 20261120000800_crm_riwayat.sql >>>
-- Toko Asri Â· Tahap 3 (CRM): riwayat belanja dan produk favorit pelanggan.
-- Menampilkan transaksi dari SEMUA kasir untuk satu pelanggan; tabel sales tetap tertutup bagi kasir lain.
create function riwayat_pelanggan(p_customer uuid, p_limit int default 50)
returns table (sale_id uuid, nomor bigint, waktu timestamptz, metode text, total numeric, poin int, jumlah_item bigint)
language plpgsql stable security definer set search_path = public, pg_temp as
$$
#variable_conflict use_column
begin
  if current_peran() is null or current_peran() not in ('pemilik', 'kasir') then
    raise exception 'Tidak diizinkan: hanya pemilik atau kasir';
  end if;
  return query
  select s.id, s.nomor, s.created_at, s.metode, s.total, s.poin,
         (select coalesce(sum(si.qty), 0) from sale_items si where si.sale_id = s.id)::bigint
  from sales s
  where s.customer_id = p_customer
  order by s.created_at desc, s.nomor desc
  limit greatest(1, least(coalesce(p_limit, 50), 200));
end $$;

create function produk_favorit_pelanggan(p_customer uuid, p_limit int default 5)
returns table (product_id uuid, nama text, qty bigint, total numeric)
language plpgsql stable security definer set search_path = public, pg_temp as
$$
#variable_conflict use_column
begin
  if current_peran() is null or current_peran() not in ('pemilik', 'kasir') then
    raise exception 'Tidak diizinkan: hanya pemilik atau kasir';
  end if;
  return query
  select p.id, p.nama, sum(si.qty)::bigint, sum(si.qty * si.harga_jual)
  from sales s
  join sale_items si on si.sale_id = s.id
  join products p on p.id = si.product_id
  where s.customer_id = p_customer
  group by p.id, p.nama
  order by sum(si.qty) desc, p.nama
  limit greatest(1, least(coalesce(p_limit, 5), 50));
end $$;

revoke all on function riwayat_pelanggan(uuid, int), produk_favorit_pelanggan(uuid, int) from public, anon;
grant execute on function riwayat_pelanggan(uuid, int), produk_favorit_pelanggan(uuid, int) to authenticated;

-- >>> 20261120000900_dashboard.sql >>>
-- Toko Asri Â· Tahap 4: RPC dashboard. Angka dihitung di database (sumber tunggal) dan diuji cocok
-- dengan laporan_keuangan / laporan_produk / stok_layak.

create function dashboard_ringkasan(p_dari date, p_sampai date)
returns table (penjualan numeric, hpp numeric, laba_kotor numeric, transaksi int, transaksi_member int, rata_transaksi numeric,
               kerugian_stok numeric, penjualan_sebelumnya numeric, laba_sebelumnya numeric, transaksi_sebelumnya int, pelanggan_baru int)
language plpgsql stable security definer set search_path = public, pg_temp as
$$
#variable_conflict use_column
declare v_n int; v_ps date; v_pd date;
begin
  if current_peran() is distinct from 'pemilik' then raise exception 'Tidak diizinkan: hanya pemilik'; end if;
  if p_dari is null or p_sampai is null or p_sampai < p_dari then raise exception 'Rentang tanggal tidak valid'; end if;
  if p_sampai - p_dari > 365 then raise exception 'Rentang maksimal 366 hari'; end if;
  v_n := p_sampai - p_dari + 1;
  v_ps := p_dari - 1;          -- pembanding: periode sebelumnya dengan jumlah hari yang sama
  v_pd := p_dari - v_n;
  return query
  with s as (
    select sa.total, sa.customer_id, (sa.created_at at time zone 'Asia/Jakarta')::date as tgl,
           coalesce((select sum(si.qty * si.hpp_satuan) from sale_items si where si.sale_id = sa.id), 0) as biaya
    from sales sa
    where (sa.created_at at time zone 'Asia/Jakarta')::date between v_pd and p_sampai)
  select
    coalesce(sum(s.total) filter (where s.tgl >= p_dari), 0),
    coalesce(sum(s.biaya) filter (where s.tgl >= p_dari), 0),
    coalesce(sum(s.total - s.biaya) filter (where s.tgl >= p_dari), 0),
    (count(*) filter (where s.tgl >= p_dari))::int,
    (count(*) filter (where s.tgl >= p_dari and s.customer_id is not null))::int,
    case when count(*) filter (where s.tgl >= p_dari) = 0 then 0::numeric
         else round(sum(s.total) filter (where s.tgl >= p_dari) / (count(*) filter (where s.tgl >= p_dari)), 2) end,
    (select coalesce(sum(sa2.nilai), 0) from stock_adjustments sa2
      where sa2.nilai > 0 and (sa2.created_at at time zone 'Asia/Jakarta')::date between p_dari and p_sampai),
    coalesce(sum(s.total) filter (where s.tgl <= v_ps), 0),
    coalesce(sum(s.total - s.biaya) filter (where s.tgl <= v_ps), 0),
    (count(*) filter (where s.tgl <= v_ps))::int,
    (select count(*)::int from customers c where (c.tgl_daftar at time zone 'Asia/Jakarta')::date between p_dari and p_sampai)
  from s;
end $$;

create function dashboard_stok()
returns table (nilai_persediaan numeric, nilai_kedaluwarsa numeric, produk_aktif int, produk_di_bawah_minimum int, produk_habis int,
               saran_terbuka int, batch_hampir_kedaluwarsa int, nilai_hampir_kedaluwarsa numeric, batch_kedaluwarsa int,
               po_menunggu int, nilai_po_menunggu numeric)
language plpgsql stable security definer set search_path = public, pg_temp as
$$
#variable_conflict use_column
declare v_peran peran_enum := current_peran(); v_hari date := (now() at time zone 'Asia/Jakarta')::date; v_pemilik boolean;
begin
  if v_peran is null or v_peran not in ('pemilik', 'staf_gudang') then raise exception 'Tidak diizinkan: hanya pemilik atau staf gudang'; end if;
  v_pemilik := v_peran = 'pemilik';
  return query
  with b as (
    select ba.product_id, ba.qty, ba.tgl_kedaluwarsa, ba.qty * coalesce(ba.harga_beli, p.harga_beli) as nilai
    from batches ba join products p on p.id = ba.product_id where ba.qty > 0),
  stok as (
    select p.id, p.min_stock,
           coalesce((select sum(ba.qty) from batches ba where ba.product_id = p.id), 0) as total,
           coalesce((select sum(ba.qty) from batches ba where ba.product_id = p.id and ba.qty > 0 and ba.tgl_kedaluwarsa > v_hari), 0) as layak
    from products p where p.aktif),
  po as (
    select count(distinct o.id)::int as n, coalesce(sum((i.qty_pesan - i.qty_diterima) * i.harga_beli), 0) as nilai
    from purchase_orders o left join purchase_order_items i on i.po_id = o.id where o.status = 'dipesan')
  select
    case when v_pemilik then (select coalesce(sum(b.nilai), 0) from b where b.tgl_kedaluwarsa > v_hari) end,
    case when v_pemilik then (select coalesce(sum(b.nilai), 0) from b where b.tgl_kedaluwarsa <= v_hari) end,
    (select count(*)::int from stok),
    (select count(*)::int from stok where stok.total <= stok.min_stock),
    (select count(*)::int from stok where stok.layak = 0),
    (select count(*)::int from purchase_suggestions where status = 'terbuka'),
    (select count(*)::int from b where b.tgl_kedaluwarsa > v_hari and b.tgl_kedaluwarsa <= v_hari + 14),
    case when v_pemilik then (select coalesce(sum(b.nilai), 0) from b where b.tgl_kedaluwarsa > v_hari and b.tgl_kedaluwarsa <= v_hari + 14) end,
    (select count(*)::int from b where b.tgl_kedaluwarsa <= v_hari),
    (select po.n from po),
    case when v_pemilik then (select po.nilai from po) end;
end $$;

create function pelanggan_teratas(p_dari date, p_sampai date, p_limit int default 5)
returns table (customer_id uuid, nama text, tier text, transaksi int, belanja numeric, poin int)
language plpgsql stable security definer set search_path = public, pg_temp as
$$
#variable_conflict use_column
begin
  if current_peran() is distinct from 'pemilik' then raise exception 'Tidak diizinkan: hanya pemilik'; end if;
  if p_dari is null or p_sampai is null or p_sampai < p_dari then raise exception 'Rentang tanggal tidak valid'; end if;
  if p_sampai - p_dari > 365 then raise exception 'Rentang maksimal 366 hari'; end if;
  return query
  select c.id, c.nama, c.tier, count(*)::int, sum(s.total), coalesce(sum(s.poin), 0)::int
  from sales s join customers c on c.id = s.customer_id
  where (s.created_at at time zone 'Asia/Jakarta')::date between p_dari and p_sampai
  group by c.id, c.nama, c.tier
  order by sum(s.total) desc, c.nama
  limit greatest(1, least(coalesce(p_limit, 5), 50));
end $$;

create function aktivitas_terbaru(p_limit int default 15)
returns table (waktu timestamptz, jenis text, judul text, rincian text, tautan text)
language plpgsql stable security definer set search_path = public, pg_temp as
$$
#variable_conflict use_column
begin
  if current_peran() is distinct from 'pemilik' then raise exception 'Tidak diizinkan: hanya pemilik'; end if;
  return query
  select a.waktu, a.jenis, a.judul, a.rincian, a.tautan from (
    select s.created_at as waktu, 'penjualan'::text as jenis, ('Penjualan #' || s.nomor)::text as judul,
           ('Rp' || replace(to_char(s.total, 'FM999,999,999,999'), ',', '.')
              || ' Â· ' || coalesce(c.nama, 'tamu')
              || case when s.customer_id is not null then ' Â· +' || s.poin || ' poin' else '' end)::text as rincian,
           ('/kasir/riwayat/' || s.id)::text as tautan
    from sales s left join customers c on c.id = s.customer_id
    union all
    select sa.created_at, 'penyesuaian_stok', 'Penyesuaian stok: ' || sa.alasan,
           p.nama || ' Â· ' || sa.qty_sebelum || ' â†’ ' || sa.qty_sesudah, '/gudang/penyesuaian'
    from stock_adjustments sa join products p on p.id = sa.product_id
    union all
    select g.created_at, 'saran_pembelian', 'Saran pembelian: ' || p.nama,
           'Disarankan pesan ' || g.qty_disarankan || ' Â· ' || g.status, '/gudang/saran'
    from purchase_suggestions g join products p on p.id = g.product_id
    where g.status <> 'selesai' or g.po_id is not null   -- saran tertutup otomatis tanpa PO hanyalah derau
    union all
    select o.created_at, 'po_dibuat', 'PO ke ' || sp.nama,
           o.status || ' Â· ' || (select count(*) from purchase_order_items i where i.po_id = o.id) || ' item', '/gudang/pembelian/' || o.id
    from purchase_orders o join suppliers sp on sp.id = o.supplier_id
    union all
    select c.tgl_daftar, 'pelanggan_baru', 'Pelanggan baru: ' || c.nama, coalesce(c.telepon, 'â€“'), '/pelanggan/' || c.id
    from customers c
  ) a
  order by a.waktu desc
  limit greatest(1, least(coalesce(p_limit, 15), 50));
end $$;

revoke all on function dashboard_ringkasan(date, date), dashboard_stok(), pelanggan_teratas(date, date, int), aktivitas_terbaru(int) from public, anon;
grant execute on function dashboard_ringkasan(date, date), dashboard_stok(), pelanggan_teratas(date, date, int), aktivitas_terbaru(int) to authenticated;

-- >>> 20261120001000_integritas.sql >>>
-- Toko Asri Â· Tahap 4: pemeriksa integritas lintas modul (hanya pemilik).
-- Setiap pemeriksaan mencari data yang tidak konsisten antara SCM, ERP, dan CRM.
create function cek_integritas()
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
    -- CRM: tier sesuai total belanja
    select 'tier_pelanggan', 'Tier pelanggan sesuai total belanja', c.id::text
    from customers c where c.tier <> tier_dari(c.total_belanja)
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
    ('tier_pelanggan', 'Tier pelanggan sesuai total belanja'),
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

-- >>> 20261120001100_integritas_minor.sql >>>
-- Toko Asri Â· Tahap 4 (Task 7): pelunasan temuan minor Tahap 3 yang menyangkut integritas data.
--  1) Telepon: normalisasi v2 (awalan 00 dibuang, awalan 8 diberi 62) + check format nomor Indonesia di database.
--  2) checkout: kunci idempotensi diperiksa SEBELUM status pelanggan, sehingga kirim ulang setelah pelanggan
--     dinonaktifkan mengembalikan penjualan semula (bukan galat menyesatkan).

create or replace function normalisasi_telepon(p text) returns text
language plpgsql immutable as
$$
declare d text;
begin
  if p is null or btrim(p) = '' then return null; end if;
  d := regexp_replace(p, '\D', '', 'g');
  if d = '' then raise exception 'Nomor telepon tidak valid'; end if;
  if left(d, 2) = '00' then d := substr(d, 3);                  -- awalan internasional 00
  elsif left(d, 1) = '0' then d := '62' || substr(d, 2);        -- 0812... -> 62812...
  end if;
  if left(d, 1) = '8' then d := '62' || d; end if;              -- 812... -> 62812...
  return d;
end $$;

-- Data lama: normalkan ulang. Nomor yang tidak valid atau bentrok dengan nomor lain dikosongkan,
-- tetapi nilai lamanya disimpan di catatan agar tidak ada informasi yang hilang.
with n as (
  select id, telepon as lama, normalisasi_telepon(telepon) as baru from customers where telepon is not null
)
update customers c
   set telepon = case when n.baru ~ '^62[0-9]{6,13}$'
                       and not exists (select 1 from customers o where o.id <> c.id and o.telepon = n.baru)
                      then n.baru else null end,
       catatan = case when n.baru ~ '^62[0-9]{6,13}$'
                       and not exists (select 1 from customers o where o.id <> c.id and o.telepon = n.baru)
                      then c.catatan
                      else concat_ws(' Â· ', nullif(c.catatan, ''), 'telepon lama: ' || n.lama) end
  from n
 where n.id = c.id and (n.baru is distinct from n.lama or n.baru !~ '^62[0-9]{6,13}$');

alter table customers add constraint customers_telepon_format check (telepon is null or telepon ~ '^62[0-9]{6,13}$');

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
           tier = tier_dari(total_belanja + v_total)
     where id = p_customer;
  end if;
  return v_sale;
end $$;

-- >>> 20261216000100_pembeli_dan_pesanan.sql >>>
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

-- >>> 20261217000100_poin_tier_konsisten.sql >>>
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

-- >>> 20261218000100_gambar_produk.sql >>>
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

-- >>> seed.sql >>>
-- Toko Asri Â· data contoh SCM (aman dijalankan ulang; menghapus data SCM lama).
-- Jalankan SETELAH migration, di proyek Supabase DEMO (bukan produksi).

-- Pesanan portal pembeli (bila migration pembeli sudah dijalankan) harus dihapus sebelum produk/pelanggan.
do $$ begin
  if to_regclass('public.customer_order_items') is not null then
    delete from customer_order_items;
    delete from customer_orders;
  end if;
end $$;

delete from sale_items;                -- riwayat penjualan dulu (mereferensikan batch dan produk)
delete from sales;
delete from customers;               -- setelah sales (sales.customer_id mereferensikan pelanggan)
delete from stock_adjustments;
delete from batches;                 -- trigger membuat saran, jadi hapus saran sesudahnya
delete from purchase_suggestions;
delete from purchase_order_items;
delete from purchase_orders;
delete from products;
delete from storage_locations;
delete from suppliers;

insert into suppliers (id, nama, kontak, telepon, alamat) values
  ('a0000000-0000-0000-0000-000000000001', 'PT Boga Beku Nusantara', 'Pak Hendra', '021-5550101', 'Jl. Industri Raya 12, Bekasi'),
  ('a0000000-0000-0000-0000-000000000002', 'CV Laut Segar Abadi', 'Bu Sari', '031-5550202', 'Pelabuhan Perikanan Blok C, Surabaya'),
  ('a0000000-0000-0000-0000-000000000003', 'PT Dingin Manis Sejahtera', 'Pak Rudi', '022-5550303', 'Jl. Soekarno-Hatta 88, Bandung');

insert into storage_locations (id, nama, tipe, suhu_min, suhu_maks) values
  ('b0000000-0000-0000-0000-000000000001', 'Freezer A', 'freezer', -22, -18),
  ('b0000000-0000-0000-0000-000000000002', 'Freezer B', 'freezer', -24, -20),
  ('b0000000-0000-0000-0000-000000000003', 'Chiller 1', 'chiller', 0, 4),
  ('b0000000-0000-0000-0000-000000000004', 'Rak Kering', 'kering', 20, 28);

insert into products (sku, nama, satuan, supplier_id, harga_beli, harga_jual, min_stock, reorder_qty, gambar_url) values
  ('NGT-AYM-500', 'Nugget Ayam 500 g',        'pack', 'a0000000-0000-0000-0000-000000000001', 28000, 36000, 30, 60, '/produk/nugget-ayam.svg'),
  ('SSG-SPI-500', 'Sosis Sapi 500 g',         'pack', 'a0000000-0000-0000-0000-000000000001', 32000, 41000, 25, 50, '/produk/sosis-sapi.svg'),
  ('BKS-SPI-500', 'Bakso Sapi 500 g',         'pack', 'a0000000-0000-0000-0000-000000000001', 30000, 38000, 25, 50, '/produk/bakso-sapi.svg'),
  ('DMP-AYM-250', 'Dumpling Ayam 250 g',      'pack', 'a0000000-0000-0000-0000-000000000001', 18000, 25000, 20, 40, '/produk/dumpling-ayam.svg'),
  ('KTG-GRG-1000','Kentang Goreng 1 kg',      'pack', 'a0000000-0000-0000-0000-000000000001', 35000, 45000, 20, 40, '/produk/kentang-goreng.svg'),
  ('CKN-KRP-500', 'Chicken Katsu 500 g',      'pack', 'a0000000-0000-0000-0000-000000000001', 40000, 52000, 15, 30, '/produk/chicken-katsu.svg'),
  ('AYM-POT-1000','Ayam Potong Beku 1 kg',    'kg',   'a0000000-0000-0000-0000-000000000001', 38000, 48000, 30, 60, '/produk/ayam-potong.svg'),
  ('IKN-DOR-500', 'Ikan Dori Fillet 500 g',   'pack', 'a0000000-0000-0000-0000-000000000002', 45000, 58000, 20, 40, '/produk/ikan-dori.svg'),
  ('UDG-KPS-500', 'Udang Kupas 500 g',        'pack', 'a0000000-0000-0000-0000-000000000002', 70000, 90000, 15, 30, '/produk/udang-kupas.svg'),
  ('CMI-RNG-500', 'Cumi Ring 500 g',          'pack', 'a0000000-0000-0000-0000-000000000002', 55000, 72000, 12, 24, '/produk/cumi-ring.svg'),
  ('IKN-SLM-300', 'Salmon Fillet 300 g',      'pack', 'a0000000-0000-0000-0000-000000000002', 85000, 110000, 10, 20, '/produk/salmon-fillet.svg'),
  ('BKS-IKN-500', 'Bakso Ikan 500 g',         'pack', 'a0000000-0000-0000-0000-000000000002', 26000, 34000, 20, 40, '/produk/bakso-ikan.svg'),
  ('ESK-VAN-1000','Es Krim Vanilla 1 L',      'pcs',  'a0000000-0000-0000-0000-000000000003', 32000, 42000, 24, 48, '/produk/es-krim-vanilla.svg'),
  ('ESK-COK-1000','Es Krim Cokelat 1 L',      'pcs',  'a0000000-0000-0000-0000-000000000003', 32000, 42000, 24, 48, '/produk/es-krim-cokelat.svg'),
  ('ESK-STR-500', 'Es Krim Stroberi 500 ml',  'pcs',  'a0000000-0000-0000-0000-000000000003', 20000, 27000, 18, 36, '/produk/es-krim-stroberi.svg'),
  ('MOC-ASR-200', 'Mochi Es Krim 200 g',      'pack', 'a0000000-0000-0000-0000-000000000003', 24000, 32000, 15, 30, '/produk/mochi-es-krim.svg'),
  ('ROT-PRT-400', 'Roti Paratha Beku 400 g',  'pack', 'a0000000-0000-0000-0000-000000000001', 22000, 29000, 20, 40, '/produk/roti-paratha.svg');

-- Batch: tanggal relatif terhadap hari ini supaya demo selalu relevan.
-- (sku, lokasi, kode_batch, qty, hari sampai kedaluwarsa)
insert into batches (product_id, location_id, kode_batch, qty, tgl_kedaluwarsa, tgl_masuk)
select p.id, l.id, v.kode, v.qty, current_date + v.hari, current_date - v.masuk
from (values
  ('NGT-AYM-500',  'b0000000-0000-0000-0000-000000000001', 'NGT-2411A', 12,  90, 10),   -- di bawah minimum (30) -> saran
  ('SSG-SPI-500',  'b0000000-0000-0000-0000-000000000001', 'SSG-2409A',  6,  -1, 60),   -- sudah kedaluwarsa
  ('SSG-SPI-500',  'b0000000-0000-0000-0000-000000000001', 'SSG-2411A', 40, 120, 8),
  ('BKS-SPI-500',  'b0000000-0000-0000-0000-000000000001', 'BKS-2410A',  8,   0, 45),   -- kedaluwarsa hari ini
  ('BKS-SPI-500',  'b0000000-0000-0000-0000-000000000001', 'BKS-2411A', 35, 150, 8),
  ('DMP-AYM-250',  'b0000000-0000-0000-0000-000000000002', 'DMP-2410A', 10,   7, 40),   -- hampir kedaluwarsa
  ('DMP-AYM-250',  'b0000000-0000-0000-0000-000000000002', 'DMP-2411A', 30,  60, 8),
  ('KTG-GRG-1000', 'b0000000-0000-0000-0000-000000000002', 'KTG-2411A', 45, 180, 6),
  ('CKN-KRP-500',  'b0000000-0000-0000-0000-000000000001', 'CKN-2411A', 22,  75, 6),
  ('AYM-POT-1000', 'b0000000-0000-0000-0000-000000000001', 'AYM-2411A', 55,  45, 5),
  ('IKN-DOR-500',  'b0000000-0000-0000-0000-000000000002', 'IKN-2411A', 28,  14, 9),    -- batas hampir kedaluwarsa
  ('UDG-KPS-500',  'b0000000-0000-0000-0000-000000000002', 'UDG-2411A', 18,  30, 7),
  ('CMI-RNG-500',  'b0000000-0000-0000-0000-000000000002', 'CMI-2411A', 14,  50, 7),
  ('IKN-SLM-300',  'b0000000-0000-0000-0000-000000000002', 'SLM-2411A',  9,  25, 7),    -- di bawah minimum (10) -> saran
  ('BKS-IKN-500',  'b0000000-0000-0000-0000-000000000003', 'BIK-2411A', 24,  10, 4),
  ('ESK-VAN-1000', 'b0000000-0000-0000-0000-000000000002', 'ESV-2410A',  5, 200, 20),   -- di bawah minimum (24) -> saran
  ('ESK-COK-1000', 'b0000000-0000-0000-0000-000000000002', 'ESC-2411A', 30, 240, 12),
  ('ESK-STR-500',  'b0000000-0000-0000-0000-000000000002', 'ESS-2411A', 20, 220, 12),
  ('MOC-ASR-200',  'b0000000-0000-0000-0000-000000000002', 'MOC-2411A', 16, 100, 9),
  ('ROT-PRT-400',  'b0000000-0000-0000-0000-000000000001', 'ROT-2411A', 26,  35, 9)
) as v(sku, loc, kode, qty, hari, masuk)
join products p on p.sku = v.sku
join storage_locations l on l.id = v.loc::uuid;

-- Pesanan pembelian contoh
insert into purchase_orders (id, supplier_id, status, created_at) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'dipesan',  now() - interval '2 days'),
  ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'diterima', now() - interval '12 days');

insert into purchase_order_items (po_id, product_id, qty_pesan, qty_diterima, harga_beli)
select 'c0000000-0000-0000-0000-000000000001'::uuid, id, 40, 0, 45000 from products where sku = 'IKN-DOR-500'
union all
select 'c0000000-0000-0000-0000-000000000001'::uuid, id, 20, 0, 70000 from products where sku = 'UDG-KPS-500'
union all
select 'c0000000-0000-0000-0000-000000000002'::uuid, id, 60, 60, 38000 from products where sku = 'AYM-POT-1000';

-- ===== Tahap 2 (ERP): biaya batch + riwayat penjualan 30 hari + penyesuaian stok =====
-- Riwayat disisipkan langsung (bukan lewat checkout) sehingga TIDAK mengubah stok batch di atas.
update batches b set harga_beli = p.harga_beli from products p where p.id = b.product_id;

create temp table seed_trx on commit drop as
select g as i, gen_random_uuid() as id,
       (array['tunai','qris','transfer','tunai'])[1 + g % 4] as metode,
       ((current_date - case when g <= 70 then 1 + g % 30
                             else (array[35,52,48,75,88,70,100,115,95,120,105,118,45,60,90])[g - 70] end)::text || ' ' || lpad((8 + g % 13)::text, 2, '0') || ':' || lpad(((g * 7) % 60)::text, 2, '0') || ':00+07')::timestamptz as waktu
from generate_series(1, 85) g;   -- 1..70: 30 hari terakhir; 71..85: penjualan lama (31-120 hari) untuk segmen berisiko/tidak aktif

create temp table seed_item on commit drop as
with prod as (
  select p.id, p.harga_jual, p.harga_beli, row_number() over (order by p.sku) as rn,
         (select b.id from batches b where b.product_id = p.id order by b.tgl_kedaluwarsa limit 1) as batch_id
  from products p),
n as (select count(*) as c from prod)
select t.id as sale_id, p.id as product_id, p.batch_id,
       1 + ((t.i + k) % 4) as qty, p.harga_jual, p.harga_beli as hpp_satuan
from seed_trx t
cross join generate_series(0, t.i % 3) k
cross join n
join prod p on p.rn = ((t.i * 3 + k * 5) % n.c) + 1
where p.batch_id is not null;

insert into sales (id, kasir_id, metode, total, bayar, kembalian, idempotency_key, created_at)
select t.id, null, t.metode, x.total,
       case when t.metode = 'tunai' then ceil(x.total / 10000.0) * 10000 else x.total end,
       case when t.metode = 'tunai' then ceil(x.total / 10000.0) * 10000 - x.total else 0 end,
       gen_random_uuid(), t.waktu
from seed_trx t
join (select sale_id, sum(qty * harga_jual) as total from seed_item group by sale_id) x on x.sale_id = t.id;

insert into sale_items (sale_id, product_id, batch_id, qty, harga_jual, hpp_satuan)
select sale_id, product_id, batch_id, qty, harga_jual, hpp_satuan from seed_item;

-- Contoh penyesuaian stok (riwayat): qty_sesudah = qty batch saat ini
insert into stock_adjustments (batch_id, product_id, qty_sebelum, qty_sesudah, alasan, catatan, nilai, created_at)
select b.id, b.product_id, b.qty + v.selisih, b.qty, v.alasan, v.catatan, v.selisih * b.harga_beli,
       now() - (v.hari || ' days')::interval
from (values
  ('SSG-2409A', 4, 'kedaluwarsa', 'Dibuang sebagian karena lewat tanggal', 3),
  ('BKS-2410A', 2, 'rusak', 'Kemasan sobek saat bongkar muat', 6),
  ('ESV-2410A', 3, 'rusak', 'Freezer sempat mati, es krim mencair', 9),
  ('DMP-2410A', 1, 'hilang', 'Selisih saat stok opname', 12),
  ('NGT-2411A', 2, 'rusak', 'Kemasan penyok', 15)
) as v(kode, selisih, alasan, catatan, hari)
join batches b on b.kode_batch = v.kode;

-- ===== Tahap 3 (CRM): 25 pelanggan fiktif, penjualan berpelanggan, hitungan dari sales =====
insert into customers (nama, telepon, email, alamat, tgl_daftar)
select (array['Ani Wijaya','Budi Santoso','Citra Lestari','Dedi Pratama','Eka Putri','Fajar Nugroho','Gita Rahma','Hendra Gunawan',
              'Indah Permata','Joko Susilo','Kartika Sari','Lukman Hakim','Maya Anggraini','Nanda Saputra','Olivia Tan','Putra Mahendra',
              'Qori Amalia','Rina Marlina','Satria Utama','Tania Dewi','Umar Fadli','Vina Oktavia','Wawan Setiawan','Yuni Astuti','Zaki Ramadhan'])[n],
       '62812000' || lpad(n::text, 4, '0'),
       case when n % 2 = 1 then 'pelanggan' || n || '@contoh.id' end,
       'Jl. Contoh No. ' || n || ', Jakarta',
       ((current_date - case when n <= 13 then 200 when n = 14 then 130 when n <= 20 then 180
                             else (array[3,7,12,20,28])[n - 20] end)::text || ' 09:00:00+07')::timestamptz
from generate_series(1, 25) n;

-- Penugasan deterministik (condong: beberapa pelanggan sangat sering belanja).
create temp table seed_map on commit drop as
select t.id as sale_id,
       case when k <= 10 then 1 when k <= 19 then 2 when k <= 22 then 3 when k <= 25 then 4 when k <= 28 then 5
            when k <= 31 then 6 when k <= 34 then 7 when k <= 36 then 8 when k = 37 then 9 when k = 38 then 10
            when k = 39 then 11 when k = 40 then 12 else 13 end as no
from (select id, row_number() over (order by i) as k from seed_trx where i <= 70 and i % 5 in (0, 1, 2)) t
union all
select t.id, (array[15,15,16,16,17,17,18,18,19,19,20,20,3,1,2])[t.i - 70]
from seed_trx t where t.i > 70;

update sales s set customer_id = c.id, poin = poin_dari(s.total)
from seed_map m join customers c on c.telepon = '62812000' || lpad(m.no::text, 4, '0')
where s.id = m.sale_id;

update customers c
set poin = x.poin, total_belanja = x.tot, jumlah_transaksi = x.n, terakhir_belanja = x.terakhir, tier = tier_dari(x.poin)
from (select customer_id, sum(poin)::int as poin, sum(total) as tot, count(*)::int as n, max(created_at) as terakhir
      from sales where customer_id is not null group by customer_id) x
where x.customer_id = c.id;

