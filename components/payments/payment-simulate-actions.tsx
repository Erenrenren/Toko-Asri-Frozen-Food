"use client";

import { CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { callApi } from "@/components/crm/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

type Action = "pay" | "fail" | "expire";

interface PaymentSimulateActionsProps {
  externalId: string;
  /** Token dari paymentUrl; kosongkan bila memakai sesi admin/staff. */
  token?: string;
  /** Tampilkan hanya tombol utama (untuk dashboard). */
  compact?: boolean;
}

const LABELS: Record<Action, string> = {
  pay: "Simulasikan lunas",
  fail: "Simulasikan gagal",
  expire: "Kedaluwarsakan",
};

/**
 * Kontrol mode sandbox. Hanya tampil bila PAYMENT_SIMULATION_ENABLED=true.
 * Setiap aksi memanggil endpoint yang menandatangani callback internal,
 * sehingga alur verifikasi & rekonsiliasi tetap sama dengan webhook nyata.
 */
export function PaymentSimulateActions({
  externalId,
  token,
  compact = false,
}: PaymentSimulateActionsProps) {
  const router = useRouter();
  const [loading, setLoading] = useState<Action | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(action: Action) {
    setLoading(action);
    setMessage(null);
    setError(null);

    const result = await callApi<{
      handled: boolean;
      orderStatus: string;
    }>(`/api/payments/sandbox/${encodeURIComponent(externalId)}/simulate`, {
      method: "POST",
      body: { action, token },
    });

    if (result.ok) {
      setMessage(
        result.data.handled
          ? `${LABELS[action]} berhasil. Status pesanan: ${result.data.orderStatus}.`
          : "Callback diproses tetapi tidak mengubah status (idempoten/terlambat).",
      );
      router.refresh();
    } else {
      setError(result.message);
    }
    setLoading(null);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          onClick={() => run("pay")}
          disabled={loading !== null}
        >
          {loading === "pay" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          {LABELS.pay}
        </Button>
        {!compact && (
          <>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => run("fail")}
              disabled={loading !== null}
            >
              {loading === "fail" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <XCircle className="h-4 w-4" />
              )}
              {LABELS.fail}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => run("expire")}
              disabled={loading !== null}
            >
              {loading === "expire" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Clock className="h-4 w-4" />
              )}
              {LABELS.expire}
            </Button>
          </>
        )}
      </div>
      {message && (
        <Alert tone="success" className="text-xs">
          {message}
        </Alert>
      )}
      {error && (
        <Alert tone="danger" className="text-xs">
          {error}
        </Alert>
      )}
    </div>
  );
}
