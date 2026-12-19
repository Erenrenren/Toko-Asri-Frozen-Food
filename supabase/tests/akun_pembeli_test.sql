-- Uji akun_pembeli(): hanya mengembalikan baris milik user yang sedang masuk.
begin;
insert into auth.users (id) values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222') on conflict do nothing;
insert into customers (nama, telepon, alamat, user_id) values
  ('Uji Satu', '6281111111111', 'Jl. A', '11111111-1111-1111-1111-111111111111'),
  ('Uji Dua', '6282222222222', 'Jl. B', '22222222-2222-2222-2222-222222222222');
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare n int; v text;
begin
  select count(*), max(nama) into n, v from akun_pembeli();
  if n <> 1 or v <> 'Uji Satu' then raise exception 'akun_pembeli harus mengembalikan baris milik sendiri saja (n=%, nama=%)', n, v; end if;
end $$;
select set_config('request.jwt.claim.sub', '', true);
do $$ begin
  if exists (select 1 from akun_pembeli()) then raise exception 'tanpa login tidak boleh ada baris'; end if;
end $$;
rollback;
\echo 'akun_pembeli OK'
