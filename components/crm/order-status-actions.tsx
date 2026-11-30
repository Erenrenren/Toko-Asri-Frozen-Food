"use client";

import { Ban, CheckCheck, Loader2, PackageCheck, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { callApi } from "@/components/crm/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ORDER_STATUS_TRANSITIONS } from "@/lib/constants";
import type { OrderStatus } from "@/types/domain";

interface OrderStatusActionsProps {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
}

const ACTIONS: Partial<Record<OrderStatus, { label: string; icon: typeof Wallet; hint: string }>> = {
  paid: {
    label: "Tandai sudah dibayar",
    icon: Wallet,
    hint: "Untuk pembayaran manual (transfer/tunai). Jurnal pemasukan ERP dibuat otomatis.",
  },
  processing: {
    label: "Proses pesanan",
    icon: PackageCheck,
    hint: "Pesanan sedang disiapkan/dikirim.",
  },
  completed: {
    label: "Tandai selesai",
    icon: CheckCheck,
    hint: "Barang sudah diterima pelanggan.",
  },
};

/**
 * Tombol transisi status untuk admin/staff, mengikuti ORDER_STATUS_TRANSITIONS.
 * Pembatalan meminta alasan dan mengembalikan stok secara otomatis.
 */
export function OrderStatusActions({ orderId, orderNumber, status }: OrderStatusActionsProps) {
  const router = useRouter();
  const [loading, setLoading] = useState<OrderStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const next = ORDER_STATUS_TRANSITIONS[status];
  if (next.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Pesanan sudah berstatus akhir dan tidak dapat diubah lagi.
      </p>
    );
  }

  async function change(target: OrderStatus, targetNote: string) {
    setLoading(target);
    setError(null);
    const result = await callApi(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      body: { status: target, note: targetNote },
    });
    setLoading(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setNote("");
    setCancelOpen(false);
    setCancelReason("");
    router.refresh();
  }

  return (
    <div className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}

      {next.some((target) => target !== "cancelled") && (
        <div className="space-y-3">
          <div>
            <label htmlFor="statusNote" className="label-base">
              Catatan <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <Input
              id="statusNote"
              value={note}
              maxLength={500}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Mis. dibayar via transfer BCA, dikirim kurir toko"
            />
          </div>
          {next
            .filter((target) => target !== "cancelled")
            .map((target) => {
              const action = ACTIONS[target];
              if (!action) return null;
              const Icon = action.icon;
              return (
                <div key={target}>
                  <Button
                    className="w-full"
                    disabled={loading !== null}
                    onClick={() => void change(target, note)}
                  >
                    {loading === target ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Icon className="h-4 w-4" />
                    )}
                    {action.label}
                  </Button>
                  <p className="mt-1 text-[11px] text-slate-400">{action.hint}</p>
                </div>
              );
            })}
        </div>
      )}

      {next.includes("cancelled") &&
        (cancelOpen ? (
          <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
            <label htmlFor="cancelReason" className="label-base text-rose-800">
              Alasan pembatalan {orderNumber}
            </label>
            <Textarea
              id="cancelReason"
              value={cancelReason}
              maxLength={500}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder="Mis. pelanggan membatalkan, stok rusak saat dikemas"
              className="min-h-[4.5rem] bg-white"
            />
            <p className="text-[11px] text-rose-700">
              Stok dikembalikan otomatis dan jurnal pemasukan (bila ada) dibatalkan.
            </p>
            <div className="flex gap-2">
              <Button
                variant="danger"
                size="sm"
                disabled={loading !== null || cancelReason.trim().length === 0}
                onClick={() => void change("cancelled", cancelReason)}
              >
                {loading === "cancelled" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Ban className="h-3.5 w-3.5" />
                )}
                Konfirmasi batal
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setCancelOpen(false)}>
                Tutup
              </Button>
            </div>
          </div>
        ) : (
          <Button
            variant="outline"
            className="w-full border-rose-200 text-rose-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
            disabled={loading !== null}
            onClick={() => setCancelOpen(true)}
          >
            <Ban className="h-4 w-4" /> Batalkan pesanan
          </Button>
        ))}
    </div>
  );
}
