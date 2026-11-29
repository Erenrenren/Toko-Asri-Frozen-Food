import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import type {
  CatalogAvailability,
  CatalogProductDTO,
  ProductCategory,
  ProductUnit,
} from "@/types/domain";

/**
 * Katalog belanja untuk portal pelanggan.
 *
 * Hanya produk aktif. HPP (costPrice) dan ambang stok internal TIDAK dikirim ke
 * pelanggan; yang dikirim hanya jumlah tersedia dan label ketersediaan.
 * `listCustomerCatalog` milik Tahap 1 sengaja tidak diubah.
 */
export interface CatalogQuery {
  search?: string;
  category?: ProductCategory;
  /** true = sembunyikan produk yang stoknya habis. */
  inStockOnly?: boolean;
}

export function getAvailability(stockQty: number, minStockQty: number): CatalogAvailability {
  if (stockQty <= 0) return "out_of_stock";
  if (stockQty <= minStockQty) return "low_stock";
  return "in_stock";
}

export async function listPortalCatalog(query: CatalogQuery = {}): Promise<CatalogProductDTO[]> {
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    ...(query.category ? { category: query.category } : {}),
    ...(query.inStockOnly ? { stockQty: { gt: 0 } } : {}),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search } },
            { sku: { contains: query.search } },
            { description: { contains: query.search } },
          ],
        }
      : {}),
  };

  const products = await prisma.product.findMany({
    where,
    orderBy: [{ category: "asc" }, { name: "asc" }],
    select: {
      id: true,
      sku: true,
      name: true,
      category: true,
      description: true,
      storageTemperature: true,
      shelfLifeDays: true,
      sellPrice: true,
      unit: true,
      packSize: true,
      stockQty: true,
      minStockQty: true,
    },
  });

  return products.map((product) => ({
    id: product.id,
    sku: product.sku,
    name: product.name,
    category: product.category as ProductCategory,
    description: product.description,
    storageTemperature: product.storageTemperature,
    shelfLifeDays: product.shelfLifeDays,
    sellPrice: product.sellPrice,
    unit: product.unit as ProductUnit,
    packSize: product.packSize,
    availableQty: Math.max(product.stockQty, 0),
    availability: getAvailability(product.stockQty, product.minStockQty),
  }));
}
