import { Prisma } from "@prisma/client";

import { badRequest, conflict, forbidden, notFound } from "@/lib/api/errors";
import { ORDER_SHIPPING_RULES, ORDER_STATUS_LABELS } from "@/lib/constants";
import { prisma } from "@/lib/db/prisma";
import { recordOrderSale, voidOrderSale } from "@/lib/services/orders/order-ledger";
import {
  deductOrderStock,
  restoreOrderStock,
} from "@/lib/services/orders/order-stock";
import { buildPagination, generateDocumentNumber } from "@/lib/services/scm/scm.utils";
import {
  isValidOrderTransition,
  type OrderCreateInput,
  type OrderStatusUpdateInput,
} from "@/lib/validators/crm";
import type {
  CustomerType,
  OrderDTO,
  OrderListItemDTO,
  OrderStatus,
  Role,
  TransactionSource,
} from "@/types/domain";

export interface OrderActor {
  id: string;
  role: Role;
}

/** Opsi internal (tidak diekspos ke body API) untuk jejak sumber jurnal. */
export interface OrderStatusChangeOptions {
  /** Sumber jurnal ERP saat status menjadi paid/completed. Default: manual. */
  source?: TransactionSource;
}

export const orderInclude = {
  customer: { select: { id: true, name: true, email: true, phone: true } },
  createdBy: { select: { id: true, name: true } },
  items: { orderBy: { productName: "asc" } },
  history: {
    orderBy: { createdAt: "asc" },
    include: { changedBy: { select: { id: true, name: true } } },
  },
} satisfies Prisma.OrderInclude;

export type OrderRecord = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export function mapOrder(order: OrderRecord): OrderDTO {
  return {
    id: order.id,
    number: order.number,
    status: order.status as OrderStatus,
    subtotal: order.subtotal,
    shippingCost: order.shippingCost,
    discountAmount: order.discountAmount,
    totalAmount: order.totalAmount,
    shippingName: order.shippingName,
    shippingPhone: order.shippingPhone,
    shippingAddress: order.shippingAddress,
    notes: order.notes,
    cancelReason: order.cancelReason,
    placedAt: order.placedAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    completedAt: order.completedAt?.toISOString() ?? null,
    cancelledAt: order.cancelledAt?.toISOString() ?? null,
    customer: {
      id: order.customer.id,
      name: order.customer.name,
      email: order.customer.email,
      phone: order.customer.phone,
    },
    items: order.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      sku: item.productSku,
      name: item.productName,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      unitCost: item.unitCost,
      subtotal: item.subtotal,
    })),
    history: order.history.map((entry) => ({
      id: entry.id,
      fromStatus: entry.fromStatus as OrderStatus | null,
      toStatus: entry.toStatus as OrderStatus,
      note: entry.note,
      changedBy: entry.changedBy
        ? { id: entry.changedBy.id, name: entry.changedBy.name }
        : null,
      createdAt: entry.createdAt.toISOString(),
    })),
    createdBy: order.createdBy
      ? { id: order.createdBy.id, name: order.createdBy.name }
      : null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

/**
 * Ambil satu pesanan. Bila `scope.customerId` diberikan (portal customer),
 * pesanan milik pelanggan lain diperlakukan sebagai tidak ditemukan.
 */
export async function getOrderById(
  id: string,
  scope?: { customerId: string },
): Promise<OrderDTO> {
  const order = await prisma.order.findFirst({
    where: { id, ...(scope ? { customerId: scope.customerId } : {}) },
    include: orderInclude,
  });
  if (!order) throw notFound("Pesanan tidak ditemukan.");
  return mapOrder(order);
}

// ============================================================
// Daftar pesanan
// ============================================================

export interface ListOrdersParams {
  /** Cari nomor pesanan atau nama/email pelanggan. */
  search?: string;
  status?: OrderStatus;
  /** Wajib diisi untuk customer agar hanya melihat pesanannya sendiri. */
  customerId?: string;
  from?: Date;
  to?: Date;
  page: number;
  pageSize: number;
  skip: number;
}

export async function listOrders(params: ListOrdersParams) {
  const placedAt =
    params.from || params.to
      ? {
          ...(params.from ? { gte: params.from } : {}),
          ...(params.to ? { lte: params.to } : {}),
        }
      : undefined;

  const where: Prisma.OrderWhereInput = {
    ...(params.status ? { status: params.status } : {}),
    ...(params.customerId ? { customerId: params.customerId } : {}),
    ...(placedAt ? { placedAt } : {}),
    ...(params.search
      ? {
          OR: [
            { number: { contains: params.search } },
            { customer: { is: { name: { contains: params.search } } } },
            { customer: { is: { email: { contains: params.search } } } },
          ],
        }
      : {}),
  };

  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { placedAt: "desc" },
      skip: params.skip,
      take: params.pageSize,
      include: {
        customer: { select: { id: true, name: true } },
        items: { select: { quantity: true } },
      },
    }),
  ]);

  const items: OrderListItemDTO[] = orders.map((order) => ({
    id: order.id,
    number: order.number,
    status: order.status as OrderStatus,
    customer: { id: order.customer.id, name: order.customer.name },
    itemCount: order.items.length,
    totalQuantity: order.items.reduce((sum, item) => sum + item.quantity, 0),
    subtotal: order.subtotal,
    shippingCost: order.shippingCost,
    discountAmount: order.discountAmount,
    totalAmount: order.totalAmount,
    placedAt: order.placedAt.toISOString(),
    paidAt: order.paidAt?.toISOString() ?? null,
    completedAt: order.completedAt?.toISOString() ?? null,
    cancelledAt: order.cancelledAt?.toISOString() ?? null,
  }));

  return { items, meta: buildPagination(params.page, params.pageSize, total) };
}

// ============================================================
// Checkout
// ============================================================

/** Ongkir sederhana: flat, gratis di atas batas subtotal atau untuk tipe tertentu. */
export function calculateShippingCost(
  subtotal: number,
  customerType: CustomerType,
): number {
  const rules = ORDER_SHIPPING_RULES;
  if (rules.freeShippingCustomerTypes.includes(customerType)) return 0;
  if (subtotal >= rules.freeShippingMinSubtotal) return 0;
  return rules.flatFee;
}

/**
 * Checkout: validasi pelanggan, alamat, dan stok katalog, hitung total, lalu
 * buat Order + OrderItem + riwayat status awal dalam satu transaksi database.
 *
 * - Harga jual & HPP diambil dari katalog saat ini (client tidak bisa menentukan harga).
 * - Customer hanya dapat memesan untuk dirinya sendiri dan tidak boleh menentukan
 *   ongkir/diskon; staff/admin boleh memesan atas nama pelanggan dan menimpa ongkir/diskon.
 * - Alamat: `addressId` bila diberikan, jika tidak alamat utama pelanggan.
 * - Stok keluar dicatat lewat service SCM (lihat order-stock.ts) di transaksi yang
 *   sama, sehingga pesanan dan stok selalu konsisten.
 */
export async function checkoutOrder(
  input: OrderCreateInput,
  actor: OrderActor,
): Promise<OrderDTO> {
  const isCustomer = actor.role === "customer";

  if (isCustomer && input.customerId !== actor.id) {
    throw forbidden("Anda hanya dapat membuat pesanan untuk akun sendiri.");
  }
  if (
    isCustomer &&
    (input.shippingCost !== undefined || input.discountAmount !== undefined)
  ) {
    throw forbidden("Ongkir dan diskon hanya dapat ditentukan oleh staff.");
  }

  return prisma.$transaction(
    async (tx) => {
      const customer = await tx.user.findFirst({
        where: { id: input.customerId, role: "customer" },
        select: {
          id: true,
          isActive: true,
          customerProfile: { select: { customerType: true } },
        },
      });
      if (!customer) throw notFound("Pelanggan tidak ditemukan.");
      if (!customer.isActive) throw badRequest("Akun pelanggan sedang dinonaktifkan.");

      const addressOwner = { customerProfile: { is: { userId: customer.id } } };
      const address = input.addressId
        ? await tx.customerAddress.findFirst({
            where: { id: input.addressId, ...addressOwner },
          })
        : await tx.customerAddress.findFirst({
            where: { isPrimary: true, ...addressOwner },
          });
      if (!address) {
        throw input.addressId
          ? notFound("Alamat pengiriman tidak ditemukan.")
          : badRequest("Alamat pengiriman belum ada. Tambahkan alamat terlebih dahulu.");
      }

      const products = await tx.product.findMany({
        where: { id: { in: input.items.map((item) => item.productId) } },
        select: {
          id: true,
          sku: true,
          name: true,
          unit: true,
          sellPrice: true,
          costPrice: true,
          stockQty: true,
          isActive: true,
        },
      });
      const productById = new Map(products.map((product) => [product.id, product]));

      const shortages: Array<{
        productId: string;
        name: string;
        requested: number;
        available: number;
      }> = [];
      const lines = input.items.map((item) => {
        const product = productById.get(item.productId);
        if (!product) throw notFound("Salah satu produk tidak ditemukan.");
        if (!product.isActive) {
          throw badRequest(`Produk ${product.name} tidak tersedia untuk dipesan.`);
        }
        if (product.stockQty < item.quantity) {
          shortages.push({
            productId: product.id,
            name: product.name,
            requested: item.quantity,
            available: product.stockQty,
          });
        }
        return {
          productId: product.id,
          productSku: product.sku,
          productName: product.name,
          quantity: item.quantity,
          unitPrice: product.sellPrice,
          unitCost: product.costPrice,
          subtotal: product.sellPrice * item.quantity,
        };
      });

      if (shortages.length > 0) {
        throw badRequest(
          `Stok tidak mencukupi: ${shortages
            .map(
              (item) =>
                `${item.name} (diminta ${item.requested}, tersedia ${item.available})`,
            )
            .join("; ")}.`,
          { items: shortages },
        );
      }

      const subtotal = lines.reduce((sum, line) => sum + line.subtotal, 0);
      const customerType = (customer.customerProfile?.customerType ??
        "rumah_tangga") as CustomerType;
      const shippingCost =
        input.shippingCost ?? calculateShippingCost(subtotal, customerType);
      const discountAmount = input.discountAmount ?? 0;
      if (discountAmount > subtotal) {
        throw badRequest("Diskon tidak boleh melebihi subtotal pesanan.");
      }
      const totalAmount = subtotal + shippingCost - discountAmount;

      const staffId = isCustomer ? null : actor.id;
      const order = await tx.order.create({
        data: {
          number: generateDocumentNumber("ORD"),
          customerId: customer.id,
          addressId: address.id,
          status: "pending_payment",
          subtotal,
          shippingCost,
          discountAmount,
          totalAmount,
          shippingName: address.recipientName,
          shippingPhone: address.phone,
          shippingAddress: [address.addressLine, address.district, address.city]
            .filter(Boolean)
            .join(", "),
          notes: input.notes ?? null,
          createdById: staffId,
          items: { create: lines },
          history: {
            create: {
              fromStatus: null,
              toStatus: "pending_payment",
              note: "Pesanan dibuat.",
              changedById: staffId,
            },
          },
        },
        include: orderInclude,
      });

      // Stok dikunci saat pesanan dibuat; gagal di sini membatalkan seluruh pesanan.
      await deductOrderStock(tx, order, actor);

      return mapOrder(order);
    },
    { timeout: 15_000 },
  );
}

// ============================================================
// Transisi status
// ============================================================

/**
 * Ubah status pesanan mengikuti `ORDER_STATUS_TRANSITIONS`:
 *
 *   pending_payment → paid | cancelled
 *   paid            → processing | cancelled
 *   processing      → completed | cancelled
 *   completed, cancelled → (akhir)
 *
 * - Setiap perubahan ditulis ke OrderStatusHistory (dari, ke, catatan, pelaku).
 * - Pembatalan wajib beralasan, mengisi cancelledAt/cancelReason, mengembalikan stok,
 *   dan membatalkan (void) jurnal pemasukan bila pesanan sudah sempat dibayar.
 * - `paid`/`completed` mencatat pemasukan ke jurnal ERP tanpa duplikasi (order-ledger.ts).
 * - Hak akses: staff/admin untuk semua transisi; customer hanya boleh membatalkan
 *   pesanan miliknya yang masih `pending_payment`.
 * - Perubahan memakai optimistic check pada status asal sehingga dua permintaan
 *   bersamaan tidak dapat memproses transisi yang sama dua kali.
 */
export async function updateOrderStatus(
  id: string,
  input: OrderStatusUpdateInput,
  actor: OrderActor,
  options?: OrderStatusChangeOptions,
): Promise<OrderDTO> {
  const isCustomer = actor.role === "customer";

  return prisma.$transaction(
    async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, ...(isCustomer ? { customerId: actor.id } : {}) },
        include: { items: { select: { productId: true, quantity: true } } },
      });
      if (!order) throw notFound("Pesanan tidak ditemukan.");

      const from = order.status as OrderStatus;
      const to = input.status;

      // Customer hanya boleh membatalkan. Cek transisi lebih dulu agar pesanan yang
      // sudah selesai/dibatalkan dibalas 409 yang jelas, bukan 403 yang menyesatkan.
      if (isCustomer && to !== "cancelled") {
        throw forbidden("Anda hanya dapat membatalkan pesanan. Hubungi toko untuk perubahan lain.");
      }
      if (!isValidOrderTransition(from, to)) {
        throw conflict(
          `Pesanan berstatus "${ORDER_STATUS_LABELS[from]}" tidak dapat diubah menjadi "${ORDER_STATUS_LABELS[to]}".`,
        );
      }
      if (isCustomer && from !== "pending_payment") {
        throw forbidden(
          "Pesanan yang sudah dibayar tidak dapat dibatalkan sendiri. Hubungi toko untuk pembatalan.",
        );
      }

      const note = input.note?.trim() || null;
      if (to === "cancelled" && !note) {
        throw badRequest("Alasan pembatalan wajib diisi.");
      }

      const now = new Date();
      const claimed = await tx.order.updateMany({
        where: { id: order.id, status: from },
        data: {
          status: to,
          ...(to === "paid" ? { paidAt: now } : {}),
          ...(to === "completed" ? { completedAt: now } : {}),
          ...(to === "cancelled" ? { cancelledAt: now, cancelReason: note } : {}),
        },
      });
      if (claimed.count === 0) {
        throw conflict("Status pesanan baru saja berubah. Muat ulang lalu coba lagi.");
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          fromStatus: from,
          toStatus: to,
          note,
          changedById: actor.id,
        },
      });

      if (to === "cancelled") {
        await restoreOrderStock(tx, order, actor);
        await voidOrderSale(tx, order.number);
      }

      // Jurnal pemasukan dibuat saat dibayar; `completed` hanya memastikannya ada
      // (idempoten, tidak pernah menggandakan).
      if (to === "paid" || to === "completed") {
        await recordOrderSale(tx, order.id, actor, now, options?.source ?? "manual");
      }

      const updated = await tx.order.findUniqueOrThrow({
        where: { id: order.id },
        include: orderInclude,
      });
      return mapOrder(updated);
    },
    { timeout: 15_000 },
  );
}
