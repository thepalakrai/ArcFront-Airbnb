"use client";

import { Minus, Plus } from "lucide-react";

interface Props {
  guests: number;
  onChange: (n: number) => void;
  max?: number;
}

function Stepper({ value, onChange, min, max }: { value: number; onChange: (n: number) => void; min: number; max: number }) {
  const btn = "flex h-8 w-8 items-center justify-center rounded-full border border-[#b0b0b0] text-ink-soft transition hover:border-ink hover:text-ink disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-[#b0b0b0]";
  return (
    <div className="flex items-center gap-4">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label="Decrease">
        <Minus size={14} />
      </button>
      <span className="w-5 text-center text-base">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label="Increase">
        <Plus size={14} />
      </button>
    </div>
  );
}

/** Simplified guest picker: total guests (adults + children share one counter). */
export default function GuestPicker({ guests, onChange, max = 16 }: Props) {
  return (
    <div className="flex items-center justify-between gap-6 py-2">
      <div>
        <div className="font-semibold">Guests</div>
        <div className="text-sm text-ink-soft">Ages 2 and up{max < 16 ? ` · max ${max}` : ""}</div>
      </div>
      <Stepper value={guests} onChange={onChange} min={1} max={max} />
    </div>
  );
}

export { Stepper };
