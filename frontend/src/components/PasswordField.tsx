"use client";

import { Check, Circle, Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";

/** Mirrors backend `password_problem`: 8+ characters with a letter and a number. */
export function passwordRules(pw: string) {
  return [
    { key: "len", label: "At least 8 characters", ok: pw.length >= 8 },
    { key: "letter", label: "A letter", ok: /[A-Za-zÀ-ɏ]/.test(pw) },
    { key: "digit", label: "A number", ok: /\d/.test(pw) },
  ];
}

export const passwordIsValid = (pw: string) => passwordRules(pw).every((r) => r.ok);

/** Live checklist + strength bar shown under a "new password" field. */
export function PasswordRules({ value, id }: { value: string; id?: string }) {
  const rules = passwordRules(value);
  const score = rules.filter((r) => r.ok).length + (value.length >= 12 ? 1 : 0);
  const label = !value ? "" : score <= 1 ? "Weak" : score === 2 ? "Fair" : score === 3 ? "Good" : "Strong";
  const bar = score <= 1 ? "bg-brand" : score === 2 ? "bg-amber-500" : "bg-green-600";
  return (
    <div id={id} className="mt-2" aria-live="polite">
      <div className="flex items-center gap-3">
        <div className="flex h-1.5 flex-1 gap-1" aria-hidden="true">
          {[1, 2, 3, 4].map((n) => (
            <span key={n} className={`flex-1 rounded-full ${value && n <= score ? bar : "bg-line"}`} />
          ))}
        </div>
        <span className="w-12 text-right text-xs font-semibold text-ink-soft">{label}</span>
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
        {rules.map((r) => (
          <li key={r.key} className={`flex items-center gap-1 ${r.ok ? "text-green-600" : "text-ink-soft"}`}>
            {r.ok ? <Check size={12} strokeWidth={3} /> : <Circle size={10} />}
            {r.label}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface Props {
  label: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete?: string;
  placeholder?: string;
  /** show the live strength / rules hint (use for "new password" fields) */
  showRules?: boolean;
  required?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
  /** extra element rendered at the right of the label row (e.g. "Forgot password?") */
  labelAside?: React.ReactNode;
  onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
}

/** Labelled password input with a show / hide toggle. */
export default function PasswordField({
  label, value, onChange, autoComplete, placeholder, showRules, required, autoFocus, disabled, labelAside, onKeyDown,
}: Props) {
  const uid = useId();
  const [show, setShow] = useState(false);
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <label htmlFor={uid} className="block text-sm font-medium">{label}</label>
        {labelAside}
      </div>
      <div className="relative">
        <input
          id={uid} type={show ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete} placeholder={placeholder} required={required} autoFocus={autoFocus}
          disabled={disabled} onKeyDown={onKeyDown} maxLength={128}
          aria-describedby={showRules ? `${uid}-rules` : undefined}
          className="input !pr-11"
        />
        <button
          type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}
          aria-pressed={show}
          className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-ink-soft transition hover:bg-wash hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-ink"
        >
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
      {showRules && <PasswordRules value={value} id={`${uid}-rules`} />}
    </div>
  );
}
