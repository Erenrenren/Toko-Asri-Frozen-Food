"use client";

import { Loader2, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { callApi } from "@/components/crm/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

interface ReconcileResult {
  checked: number;
  handled: number;
  skipped: number;
  expired: number;
  markedPaid: number;
  cancelled: number;
  anomalies: number;
}

/**
 * Tombol rekonsiliasi dashboard. Menjalankan expiry + sinkronisasi transaksi
 * dengan pesanan/stok/jurnal, lalu memuat ulang data halaman.
 */
export function PaymentReconcileButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setLoading(true);
    setMessage(null);
    setError(null);

    const result = await callApi<ReconcileResult>("/api/payments/reconcile", {
      method: "POST",
    });

    if (result.ok) {
      setMessage(
        result.message ??
          `Rekonsiliasi selesai: ${result.data.handled} diproses, ${result.data.skipped} dilewati.`,
      );
      router.refresh();
    } else {
      setError(result.message);
    }
    setLoading(false);
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={run}
        disabled={loading}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <RefreshCw className="h-4 w-4" />
        )}
        Rekonsiliasi sekarang
      </Button>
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
