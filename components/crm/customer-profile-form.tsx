"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { callApi } from "@/components/crm/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CUSTOMER_TYPE_LABELS } from "@/lib/constants";
import { CUSTOMER_TYPES, type CustomerDetailDTO, type CustomerType } from "@/types/domain";

interface CustomerProfileFormProps {
  customer: Pick<CustomerDetailDTO, "id" | "customerType" | "preferenceNotes">;
}

/** Ubah tipe pelanggan & catatan preferensi/kebutuhan khusus. */
export function CustomerProfileForm({ customer }: CustomerProfileFormProps) {
  const router = useRouter();
  const [customerType, setCustomerType] = useState<CustomerType>(customer.customerType);
  const [notes, setNotes] = useState(customer.preferenceNotes ?? "");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "danger"; text: string } | null>(
    null,
  );

  const isDirty =
    customerType !== customer.customerType || notes.trim() !== (customer.preferenceNotes ?? "");

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    const result = await callApi(`/api/crm/customers/${customer.id}`, {
      method: "PATCH",
      body: { customerType, preferenceNotes: notes },
    });
    setSaving(false);

    if (!result.ok) {
      setFeedback({ tone: "danger", text: result.message });
      return;
    }
    setFeedback({ tone: "success", text: "Profil pelanggan tersimpan." });
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {feedback && <Alert tone={feedback.tone}>{feedback.text}</Alert>}
      <div>
        <label htmlFor="customerType" className="label-base">
          Tipe pelanggan
        </label>
        <Select
          id="customerType"
          value={customerType}
          onChange={(event) => setCustomerType(event.target.value as CustomerType)}
        >
          {CUSTOMER_TYPES.map((type) => (
            <option key={type} value={type}>
              {CUSTOMER_TYPE_LABELS[type]}
            </option>
          ))}
        </Select>
        <p className="mt-1 text-[11px] text-slate-400">
          Reseller mendapat gratis ongkir otomatis saat checkout.
        </p>
      </div>
      <div>
        <label htmlFor="preferenceNotes" className="label-base">
          Catatan preferensi / kebutuhan khusus
        </label>
        <Textarea
          id="preferenceNotes"
          value={notes}
          maxLength={1000}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Mis. pesan rutin tiap Senin, minta kemasan es batu tambahan, hanya produk halal..."
        />
      </div>
      <Button type="submit" disabled={saving || !isDirty}>
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
        Simpan profil
      </Button>
    </form>
  );
}
