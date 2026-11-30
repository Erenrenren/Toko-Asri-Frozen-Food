import { CatalogShop } from "@/components/portal/catalog-shop";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/session";
import { getCustomerById } from "@/lib/services/crm/customer.service";
import { listPortalCatalog } from "@/lib/services/orders/catalog.service";

export const dynamic = "force-dynamic";
export const metadata = { title: "Belanja" };

export default async function PortalCatalogPage() {
  const user = await requireRole(["customer"]);
  const [products, customer] = await Promise.all([
    listPortalCatalog(),
    getCustomerById(user.id),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Belanja frozen food"
        title="Katalog & keranjang"
        description="Pilih produk, cek ketersediaan stok, lalu buat pesanan. Ongkir gratis untuk belanja di atas Rp150.000."
      />
      <CatalogShop
        products={products}
        addresses={customer.addresses}
        customerType={customer.customerType}
        customerName={customer.name}
        customerPhone={customer.phone}
      />
    </div>
  );
}
