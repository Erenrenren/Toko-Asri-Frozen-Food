/**
 * Tipe domain bersama (dipakai server & client).
 * Sengaja tidak mengimpor tipe Prisma agar aman dipakai di komponen client.
 */

export const ROLES = ["admin", "staff", "customer"] as const;
export type Role = (typeof ROLES)[number];

export const PRODUCT_CATEGORIES = [
  "nugget",
  "sosis",
  "dimsum",
  "ikan",
  "daging",
  "kentang",
  "lainnya",
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const PRODUCT_UNITS = ["pcs", "pack", "karton", "kg"] as const;
export type ProductUnit = (typeof PRODUCT_UNITS)[number];

export const TRANSACTION_TYPES = ["income", "expense"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_CATEGORIES = [
  "sales",
  "purchase",
  "operational",
  "other",
] as const;
export type TransactionCategory = (typeof TRANSACTION_CATEGORIES)[number];

export const TRANSACTION_SOURCES = [
  "manual",
  "pos",
  "scm",
  "payment",
] as const;
export type TransactionSource = (typeof TRANSACTION_SOURCES)[number];

export const TRANSACTION_STATUSES = ["posted", "void"] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface ProductDTO {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  description: string | null;
  storageTemperature: number | null;
  shelfLifeDays: number | null;
  costPrice: number;
  sellPrice: number;
  unit: ProductUnit;
  packSize: number | null;
  stockQty: number;
  minStockQty: number;
  isActive: boolean;
  margin: number;
  createdAt: string;
  updatedAt: string;
}

export interface TransactionDTO {
  id: string;
  code: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  quantity: number | null;
  unitPrice: number | null;
  unitCost: number | null;
  description: string;
  occurredAt: string;
  source: TransactionSource;
  status: TransactionStatus;
  externalRef: string | null;
  productId: string | null;
  product: Pick<ProductDTO, "id" | "sku" | "name" | "unit"> | null;
  createdBy: Pick<UserDTO, "id" | "name" | "role"> | null;
  createdAt: string;
}

// ============================================================
// SCM (Tahap 2)
// ============================================================

export const SUPPLIER_DELIVERY_DAYS = [
  "senin",
  "selasa",
  "rabu",
  "kamis",
  "jumat",
  "sabtu",
  "minggu",
] as const;
export type SupplierDeliveryDay = (typeof SUPPLIER_DELIVERY_DAYS)[number];

export const PURCHASE_ORDER_STATUSES = [
  "draft",
  "ordered",
  "partially_received",
  "received",
  "cancelled",
] as const;
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];

export const STOCK_MOVEMENT_TYPES = ["in", "out", "adjustment"] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const STOCK_MOVEMENT_REASONS = [
  "purchase_receipt",
  "sale",
  "manual_in",
  "manual_out",
  "damage",
  "expired",
  "return",
  "initial_stock",
  "adjustment",
] as const;
export type StockMovementReason = (typeof STOCK_MOVEMENT_REASONS)[number];

export const BATCH_STATUSES = ["active", "depleted", "expired", "disposed"] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export type StockLevelStatus = "out" | "low" | "healthy";

export interface SupplierProductDTO {
  productId: string;
  sku: string;
  name: string;
  unit: ProductUnit;
  supplierSku: string | null;
  lastPrice: number | null;
  isPreferred: boolean;
}

export interface SupplierDTO {
  id: string;
  code: string;
  name: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  paymentTermDays: number;
  leadTimeDays: number;
  deliveryDays: SupplierDeliveryDay[];
  minimumOrder: number;
  notes: string | null;
  isActive: boolean;
  suppliedProducts: SupplierProductDTO[];
  purchaseOrderCount: number;
  openPurchaseOrderCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PurchaseOrderItemDTO {
  id: string;
  productId: string;
  sku: string;
  name: string;
  unit: ProductUnit;
  shelfLifeDays: number | null;
  quantity: number;
  unitCost: number;
  subtotal: number;
  receivedQty: number;
  remainingQty: number;
}

export interface GoodsReceiptItemDTO {
  id: string;
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
  batchNumber: string | null;
  productionDate: string | null;
  expiryDate: string | null;
}

export interface GoodsReceiptDTO {
  id: string;
  number: string;
  purchaseOrderId: string;
  receivedAt: string;
  totalValue: number;
  notes: string | null;
  receivedBy: Pick<UserDTO, "id" | "name"> | null;
  items: GoodsReceiptItemDTO[];
}

export interface PurchaseOrderDTO {
  id: string;
  number: string;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDate: string | null;
  receivedAt: string | null;
  subtotal: number;
  shippingCost: number;
  totalAmount: number;
  notes: string | null;
  supplier: {
    id: string;
    code: string;
    name: string;
    phone: string | null;
    leadTimeDays: number;
    isActive: boolean;
  };
  items: PurchaseOrderItemDTO[];
  receipts: GoodsReceiptDTO[];
  progress: {
    orderedQty: number;
    receivedQty: number;
    percent: number;
  };
  createdBy: Pick<UserDTO, "id" | "name"> | null;
  createdAt: string;
  updatedAt: string;
}

export interface BatchDTO {
  id: string;
  batchNumber: string;
  productId: string;
  sku: string;
  productName: string;
  unit: ProductUnit;
  supplierId: string | null;
  supplierName: string | null;
  goodsReceiptId: string | null;
  goodsReceiptNumber: string | null;
  productionDate: string | null;
  expiryDate: string | null;
  receivedQty: number;
  remainingQty: number;
  unitCost: number;
  status: BatchStatus;
  daysToExpiry: number | null;
  createdAt: string;
}

export interface StockLevelDTO {
  productId: string;
  sku: string;
  name: string;
  category: ProductCategory;
  unit: ProductUnit;
  costPrice: number;
  stockQty: number;
  minStockQty: number;
  status: StockLevelStatus;
  stockValue: number;
  activeBatches: number;
  nearestExpiry: string | null;
  updatedAt: string;
}

export interface StockMovementDTO {
  id: string;
  reference: string;
  productId: string;
  sku: string;
  productName: string;
  unit: ProductUnit;
  type: StockMovementType;
  reason: StockMovementReason;
  quantity: number;
  stockBefore: number;
  stockAfter: number;
  unitCost: number | null;
  batchId: string | null;
  batchNumber: string | null;
  purchaseOrderId: string | null;
  goodsReceiptId: string | null;
  note: string | null;
  occurredAt: string;
  createdBy: Pick<UserDTO, "id" | "name"> | null;
  createdAt: string;
}

export interface ScmOverview {
  metrics: {
    suppliersTotal: number;
    suppliersActive: number;
    openPurchaseOrders: number;
    purchaseValueThisMonth: number;
    lowStockProducts: number;
    outOfStockProducts: number;
    expiringBatches: number;
    expiredBatches: number;
    totalStockValue: number;
  };
  lowStock: StockLevelDTO[];
  expiring: BatchDTO[];
  recentPurchaseOrders: PurchaseOrderDTO[];
  recentMovements: StockMovementDTO[];
}

export interface DashboardSummary {
  period: {
    label: string;
    start: string;
    end: string;
  };
  metrics: {
    revenue: number;
    cogs: number;
    grossProfit: number;
    expenses: number;
    netProfit: number;
    grossMargin: number;
    totalProducts: number;
    activeProducts: number;
    lowStockProducts: number;
    totalUsers: number;
    transactionCount: number;
  };
  salesTrend: Array<{
    date: string;
    label: string;
    revenue: number;
    transactions: number;
  }>;
  categoryBreakdown: Array<{
    category: ProductCategory;
    products: number;
    stockQty: number;
  }>;
  topProducts: Array<{
    productId: string;
    name: string;
    sku: string;
    quantity: number;
    revenue: number;
  }>;
  recentTransactions: TransactionDTO[];
  lowStockList: Array<{
    id: string;
    sku: string;
    name: string;
    stockQty: number;
    minStockQty: number;
    unit: ProductUnit;
  }>;
}

// ============================================================
// CRM & Pemesanan (Tahap 3)
// ============================================================

export const CUSTOMER_TYPES = ["rumah_tangga", "reseller", "rutin"] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export const ORDER_STATUSES = [
  "pending_payment",
  "paid",
  "processing",
  "completed",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const CUSTOMER_SEGMENTS = [
  "baru",
  "aktif",
  "repeat_buyer",
  "dormant",
  "vip",
] as const;
export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number];

export const INTERACTION_TYPES = [
  "complaint",
  "follow_up",
  "inquiry",
  "feedback",
  "other",
] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];

export const INTERACTION_STATUSES = ["open", "in_progress", "resolved"] as const;
export type InteractionStatus = (typeof INTERACTION_STATUSES)[number];

export interface CustomerAddressDTO {
  id: string;
  label: string;
  recipientName: string;
  phone: string;
  addressLine: string;
  district: string | null;
  city: string;
  postalCode: string | null;
  notes: string | null;
  isPrimary: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerStatsDTO {
  /** Pesanan sah (paid/processing/completed); pesanan batal & belum bayar tidak dihitung. */
  totalOrders: number;
  completedOrders: number;
  totalSpent: number; // Rupiah, jumlah totalAmount pesanan sah
  firstOrderAt: string | null;
  lastOrderAt: string | null;
  /** Jumlah jurnal pemasukan (FinancialTransaction posted) yang terhubung ke pelanggan. */
  transactionCount: number;
}

export interface CustomerDTO {
  id: string; // User.id
  profileId: string | null; // null bila profil CRM belum dibuat
  name: string;
  email: string;
  phone: string | null;
  isActive: boolean;
  customerType: CustomerType;
  segment: CustomerSegment; // dihitung otomatis dari frekuensi & nilai belanja
  preferenceNotes: string | null;
  primaryAddress: CustomerAddressDTO | null;
  addresses: CustomerAddressDTO[];
  stats: CustomerStatsDTO;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerSegmentSummaryDTO {
  total: number;
  segments: Record<CustomerSegment, number>;
}

export interface CustomerOrderSummaryDTO {
  id: string;
  number: string;
  status: OrderStatus;
  totalAmount: number;
  itemCount: number;
  placedAt: string;
}

export interface CustomerDetailDTO extends CustomerDTO {
  recentOrders: CustomerOrderSummaryDTO[];
}

export interface OrderItemDTO {
  id: string;
  productId: string;
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  subtotal: number;
}

export interface OrderStatusHistoryDTO {
  id: string;
  fromStatus: OrderStatus | null;
  toStatus: OrderStatus;
  note: string | null;
  changedBy: Pick<UserDTO, "id" | "name"> | null;
  createdAt: string;
}

export interface OrderDTO {
  id: string;
  number: string;
  status: OrderStatus;
  subtotal: number;
  shippingCost: number;
  discountAmount: number;
  totalAmount: number;
  shippingName: string | null;
  shippingPhone: string | null;
  shippingAddress: string | null;
  notes: string | null;
  cancelReason: string | null;
  placedAt: string;
  paidAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  customer: Pick<UserDTO, "id" | "name"> & { email: string; phone: string | null };
  items: OrderItemDTO[];
  history: OrderStatusHistoryDTO[];
  createdBy: Pick<UserDTO, "id" | "name"> | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerInteractionDTO {
  id: string;
  type: InteractionType;
  status: InteractionStatus;
  subject: string;
  notes: string | null;
  followUpAt: string | null;
  resolvedAt: string | null;
  customer: Pick<UserDTO, "id" | "name">;
  order: { id: string; number: string } | null;
  staff: Pick<UserDTO, "id" | "name">;
  createdAt: string;
  updatedAt: string;
}

// ============================================================
// Overview CRM (Tahap 3)
// ============================================================

export interface CrmTopCustomerDTO {
  id: string;
  name: string;
  email: string;
  customerType: CustomerType;
  segment: CustomerSegment;
  totalOrders: number;
  totalSpent: number; // Rupiah
  lastOrderAt: string | null;
}

export interface CrmOverviewDTO {
  customers: CustomerSegmentSummaryDTO & {
    /** Akun pelanggan yang dibuat dalam 30 hari terakhir. */
    newLast30Days: number;
    /** Pelanggan dengan ≥ 1 pesanan sah. */
    buyers: number;
    /** Pelanggan dengan ≥ 2 pesanan sah. */
    repeatBuyers: number;
    /** repeatBuyers / buyers dalam persen (0–100, dibulatkan). */
    repeatRate: number;
  };
  orders: {
    total: number;
    byStatus: Record<OrderStatus, number>;
    /** Nilai pesanan sah (paid/processing/completed) bulan berjalan. */
    revenueThisMonth: number;
    /** Rata-rata nilai pesanan sah sepanjang waktu (Rupiah, dibulatkan). */
    averageOrderValue: number;
  };
  interactions: {
    open: number;
    inProgress: number;
    /** Belum selesai dan jadwal follow-up sudah lewat/hari ini. */
    followUpDue: number;
  };
  topCustomers: CrmTopCustomerDTO[];
  generatedAt: string;
}

/** Baris ringkas daftar pesanan (GET /api/orders). Detail lengkap: OrderDTO. */
export interface OrderListItemDTO {
  id: string;
  number: string;
  status: OrderStatus;
  customer: Pick<UserDTO, "id" | "name">;
  itemCount: number;
  totalQuantity: number;
  subtotal: number;
  shippingCost: number;
  discountAmount: number;
  totalAmount: number;
  placedAt: string;
  paidAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
}

// ============================================================
// Katalog portal & status pembayaran (Tahap 3, disambung Tahap 4)
// ============================================================

export type CatalogAvailability = "in_stock" | "low_stock" | "out_of_stock";

export interface CatalogProductDTO {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  description: string | null;
  storageTemperature: number | null;
  shelfLifeDays: number | null;
  sellPrice: number; // Rupiah
  unit: ProductUnit;
  packSize: number | null;
  /** Jumlah yang bisa dipesan saat ini (= stok tercatat, minimal 0). */
  availableQty: number;
  availability: CatalogAvailability;
}

/**
 * Status pembayaran yang diturunkan dari status pesanan.
 * Tahap 4 boleh menambah detail provider, tetapi tidak mengubah arti nilai ini.
 */
export type PaymentState = "unpaid" | "paid" | "cancelled";

export interface OrderPaymentStatusDTO {
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  paymentState: PaymentState;
  amount: number; // Rupiah = Order.totalAmount
  paidAt: string | null;
  /** false bila gateway belum dikonfigurasi (mis. PAYMENT_PROVIDER=none). */
  gatewayConfigured: boolean;
  /** Halaman pembayaran hosted untuk transaksi pending yang masih berlaku. */
  paymentUrl: string | null;

  // --- Tahap 4 (aditif) -------------------------------------
  provider: string | null;
  method: PaymentMethod | null;
  transactionStatus: PaymentTransactionStatus | null;
  externalId: string | null;
  expiresAt: string | null;
  /** Metode yang dapat dipilih pelanggan saat memulai pembayaran baru. */
  availableMethods: readonly PaymentMethod[];
}

// ============================================================
// Pembayaran (Tahap 4)
// ============================================================

export const PAYMENT_METHODS = [
  "qris",
  "virtual_account",
  "ewallet",
  "bank_transfer",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_TRANSACTION_STATUSES = [
  "pending",
  "paid",
  "failed",
  "expired",
] as const;
export type PaymentTransactionStatus =
  (typeof PAYMENT_TRANSACTION_STATUSES)[number];

export interface PaymentInstructionDTO {
  method: PaymentMethod;
  title: string;
  steps: string[];
  /** Virtual Account. */
  vaNumber?: string;
  bankCode?: string;
  bankName?: string;
  accountName?: string;
  /** QRIS (payload simulasi, bukan QR asli). */
  qrPayload?: string;
  /** E-wallet. */
  walletCode?: string;
  walletPhone?: string;
}

export interface PaymentTransactionDTO {
  id: string;
  externalId: string;
  provider: string;
  orderId: string;
  orderNumber: string;
  customer: { id: string; name: string; email: string } | null;
  method: PaymentMethod;
  status: PaymentTransactionStatus;
  amount: number;
  description: string | null;
  vaNumber: string | null;
  bankCode: string | null;
  qrPayload: string | null;
  walletCode: string | null;
  paymentUrl: string | null;
  expiresAt: string;
  paidAt: string | null;
  failedAt: string | null;
  expiredAt: string | null;
  failureReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentEventDTO {
  id: string;
  type: string;
  status: PaymentTransactionStatus;
  providerStatus: string | null;
  signatureValid: boolean | null;
  idempotent: boolean;
  message: string | null;
  createdAt: string;
}

export interface PaymentTransactionDetailDTO extends PaymentTransactionDTO {
  events: PaymentEventDTO[];
  order: {
    id: string;
    number: string;
    status: OrderStatus;
    totalAmount: number;
    paidAt: string | null;
  };
}

export interface PaymentSummaryDTO {
  total: number;
  pending: number;
  paid: number;
  failed: number;
  expired: number;
  pendingAmount: number;
  paidAmount: number;
  paidAmountThisMonth: number;
  /** Transaksi pending yang sudah lewat expiry, atau paid yang pesanannya belum lunas. */
  needsAttention: number;
}

export interface PaymentIntentDTO {
  provider: string;
  externalId: string;
  orderNumber: string;
  amount: number;
  status: "pending";
  method: PaymentMethod;
  paymentUrl: string | null;
  expiresAt: string | null;
  createdAt: string;
  instructions: PaymentInstructionDTO;
}
