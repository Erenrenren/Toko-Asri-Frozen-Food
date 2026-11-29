"use client";

import { CheckCircle2, Loader2, PlayCircle, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { callApi } from "@/components/crm/api-client";
import { Button } from "@/components/ui/button";
import type { InteractionStatus } from "@/types/domain";

interface InteractionStatusActionsProps {
  interactionId: string;
  status: InteractionStatus;
}

/** Tombol ubah status catatan interaksi: tangani → selesai, atau buka kembali. */
export function InteractionStatusActions({ interactionId, status }: InteractionStatusActionsProps) {
  const router = useRouter();
  const [loading, setLoading] = useState<InteractionStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function change(next: InteractionStatus) {
    setLoading(next);
    setError(null);
    const result = await callApi(`/api/crm/interactions/${interactionId}`, {
      method: "PATCH",
      body: { status: next },
    });
    setLoading(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    router.refresh();
  }

  const icon = (target: InteractionStatus, Icon: typeof PlayCircle) =>
    loading === target ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "open" && (
        <Button size="sm" variant="outline" disabled={loading !== null} onClick={() => void change("in_progress")}>
          {icon("in_progress", PlayCircle)} Tangani
        </Button>
      )}
      {status !== "resolved" && (
        <Button size="sm" variant="outline" disabled={loading !== null} onClick={() => void change("resolved")}>
          {icon("resolved", CheckCircle2)} Tandai selesai
        </Button>
      )}
      {status === "resolved" && (
        <Button size="sm" variant="ghost" disabled={loading !== null} onClick={() => void change("open")}>
          {icon("open", RotateCcw)} Buka kembali
        </Button>
      )}
      {error && <span className="text-xs text-rose-600">{error}</span>}
    </div>
  );
}
