-- Uji satuan dan kategori baku produk. Dijalankan oleh run.sh pada DB bersih. Semua di-rollback.
begin;
create schema tst;
create function tst.assert(cond boolean, msg text) returns void language plpgsql as
$$ begin if cond is not true then raise exception 'GAGAL: %', msg; end if; end $$;
create function tst.expect_error(q text, msg text) returns void language plpgsql as
$$ begin
  begin execute q; exception when others then return; end;
  raise exception 'GAGAL (seharusnya error): %', msg;
end $$;

insert into products (sku, nama, satuan, harga_beli, harga_jual) values ('UJI-1', 'Udang Uji', 'pack', 1, 2);
select tst.assert((select kategori from products where sku = 'UJI-1') = 'Olahan siap saji', 'kategori bawaan terisi');
select tst.expect_error($q$insert into products (sku, nama, satuan, harga_beli, harga_jual) values ('UJI-2', 'X', 'Pcs', 1, 2)$q$, 'satuan di luar daftar ditolak');
select tst.expect_error($q$update products set kategori = 'Minuman' where sku = 'UJI-1'$q$, 'kategori di luar daftar ditolak');
update products set kategori = 'Seafood' where sku = 'UJI-1';
select tst.assert((select kategori from katalog_toko() where sku = 'UJI-1') = 'Seafood', 'katalog mengirim kategori');

rollback;
\echo 'SEMUA UJI SATUAN & KATEGORI LULUS'
