import { requireApiUser } from "@/lib/api/auth";
import { badRequest } from "@/lib/api/errors";
import { readString } from "@/lib/api/query";
import { handleApiError, ok } from "@/lib/api/response";
import { listPortalCatalog } from "@/lib/services/orders/catalog.service";
import { PRODUCT_CATEGORIES, type ProductCategory } from "@/types/domain";

export const dynamic = "force-dynamic";

/**
 * GET /api/portal/catalog — katalog belanja: produk aktif + ketersediaan stok.
 * Query: search, category, inStock=true (sembunyikan yang habis).
 * Tanpa pagination karena katalog toko kecil dan ditampilkan sekaligus di portal.
 * HPP & data internal tidak dikirim.
 */
export async function GET(request: Request) {
  try {
    await requireApiUser(["customer", "admin", "staff"]);
    const { searchParams } = new URL(request.url);

    const category = readString(searchParams, "category");
    if (category && !(PRODUCT_CATEGORIES as readonly string[]).includes(category)) {
      throw badRequest("Filter kategori produk tidak valid.");
    }

    const products = await listPortalCatalog({
      search: readString(searchParams, "search"),
      category: category as ProductCategory | undefined,
      inStockOnly: readString(searchParams, "inStock") === "true",
    });

    return ok(products);
  } catch (error) {
    return handleApiError(error);
  }
}
