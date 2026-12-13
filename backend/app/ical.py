"""Minimal iCalendar (RFC 5545) export / import for host calendars.

Export lists reserved + blocked nights as all-day events. Import reads pasted .ics text (we never
fetch URLs server-side, which avoids SSRF) and returns the date ranges to block.
"""
import re
from datetime import date, datetime, timedelta, timezone

MAX_EVENTS = 2000


def _fmt(d: date) -> str:
    return d.strftime("%Y%m%d")


def build_ics(title: str, uid_prefix: str, reserved: list[tuple[date, date, str]],
              blocked: list[tuple[date, date]]) -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Stayly//Host calendar//EN", "CALSCALE:GREGORIAN",
             f"X-WR-CALNAME:{_esc(title)}"]

    def event(uid: str, start: date, end: date, summary: str):
        lines.extend(["BEGIN:VEVENT", f"UID:{uid}@stayly", f"DTSTAMP:{stamp}",
                      f"DTSTART;VALUE=DATE:{_fmt(start)}", f"DTEND;VALUE=DATE:{_fmt(end)}",
                      f"SUMMARY:{_esc(summary)}", "END:VEVENT"])

    for i, (s, e, label) in enumerate(reserved):
        event(f"{uid_prefix}-res-{i}-{_fmt(s)}", s, e, label)
    for i, (s, e) in enumerate(blocked):
        event(f"{uid_prefix}-blk-{i}-{_fmt(s)}", s, e, "Blocked")
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"


def _esc(s: str) -> str:
    return s.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


_DATE = re.compile(r"(\d{4})(\d{2})(\d{2})")


def _parse_date(value: str) -> date | None:
    m = _DATE.match(value.strip())
    if not m:
        return None
    try:
        return date(int(m[1]), int(m[2]), int(m[3]))
    except ValueError:
        return None


def parse_ics_ranges(text: str) -> list[tuple[date, date]]:
    """Return [start, end) date ranges from every VEVENT (end is exclusive, as in iCal DATE events)."""
    unfolded = re.sub(r"\r?\n[ \t]", "", text)
    ranges: list[tuple[date, date]] = []
    start = end = None
    in_event = False
    for raw in unfolded.splitlines():
        line = raw.strip()
        up = line.upper()
        if up == "BEGIN:VEVENT":
            in_event, start, end = True, None, None
        elif up == "END:VEVENT":
            if in_event and start:
                e = end if end and end > start else start + timedelta(days=1)
                if (e - start).days <= 366:
                    ranges.append((start, e))
                if len(ranges) >= MAX_EVENTS:
                    break
            in_event = False
        elif in_event and ":" in line:
            name, _, value = line.partition(":")
            key = name.split(";")[0].upper()
            if key == "DTSTART":
                start = _parse_date(value)
            elif key == "DTEND":
                end = _parse_date(value)
    return ranges
