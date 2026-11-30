"use client";

import { Ban, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { callApi } from "@/components/crm/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";

const REASONS = [
  "Salah memilih produk/jumlah",
  "Ingin mengganti alamat pengiriman",
  "Tidak jadi membeli",
  "Lainnya",
];

/** Pembatalan oleh pelanggan — hanya untuk pesanan yang belum dibayar. */
export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setLoading(true);
    setError(null);
    const result = await callApi(`/api/orders/${orderId}/status`, {
      method: "PATCH",
      body: { status: "cancelled", note: `Dibatalkan pelanggan: ${reason}` },
    });
    setLoading(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="border-rose-200 text-rose-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
        onClick={() => setOpen(true)}
      >
        <Ban className="h-3.5 w-3.5" /> Batalkan pesanan
      </Button>
    );
  }

  return (
    <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/60 p-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <label htmlFor="cancelReason" className="label-base text-xs text-rose-800">
        Alasan pembatalan
      </label>
      <Select id="cancelReason" value={reason} onChange={(event) => setReason(event.target.value)}>
        {REASONS.map((item) => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </Select>
      <div className="flex gap-2">
        <Button variant="danger" size="sm" disabled={loading} onClick={() => void cancel()}>
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
          Ya, batalkan
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Tidak jadi
        </Button>
      </div>
    </div>
  );
}
