"use client";

import { Loader2, MessageSquarePlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { callApi, firstFieldErrors } from "@/components/crm/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { INTERACTION_TYPE_LABELS } from "@/lib/constants";
import { INTERACTION_TYPES, type InteractionType } from "@/types/domain";

interface InteractionFormProps {
  customerId: string;
  orders: Array<{ id: string; number: string }>;
}

const EMPTY = { type: "follow_up" as InteractionType, subject: "", notes: "", followUpAt: "", orderId: "" };

/** Catat keluhan, pertanyaan, atau jadwal follow-up untuk pelanggan. */
export function InteractionForm({ customerId, orders }: InteractionFormProps) {
  const router = useRouter();
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  function update<K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});

    const result = await callApi(`/api/crm/customers/${customerId}/interactions`, {
      method: "POST",
      body: {
        type: form.type,
        subject: form.subject,
        notes: form.notes,
        orderId: form.orderId,
        // Tanggal dari input date diperlakukan sebagai pukul 09.00 waktu lokal.
        followUpAt: form.followUpAt ? new Date(`${form.followUpAt}T09:00:00`).toISOString() : "",
      },
    });
    setSaving(false);

    if (!result.ok) {
      setError(result.message);
      setFieldErrors(firstFieldErrors(result.details));
      return;
    }
    setForm(EMPTY);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="interactionType" className="label-base">
            Jenis
          </label>
          <Select
            id="interactionType"
            value={form.type}
            onChange={(event) => update("type", event.target.value as InteractionType)}
          >
            {INTERACTION_TYPES.map((type) => (
              <option key={type} value={type}>
                {INTERACTION_TYPE_LABELS[type]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="followUpAt" className="label-base">
            Jadwal follow-up <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <Input
            id="followUpAt"
            type="date"
            value={form.followUpAt}
            onChange={(event) => update("followUpAt", event.target.value)}
          />
        </div>
      </div>
      <div>
        <label htmlFor="subject" className="label-base">
          Subjek
        </label>
        <Input
          id="subject"
          value={form.subject}
          maxLength={120}
          onChange={(event) => update("subject", event.target.value)}
          placeholder="Mis. Nugget diterima sudah mencair"
          required
        />
        {fieldErrors.subject && <p className="mt-1 text-xs text-rose-600">{fieldErrors.subject}</p>}
      </div>
      {orders.length > 0 && (
        <div>
          <label htmlFor="orderId" className="label-base">
            Terkait pesanan <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <Select
            id="orderId"
            value={form.orderId}
            onChange={(event) => update("orderId", event.target.value)}
          >
            <option value="">Tidak terkait pesanan</option>
            {orders.map((order) => (
              <option key={order.id} value={order.id}>
                {order.number}
              </option>
            ))}
          </Select>
        </div>
      )}
      <div>
        <label htmlFor="notes" className="label-base">
          Catatan
        </label>
        <Textarea
          id="notes"
          value={form.notes}
          maxLength={2000}
          onChange={(event) => update("notes", event.target.value)}
          placeholder="Kronologi, permintaan pelanggan, dan tindakan yang dijanjikan."
        />
      </div>
      <Button type="submit" disabled={saving}>
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <MessageSquarePlus className="h-4 w-4" />
        )}
        Simpan catatan
      </Button>
    </form>
  );
}
