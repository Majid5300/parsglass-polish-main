import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import type { Address, AddressInput } from "@/lib/api/types";

const EMPTY: AddressInput = {
  label: "",
  recipient: "",
  phone: "",
  province: "",
  city: "",
  postalCode: "",
  line1: "",
  isDefault: false,
};

/** Shared by the account address book and the checkout "new address" flow. */
export function AddressForm({
  initial,
  submitLabel = "Save address",
  pending,
  onSubmit,
  onCancel,
}: {
  initial?: Address | null;
  submitLabel?: string;
  pending?: boolean;
  onSubmit: (value: AddressInput) => void;
  onCancel?: () => void;
}) {
  const [form, setForm] = useState<AddressInput>(
    initial
      ? {
          label: initial.label,
          recipient: initial.recipient,
          phone: initial.phone,
          province: initial.province,
          city: initial.city,
          postalCode: initial.postalCode,
          line1: initial.line1,
          isDefault: initial.isDefault,
        }
      : EMPTY,
  );
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof AddressInput>(key: K, value: AddressInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.recipient.trim()) return setError("Recipient name is required");
    if (!/^0\d{10}$/.test(form.phone)) return setError("Enter a valid 11-digit phone number");
    if (!form.line1.trim()) return setError("Street address is required");
    setError(null);
    onSubmit(form);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Label" htmlFor="addr-label" hint="e.g. Home, Office">
          <Input
            id="addr-label"
            value={form.label}
            onChange={(e) => set("label", e.target.value)}
          />
        </Field>
        <Field label="Recipient" htmlFor="addr-recipient" required>
          <Input
            id="addr-recipient"
            value={form.recipient}
            onChange={(e) => set("recipient", e.target.value)}
          />
        </Field>
        <Field label="Phone" htmlFor="addr-phone" required>
          <Input
            id="addr-phone"
            className="num"
            inputMode="numeric"
            placeholder="09123456789"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 11))}
          />
        </Field>
        <Field label="Postal code" htmlFor="addr-postal">
          <Input
            id="addr-postal"
            className="num"
            inputMode="numeric"
            value={form.postalCode}
            onChange={(e) => set("postalCode", e.target.value.replace(/\D/g, "").slice(0, 10))}
          />
        </Field>
        <Field label="Province" htmlFor="addr-province">
          <Input
            id="addr-province"
            value={form.province}
            onChange={(e) => set("province", e.target.value)}
          />
        </Field>
        <Field label="City" htmlFor="addr-city">
          <Input id="addr-city" value={form.city} onChange={(e) => set("city", e.target.value)} />
        </Field>
      </div>

      <Field label="Street address" htmlFor="addr-line1" error={error} required>
        <Textarea
          id="addr-line1"
          rows={3}
          value={form.line1}
          onChange={(e) => set("line1", e.target.value)}
        />
      </Field>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
