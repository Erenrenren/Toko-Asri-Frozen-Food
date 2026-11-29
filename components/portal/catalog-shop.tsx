"use client";

import {
  CalendarClock,
  Loader2,
  MapPin,
  Minus,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Snowflake,
  Thermometer,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { callApi } from "@/components/crm/api-client";
import { AvailabilityBadge } from "@/components/crm/crm-badges";
import { AddressForm } from "@/components/portal/address-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  ORDER_SHIPPING_RULES,
  PRODUCT_CATEGORY_LABELS,
  PRODUCT_UNIT_LABELS,
} from "@/lib/constants";
import { cn, formatCurrency, formatNumber } from "@/lib/format";
import {
  PRODUCT_CATEGORIES,
  type CatalogProductDTO,
  type CustomerAddressDTO,
  type CustomerType,
  type OrderDTO,
  type ProductCategory,
} from "@/types/domain";

interface CatalogShopProps {
  products: CatalogProductDTO[];
  addresses: CustomerAddressDTO[];
  customerType: CustomerType;
  customerName: string;
  customerPhone: string | null;
}

/** Keranjang disimpan per browser agar tidak hilang saat halaman dimuat ulang. */
const CART_KEY = "tasri_portal_cart_v1";
type Cart = Record<string, number>;

function loadCart(): Cart {
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : {};
    return typeof parsed === "object" && parsed !== null ? (parsed as Cart) : {};
  } catch {
    return {};
  }
}

function saveCart(cart: Cart) {
  try {
    window.localStorage.setItem(CART_KEY, JSON.stringify(cart));
  } catch {
    // Penyimpanan browser tidak tersedia: keranjang tetap berjalan di memori.
  }
}

/** Estimasi ongkir di sisi client; nilai final selalu dihitung ulang server. */
function estimateShipping(subtotal: number, customerType: CustomerType) {
  if (subtotal === 0) return 0;
  if (ORDER_SHIPPING_RULES.freeShippingCustomerTypes.includes(customerType)) return 0;
  if (subtotal >= ORDER_SHIPPING_RULES.freeShippingMinSubtotal) return 0;
  return ORDER_SHIPPING_RULES.flatFee;
}

export function CatalogShop({
  products,
  addresses: initialAddresses,
  customerType,
  customerName,
  customerPhone,
}: CatalogShopProps) {
  const router = useRouter();
  const [cart, setCart] = useState<Cart>({});
  const [cartLoaded, setCartLoaded] = useState(false);
  const [category, setCategory] = useState<ProductCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [addresses, setAddresses] = useState(initialAddresses);
  const [addressId, setAddressId] = useState(
    initialAddresses.find((address) => address.isPrimary)?.id ?? initialAddresses[0]?.id ?? "",
  );
  const [showAddressForm, setShowAddressForm] = useState(initialAddresses.length === 0);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products],
  );

  // Muat keranjang tersimpan, buang produk yang sudah tidak ada & sesuaikan dengan stok.
  useEffect(() => {
    const stored = loadCart();
    const cleaned: Cart = {};
    for (const [productId, qty] of Object.entries(stored)) {
      const product = productById.get(productId);
      if (product && product.availableQty > 0 && Number.isInteger(qty) && qty > 0) {
        cleaned[productId] = Math.min(qty, product.availableQty);
      }
    }
    setCart(cleaned);
    setCartLoaded(true);
  }, [productById]);

  useEffect(() => {
    if (cartLoaded) saveCart(cart);
  }, [cart, cartLoaded]);

  const visibleProducts = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return products.filter(
      (product) =>
        (category === "all" || product.category === category) &&
        (!keyword ||
          product.name.toLowerCase().includes(keyword) ||
          product.sku.toLowerCase().includes(keyword)),
    );
  }, [products, category, search]);

  const cartLines = Object.entries(cart).flatMap(([productId, quantity]) => {
    const product = productById.get(productId);
    return product ? [{ product, quantity, subtotal: product.sellPrice * quantity }] : [];
  });
  const subtotal = cartLines.reduce((sum, line) => sum + line.subtotal, 0);
  const shipping = estimateShipping(subtotal, customerType);
  const total = subtotal + shipping;
  const itemCount = cartLines.reduce((sum, line) => sum + line.quantity, 0);
  const amountToFreeShipping = ORDER_SHIPPING_RULES.freeShippingMinSubtotal - subtotal;

  function setQuantity(product: CatalogProductDTO, quantity: number) {
    setError(null);
    setCart((current) => {
      const next = { ...current };
      const clamped = Math.max(0, Math.min(Math.floor(quantity) || 0, product.availableQty));
      if (clamped === 0) delete next[product.id];
      else next[product.id] = clamped;
      return next;
    });
  }

  async function handleCheckout() {
    if (cartLines.length === 0) return;
    if (!addressId) {
      setError("Pilih atau tambahkan alamat pengiriman terlebih dahulu.");
      return;
    }
    setSubmitting(true);
    setError(null);
    const result = await callApi<OrderDTO>("/api/orders", {
      method: "POST",
      body: {
        addressId,
        notes,
        items: cartLines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
      },
    });

    if (!result.ok) {
      setSubmitting(false);
      setError(result.message);
      // Stok bisa berubah sejak halaman dibuka; muat ulang data katalog.
      router.refresh();
      return;
    }
    setCart({});
    saveCart({});
    router.push(`/portal/orders/${result.data.id}?placed=1`);
  }

  const chipClass = (active: boolean) =>
    cn(
      "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
      active
        ? "bg-brand-600 text-white"
        : "border border-slate-200 bg-white text-slate-600 hover:border-brand-300 hover:text-brand-700",
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Cari produk frozen food..."
              className="input-base pl-9"
              aria-label="Cari produk"
            />
          </div>
          <Badge tone="slate">{formatNumber(visibleProducts.length)} produk</Badge>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" className={chipClass(category === "all")} onClick={() => setCategory("all")}>
            Semua
          </button>
          {PRODUCT_CATEGORIES.map((value) => (
            <button
              key={value}
              type="button"
              className={chipClass(category === value)}
              onClick={() => setCategory(value)}
            >
              {PRODUCT_CATEGORY_LABELS[value]}
            </button>
          ))}
        </div>

        {visibleProducts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Produk tidak ditemukan. Coba kata kunci atau kategori lain.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleProducts.map((product) => {
              const inCart = cart[product.id] ?? 0;
              const soldOut = product.availableQty === 0;
              return (
                <article
                  key={product.id}
                  className={cn(
                    "flex flex-col overflow-hidden rounded-2xl border bg-white shadow-card transition",
                    inCart > 0 ? "border-brand-300 ring-2 ring-brand-100" : "border-slate-200",
                    soldOut && "opacity-70",
                  )}
                >
                  <div className="relative flex h-28 items-center justify-center bg-gradient-to-br from-brand-50 via-white to-sky-50">
                    <Snowflake className="h-10 w-10 text-brand-500/70" />
                    <span className="absolute left-3 top-3">
                      <Badge tone="brand">{PRODUCT_CATEGORY_LABELS[product.category]}</Badge>
                    </span>
                    <span className="absolute right-3 top-3">
                      <AvailabilityBadge availability={product.availability} />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <p className="text-[11px] text-slate-400">{product.sku}</p>
                    <h3 className="text-sm font-semibold text-slate-900">{product.name}</h3>
                    <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-0.5">
                        <Thermometer className="h-3 w-3 text-brand-500" />
                        {product.storageTemperature !== null ? `${product.storageTemperature}°C` : "Beku"}
                      </span>
                      {product.shelfLifeDays && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-0.5">
                          <CalendarClock className="h-3 w-3 text-brand-500" />
                          {product.shelfLifeDays} hari
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-0.5">
                        <Package className="h-3 w-3 text-brand-500" />
                        Stok {formatNumber(product.availableQty)} {PRODUCT_UNIT_LABELS[product.unit]}
                      </span>
                    </div>
                    <div className="mt-auto flex items-end justify-between gap-2 pt-4">
                      <p className="text-base font-bold text-slate-900">
                        {formatCurrency(product.sellPrice)}
                        <span className="ml-1 text-[11px] font-normal text-slate-400">
                          / {PRODUCT_UNIT_LABELS[product.unit]}
                        </span>
                      </p>
                      {inCart === 0 ? (
                        <Button size="sm" disabled={soldOut} onClick={() => setQuantity(product, 1)}>
                          <Plus className="h-3.5 w-3.5" /> {soldOut ? "Habis" : "Tambah"}
                        </Button>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                            onClick={() => setQuantity(product, inCart - 1)}
                            aria-label={`Kurangi ${product.name}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-8 text-center text-sm font-semibold">{inCart}</span>
                          <button
                            type="button"
                            className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                            onClick={() => setQuantity(product, inCart + 1)}
                            disabled={inCart >= product.availableQty}
                            aria-label={`Tambah ${product.name}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="card space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <ShoppingCart className="h-4 w-4 text-brand-600" /> Keranjang
            </h2>
            <Badge tone={itemCount > 0 ? "brand" : "slate"}>{formatNumber(itemCount)} item</Badge>
          </div>

          {cartLines.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-center text-xs text-slate-500">
              Keranjang masih kosong. Pilih produk dari katalog.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {cartLines.map((line) => (
                <li key={line.product.id} className="flex items-start justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{line.product.name}</p>
                    <div className="mt-1 flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={line.product.availableQty}
                        value={line.quantity}
                        onChange={(event) => setQuantity(line.product, Number(event.target.value))}
                        className="input-base h-8 w-16 px-2 py-1 text-xs"
                        aria-label={`Jumlah ${line.product.name}`}
                      />
                      <span className="text-[11px] text-slate-400">
                        × {formatCurrency(line.product.sellPrice)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className="text-sm font-semibold text-slate-900">
                      {formatCurrency(line.subtotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity(line.product, 0)}
                      className="text-slate-400 hover:text-rose-600"
                      aria-label={`Hapus ${line.product.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="space-y-1.5 border-t border-slate-100 pt-3 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Ongkir (estimasi)</span>
              <span>{subtotal > 0 && shipping === 0 ? "Gratis" : formatCurrency(shipping)}</span>
            </div>
            {subtotal > 0 && shipping > 0 && amountToFreeShipping > 0 && (
              <p className="text-[11px] text-brand-700">
                Belanja {formatCurrency(amountToFreeShipping)} lagi untuk gratis ongkir.
              </p>
            )}
            <div className="flex justify-between border-t border-slate-100 pt-2 text-base font-bold text-slate-900">
              <span>Total</span>
              <span>{formatCurrency(total)}</span>
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-100 pt-3">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800">
              <MapPin className="h-4 w-4 text-brand-600" /> Alamat pengiriman
            </p>
            {addresses.length > 0 && (
              <Select value={addressId} onChange={(event) => setAddressId(event.target.value)} aria-label="Pilih alamat">
                {addresses.map((address) => (
                  <option key={address.id} value={address.id}>
                    {address.label} — {address.city}
                    {address.isPrimary ? " (utama)" : ""}
                  </option>
                ))}
              </Select>
            )}
            {showAddressForm ? (
              <div className="rounded-xl border border-dashed border-slate-200 p-3">
                <AddressForm
                  defaultName={customerName}
                  defaultPhone={customerPhone}
                  onSaved={(address) => {
                    setAddresses((current) => [...current, address]);
                    setAddressId(address.id);
                    setShowAddressForm(false);
                  }}
                  onCancel={addresses.length > 0 ? () => setShowAddressForm(false) : undefined}
                />
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAddressForm(true)}
                className="text-xs font-semibold text-brand-700 hover:underline"
              >
                + Tambah alamat baru
              </button>
            )}
          </div>

          <div>
            <label htmlFor="orderNotes" className="label-base text-xs">
              Catatan pesanan (opsional)
            </label>
            <Textarea
              id="orderNotes"
              value={notes}
              maxLength={500}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Mis. kirim sore hari, titip ke satpam"
              className="min-h-[4rem]"
            />
          </div>

          {error && <Alert tone="danger">{error}</Alert>}

          <Button
            className="w-full"
            size="lg"
            disabled={submitting || cartLines.length === 0 || !addressId}
            onClick={() => void handleCheckout()}
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
            Buat pesanan
          </Button>
          <p className="text-center text-[11px] text-slate-400">
            Stok dikunci saat pesanan dibuat. Pembayaran dikonfirmasi oleh toko
            (pembayaran online hadir di Tahap 4).
          </p>
        </div>
      </aside>
    </div>
  );
}
