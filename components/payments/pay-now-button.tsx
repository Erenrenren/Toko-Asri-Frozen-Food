"use client";

import { CreditCard, ExternalLink, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { callApi } from "@/components/crm/api-client";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  PAYMENT_METHOD_DESCRIPTIONS,
  PAYMENT_METHOD_LABELS,
} from "@/lib/constants";
import type { PaymentMethod } from "@/types/domain";

interface PayNowButtonProps {
  orderId: string;
  methods: readonly PaymentMethod[];
  defaultMethod?: PaymentMethod;
  existingPaymentUrl?: string | null;
}

/**
 * Inisiasi pembayaran dari portal pelanggan.
 * Server memilih provider & membuat transaksi; client hanya menerima URL.
 */
export function PayNowButton({
  orderId,
  methods,
  defaultMethod,
  existingPaymentUrl,
}: PayNowButtonProps) {
  const router = useRouter();
  const [method, setMethod] = useState<PaymentMethod>(
    defaultMethod ?? methods[0] ?? "qris",
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startPayment() {
    setLoading(true);
    setError(null);

    const result = await callApi<{ paymentUrl: string | null }>(
      `/api/payments/${orderId}`,
      { method: "POST", body: { method } },
    );

    if (!result.ok) {
      setError(result.message);
      setLoading(false);
      return;
    }

    if (result.data.paymentUrl) {
      window.location.assign(result.data.paymentUrl);
      return;
    }

    setError("Tautan pembayaran belum tersedia. Coba lagi atau hubungi toko.");
    setLoading(false);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {existingPaymentUrl && (
        <a
          href={existingPaymentUrl}
          className={buttonClasses({ variant: "outline", size: "sm" })}
        >
          <ExternalLink className="h-4 w-4" />
          Lanjutkan pembayaran
        </a>
      )}

      <div className="space-y-1.5">
        <label
          htmlFor="payment-method"
          className="text-xs font-semibold text-slate-600"
        >
          Metode pembayaran
        </label>
        <Select
          id="payment-method"
          value={method}
          onChange={(event) => setMethod(event.target.value as PaymentMethod)}
          disabled={loading}
        >
          {methods.map((value) => (
            <option key={value} value={value}>
              {PAYMENT_METHOD_LABELS[value]}
            </option>
          ))}
        </Select>
        <p className="text-[11px] leading-relaxed text-slate-500">
          {PAYMENT_METHOD_DESCRIPTIONS[method]}
        </p>
      </div>

      <Button type="button" size="sm" onClick={startPayment} disabled={loading}>
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <CreditCard className="h-4 w-4" />
        )}
        Bayar sekarang
      </Button>

      {error && (
        <Alert tone="danger" className="text-xs">
          {error}
        </Alert>
      )}
    </div>
  );
}
