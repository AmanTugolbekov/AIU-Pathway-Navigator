"""Файл календаря с напоминаниями за 14 дней и за 3 дня до дедлайна."""

from datetime import date, datetime, timedelta, timezone


def _escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def _fold(line: str) -> str:
    """RFC 5545: строка не длиннее 75 октетов, продолжение начинается с пробела."""
    parts, chunk = [], ""
    for ch in line:
        if len((chunk + ch).encode()) > 74:
            parts.append(chunk)
            chunk = ""
        chunk += ch
    return "\r\n ".join([*parts, chunk])


def deadline_ics(a: dict) -> str:
    day = date.fromisoformat(a["deadline"])
    title = _escape(f"Дедлайн: {a['title']}")
    body = _escape("\n".join(filter(None, [a["deadline_note"], "Документы: " + "; ".join(a["documents"]), a["source_url"]])))
    lines = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//AIU Pathway Navigator//RU", "BEGIN:VEVENT",
        f"UID:{a['id']}-{day:%Y%m%d}@aiu-pathway-navigator",
        f"DTSTAMP:{datetime.now(timezone.utc):%Y%m%dT%H%M%SZ}",
        f"DTSTART;VALUE=DATE:{day:%Y%m%d}", f"DTEND;VALUE=DATE:{day + timedelta(days=1):%Y%m%d}",
        f"SUMMARY:{title}", f"DESCRIPTION:{body}",
    ]
    for days in (14, 3):
        lines += ["BEGIN:VALARM", "ACTION:DISPLAY", f"DESCRIPTION:{title}", f"TRIGGER:-P{days}D", "END:VALARM"]
    lines += ["END:VEVENT", "END:VCALENDAR", ""]
    return "\r\n".join(_fold(line) for line in lines)
