-- Toko Asri · Analitik & AI (BI): indeks aditif untuk mempercepat agregasi transaksi & item per produk.
-- Aman dijalankan ulang; tidak mengubah tabel, kolom, maupun kebijakan RLS yang sudah ada.

create index if not exists idx_sale_items_product_id on sale_items (product_id);
create index if not exists idx_sales_created_at_desc on sales (created_at desc);
create index if not exists idx_stock_adjustments_product_created on stock_adjustments (product_id, created_at desc);
