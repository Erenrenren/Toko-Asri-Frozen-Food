"use client";

import { Loader2, MapPinPlus } from "lucide-react";
import { useState } from "react";

import { callApi, firstFieldErrors } from "@/components/crm/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CustomerAddressDTO } from "@/types/domain";

interface AddressFormProps {
  defaultName: string;
  defaultPhone: string | null;
  onSaved: (address: CustomerAddressDTO) => void;
  onCancel?: () => void;
}

const fields = [
  { key: "label", label: "Label", placeholder: "Rumah / Kantor / Toko", span: 1 },
  { key: "recipientName", label: "Nama penerima", placeholder: "", span: 1 },
  { key: "phone", label: "No. HP penerima", placeholder: "08xxxxxxxxxx", span: 1 },
  { key: "city", label: "Kota", placeholder: "Semarang", span: 1 },
  { key: "addressLine", label: "Alamat lengkap", placeholder: "Jalan, nomor rumah, RT/RW", span: 2 },
  { key: "district", label: "Kecamatan (opsional)", placeholder: "Tembalang", span: 1 },
  { key: "postalCode", label: "Kode pos (opsional)", placeholder: "50275", span: 1 },
  { key: "notes", label: "Patokan (opsional)", placeholder: "Pagar hijau, dekat masjid", span: 2 },
] as const;

type FieldKey = (typeof fields)[number]["key"];

/** Form singkat tambah alamat pengiriman dari portal pelanggan. */
export function AddressForm({ defaultName, defaultPhone, onSaved, onCancel }: AddressFormProps) {
  const [values, setValues] = useState<Record<FieldKey, string>>({
    label: "Rumah",
    recipientName: defaultName,
    phone: defaultPhone ?? "",
    city: "",
    addressLine: "",
    district: "",
    postalCode: "",
    notes: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setFieldErrors({});
    const result = await callApi<CustomerAddressDTO>("/api/portal/addresses", {
      method: "POST",
      body: { ...values, isPrimary: false },
    });
    setSaving(false);
    if (!result.ok) {
      setError(result.message);
      setFieldErrors(firstFieldErrors(result.details));
      return;
    }
    onSaved(result.data);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <div key={field.key} className={field.span === 2 ? "sm:col-span-2" : undefined}>
            <label htmlFor={`address-${field.key}`} className="label-base text-xs">
              {field.label}
            </label>
            <Input
              id={`address-${field.key}`}
              value={values[field.key]}
              placeholder={field.placeholder}
              onChange={(event) =>
                setValues((current) => ({ ...current, [field.key]: event.target.value }))
              }
            />
            {fieldErrors[field.key] && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors[field.key]}</p>
            )}
          </div>
        ))}
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <MapPinPlus className="h-3.5 w-3.5" />}
          Simpan alamat
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
            Batal
          </Button>
        )}
      </div>
    </form>
  );
}
