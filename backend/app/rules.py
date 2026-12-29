"""Правила зачёта кредитов и подбора программ. Только чистые функции, без БД и HTTP."""

from datetime import date

PASS_GRADE = 50       # ниже этой оценки предмет не засчитывается
GPA_NEAR = 10         # отставание до 10 баллов из 100 считаем преодолимым
ENGLISH_NEAR = 1.0    # отставание до 1.0 балла IELTS считаем преодолимым
# Верхняя граница уровня: пока сертификата нет, считаем, что студент может её набрать.
CEFR_TO_IELTS = {"A1": 2.5, "A2": 3.5, "B1": 5.0, "B2": 6.5, "C1": 8.0, "C2": 9.0}

LEVEL_NAMES = {
    "college": "студентов колледжа",
    "bachelor": "студентов бакалавриата",
    "graduate": "выпускников с дипломом бакалавра",
}


def num(value: float) -> str:
    return f"{value:g}".replace(".", ",")


# --- Модуль A: зачёт кредитов ---

def evaluate_credits(courses: list[dict], program: dict, equivalency: dict) -> dict:
    """equivalency: {(код предмета, id программы): {"equivalent_course", "credits"}}"""
    items, recognized, seen = [], 0, set()
    for course in courses:
        match = equivalency.get((course["code"], program["id"]))
        item = {"code": course["code"], "name": course["name"], "credits": course["credits"],
                "grade": course["grade"], "equivalent": None, "recognized": 0, "reason": None}
        if course["code"] in seen:
            item["reason"] = "Предмет уже учтён"
        elif match is None:
            item["reason"] = "Нет аналога на этой программе"
        elif course["grade"] < PASS_GRADE:
            item["equivalent"] = match["equivalent_course"]
            item["reason"] = f"Оценка ниже {PASS_GRADE}"
        else:
            item["equivalent"] = match["equivalent_course"]
            item["recognized"] = min(match["credits"], course["credits"])
            recognized += item["recognized"]
            seen.add(course["code"])
        items.append(item)
    return {
        "program": program["id"], "name": program["name"], "total": program["total_credits"],
        "recognized": recognized, "remaining": program["total_credits"] - recognized,
        "lost": sum(c["credits"] for c in courses) - recognized, "items": items,
    }


# --- Модуль B: подбор программ ---

def _check(key: str, state: str, text: str, assumed: bool = False) -> dict:
    # Ориентир не официальный порог, поэтому закрыть программу он не может.
    if assumed and state == "no":
        state = "near"
    return {"key": key, "state": state, "text": text, "assumed": assumed}


def _check_level(a: dict, p: dict) -> dict:
    level, year = p["level"], p["year"]
    if level not in a["levels"]:
        if a["levels"] == ["graduate"] and level == "bachelor" and year == 4:
            return _check("level", "near", "Нужен диплом бакалавра, вы на последнем курсе")
        return _check("level", "no", "Только для " + " и ".join(LEVEL_NAMES[x] for x in a["levels"]))
    if level == "bachelor":
        if a["min_year"] and year < a["min_year"]:
            return _check("level", "near", f"Подать можно с {a['min_year']} курса")
        if a["max_year"] and year > a["max_year"]:
            return _check("level", "no", f"Подать можно не позже {a['max_year']} курса")
    return _check("level", "ok", "Уровень обучения подходит")


def _check_gpa(a: dict, p: dict) -> dict:
    need, have = a["min_gpa"], p["gpa"]
    if need is None:
        return _check("gpa", "unknown", "Порог GPA не опубликован")
    assumed = "min_gpa" in a["assumed"]
    if have >= need:
        return _check("gpa", "ok", f"GPA {num(have)} при пороге {num(need)}", assumed)
    gap = round(need - have, 2)
    return _check("gpa", "near" if gap <= GPA_NEAR else "no",
                  f"Не хватает {num(gap)} к GPA: у вас {num(have)}, нужно {num(need)}", assumed)


def _check_english(a: dict, p: dict) -> dict:
    need = a["min_english"]
    if need is None:
        return _check("english", "unknown", "Требования к языку не опубликованы")
    assumed = "min_english" in a["assumed"]
    ielts = p["ielts"]
    have = ielts if ielts is not None else CEFR_TO_IELTS[p["english_level"]]
    if have < need:
        gap = need - have
        text = (f"IELTS {num(have)}, нужно {num(need)}" if ielts is not None
                else f"Уровень {p['english_level']} ниже нужного: IELTS {num(need)}")
        return _check("english", "near" if gap <= ENGLISH_NEAR else "no", text, assumed)
    if ielts is None and not a["certificate_optional"]:
        return _check("english", "near", f"Нет сертификата IELTS, нужно {num(need)}", assumed)
    return _check("english", "ok", "Английский подходит", assumed)


def match_agreement(a: dict, profile: dict, field: str, credits: int, today: date) -> dict:
    checks = [_check_level(a, profile)]
    if a["fields"]:
        ok = field in a["fields"]
        checks.append(_check("field", "ok" if ok else "no",
                             "Специальность подходит" if ok else "Ваша специальность не входит в программу"))
    checks += [_check_gpa(a, profile), _check_english(a, profile)]
    if a["min_credits"]:
        assumed = "min_credits" in a["assumed"]
        gap = a["min_credits"] - credits
        checks.append(
            _check("credits", "ok", f"Закрыто {credits} кредитов из {a['min_credits']}", assumed) if gap <= 0
            else _check("credits", "near", f"Не хватает кредитов: {gap} (закрыто {credits} из {a['min_credits']})", assumed))

    states = {c["state"] for c in checks}
    if "no" in states:
        status = "no"
    elif not a["terms_published"]:
        status = "ask"
    elif "near" in states:
        status = "near"
    else:
        status = "fit"

    days = (date.fromisoformat(a["deadline"]) - today).days if a["deadline"] else None
    return {**a, "status": status, "checks": checks, "days_left": days,
            "closed": days is not None and days < 0}


STATUS_ORDER = {"fit": 0, "near": 1, "ask": 2, "no": 3}


def sort_key(m: dict, interests: list[str]):
    return (m["closed"], STATUS_ORDER[m["status"]], m["country"] not in interests,
            m["days_left"] if m["days_left"] is not None else 10**6, m["title"])
