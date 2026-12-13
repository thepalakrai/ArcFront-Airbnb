"use client";

import { CreditCard, Lock } from "lucide-react";
import { useState } from "react";
import { type CardErrors, type CardFields, TEST_CARD, formatCardNumber, formatExpiry, validateCard } from "@/lib/payment";

/**
 * Mock card form for the checkout. Values live only in component state and are
 * never sent anywhere: on success the parent just creates the booking.
 */
export default function MockPaymentForm({ onValid, busy, error, amountLabel }: {
  onValid: () => void;
  busy: boolean;
  error: string | null;
  amountLabel: string;
}) {
  const [f, setF] = useState<CardFields>({ name: "", number: "", expiry: "", cvc: "" });
  const [errors, setErrors] = useState<CardErrors>({});

  const set = (k: keyof CardFields, v: string) => {
    setF((p) => ({ ...p, [k]: v }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const submit = (ev: React.FormEvent) => {
    ev.preventDefault();
    const e = validateCard(f);
    setErrors(e);
    if (Object.keys(e).length === 0) onValid();
  };

  const field = (k: keyof CardFields, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <div>
      <label htmlFor={`pay-${k}`} className="mb-1 block text-sm font-medium">{label}</label>
      <input
        id={`pay-${k}`}
        className={`input ${errors[k] ? "!border-brand" : ""}`}
        value={f[k]}
        aria-invalid={!!errors[k]}
        aria-describedby={errors[k] ? `pay-${k}-err` : undefined}
        disabled={busy}
        {...props}
      />
      {errors[k] && <p id={`pay-${k}-err`} role="alert" className="mt-1 text-xs text-brand-dark">{errors[k]}</p>}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate aria-labelledby="pay-h" data-testid="mock-payment">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="pay-h" className="flex items-center gap-2 text-[22px] font-semibold"><CreditCard size={22} aria-hidden="true" /> Pay with card</h2>
        <button
          type="button"
          className="text-sm font-semibold underline disabled:opacity-50"
          disabled={busy}
          onClick={() => { setF({ ...TEST_CARD }); setErrors({}); }}
        >
          Use test card
        </button>
      </div>
      <p className="mb-4 flex gap-2 rounded-xl bg-wash p-3 text-sm text-ink-soft" role="note">
        <Lock size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span><b className="text-ink">Demo payment.</b> This is a simulated step: your card details stay in this form, are never sent or stored, and nothing is charged. Use <b className="text-ink">4242 4242 4242 4242</b>, any future expiry and any CVC.</span>
      </p>

      <div className="space-y-4">
        {field("name", "Name on card", { autoComplete: "cc-name", placeholder: "As shown on the card", maxLength: 80, onChange: (e) => set("name", e.target.value) })}
        {field("number", "Card number", { autoComplete: "cc-number", inputMode: "numeric", placeholder: "1234 5678 9012 3456", onChange: (e) => set("number", formatCardNumber(e.target.value)) })}
        <div className="grid grid-cols-2 gap-4">
          {field("expiry", "Expiry", { autoComplete: "cc-exp", inputMode: "numeric", placeholder: "MM/YY", onChange: (e) => set("expiry", formatExpiry(e.target.value)) })}
          {field("cvc", "CVC", { autoComplete: "cc-csc", inputMode: "numeric", placeholder: "123", maxLength: 4, onChange: (e) => set("cvc", e.target.value.replace(/\D/g, "")) })}
        </div>
      </div>

      {error && <p role="alert" className="mt-4 rounded-lg border border-brand/40 bg-brand/10 p-3 text-sm text-brand-dark">{error}</p>}
      <button type="submit" className="btn-primary mt-6 w-full sm:w-auto sm:min-w-[260px]" disabled={busy}>
        {busy ? "Confirming…" : `Pay ${amountLabel} & confirm`}
      </button>
    </form>
  );
}
