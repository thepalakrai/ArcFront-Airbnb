"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  addDays, addMonths, differenceInCalendarDays, eachDayOfInterval, endOfMonth, format, isBefore, isSameDay,
  isWithinInterval, startOfDay, startOfMonth, startOfWeek, endOfWeek, parseISO,
} from "date-fns";
import { useMemo, useState } from "react";

export interface BookedRange { check_in: string; check_out: string }

interface Props {
  checkIn: Date | null;
  checkOut: Date | null;
  onChange: (checkIn: Date | null, checkOut: Date | null) => void;
  /** existing bookings: nights in [check_in, check_out) are unavailable */
  booked?: BookedRange[];
  months?: 1 | 2;
  /** host rules (all optional): shortest / longest stay in nights and days of notice before check-in */
  minNights?: number;
  maxNights?: number;
  advanceNoticeDays?: number;
}

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export default function DateRangePicker({
  checkIn, checkOut, onChange, booked = [], months = 2, minNights = 1, maxNights = 365, advanceNoticeDays = 0,
}: Props) {
  const today = startOfDay(new Date());
  // first day a stay may start (advance notice)
  const firstStart = addDays(today, Math.max(0, advanceNoticeDays));
  const [cursor, setCursor] = useState(startOfMonth(checkIn ?? today));
  const [hover, setHover] = useState<Date | null>(null);

  // set of "yyyy-MM-dd" nights that are already taken
  const blockedNights = useMemo(() => {
    const s = new Set<string>();
    for (const b of booked) {
      const a = parseISO(b.check_in);
      const z = parseISO(b.check_out);
      eachDayOfInterval({ start: a, end: addDays(z, -1) }).forEach((d) => s.add(format(d, "yyyy-MM-dd")));
    }
    return s;
  }, [booked]);

  const nightTaken = (d: Date) => blockedNights.has(format(d, "yyyy-MM-dd"));

  // A day is selectable as check-in if the night is free and the host's notice period has passed; as check-out
  // if the previous night is free (so same-day turnover is allowed) and the stay length is within min/max nights.
  const isDisabled = (d: Date) => {
    if (isBefore(d, today)) return true;
    if (checkIn && !checkOut) {
      if (!isBefore(checkIn, d)) return isBefore(d, firstStart) || nightTaken(d); // picking an earlier start instead
      const nights = differenceInCalendarDays(d, checkIn);
      if (nights < minNights || nights > maxNights) return true;
      // check-out: every night between check-in and d must be free
      return eachDayOfInterval({ start: checkIn, end: addDays(d, -1) }).some(nightTaken);
    }
    return isBefore(d, firstStart) || nightTaken(d);
  };

  const click = (d: Date) => {
    if (isDisabled(d)) return;
    if (!checkIn || (checkIn && checkOut)) return onChange(d, null);
    if (isBefore(d, checkIn) || isSameDay(d, checkIn)) return onChange(d, null);
    onChange(checkIn, d);
  };

  const end = checkOut ?? (checkIn && hover && isBefore(checkIn, hover) && !isDisabled(hover) ? hover : null);

  const renderMonth = (month: Date) => {
    const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) });
    return (
      <div className="w-full min-w-[260px] flex-1">
        <div className="mb-4 text-center text-lg font-semibold">{format(month, "MMMM yyyy")}</div>
        <div className="grid grid-cols-7 text-center text-xs font-medium text-ink-soft">
          {WEEKDAYS.map((w, i) => <div key={i} className="py-3">{w}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {days.map((d) => {
            const outside = d.getMonth() !== month.getMonth();
            if (outside) return <div key={d.toISOString()} />;
            const disabled = isDisabled(d);
            const isStart = !!checkIn && isSameDay(d, checkIn);
            const isEnd = !!checkOut && isSameDay(d, checkOut);
            const inRange = !!checkIn && !!end && isWithinInterval(d, { start: checkIn, end }) && !isStart && !(checkOut && isEnd);
            const taken = nightTaken(d) && !isBefore(d, today);
            return (
              <div key={d.toISOString()} className={`relative p-0 ${inRange || (isStart && end) || isEnd ? "bg-wash" : ""} ${isStart && end ? "rounded-l-full" : ""} ${isEnd ? "rounded-r-full" : ""}`}>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => click(d)}
                  onMouseEnter={() => setHover(d)}
                  aria-label={format(d, "EEEE, d MMMM yyyy")}
                  aria-pressed={isStart || isEnd}
                  className={`mx-auto flex h-11 w-11 items-center justify-center rounded-full text-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ink ${
                    isStart || isEnd
                      ? "bg-ink font-semibold text-white"
                      : disabled
                        ? `cursor-not-allowed text-[#c4c4c4] ${taken ? "line-through" : ""}`
                        : "hover:border hover:border-ink"
                  } ${isSameDay(d, today) && !isStart && !isEnd ? "font-bold" : ""}`}
                >
                  {d.getDate()}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="select-none" onMouseLeave={() => setHover(null)}>
      <div className="relative flex gap-12">
        <button
          type="button" aria-label="Previous month"
          onClick={() => setCursor(addMonths(cursor, -1))}
          disabled={!isBefore(today, cursor)}
          className="absolute left-0 top-0 rounded-full p-2 hover:bg-wash disabled:opacity-25"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button" aria-label="Next month"
          onClick={() => setCursor(addMonths(cursor, 1))}
          className="absolute right-0 top-0 rounded-full p-2 hover:bg-wash"
        >
          <ChevronRight size={16} />
        </button>
        {renderMonth(cursor)}
        {months === 2 && <div className="hidden flex-1 md:block">{renderMonth(addMonths(cursor, 1))}</div>}
      </div>
    </div>
  );
}
