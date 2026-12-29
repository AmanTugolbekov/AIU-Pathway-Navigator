from datetime import date, datetime
from pathlib import Path
from typing import Literal
from zoneinfo import ZoneInfo

from fastapi import FastAPI, HTTPException, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import db as store
from .ics import deadline_ics
from .rules import evaluate_credits, match_agreement, sort_key

app = FastAPI(title="AIU Pathway Navigator")

# Справочники неизменны, пока сервер работает, поэтому читаем их один раз.
_db = store.connect()
AGREEMENTS = store.agreements(_db)
PROGRAMS = store.rows(_db, "SELECT * FROM bachelor_program")
MAJORS = {m["id"]: m for m in store.rows(_db, "SELECT * FROM major")}
COURSES = store.rows(_db, "SELECT * FROM college_course ORDER BY code")
EQUIVALENCY = {(r["college_course_code"], r["bachelor_program"]): r
               for r in store.rows(_db, "SELECT * FROM course_equivalency")}
_db.close()


class Course(BaseModel):
    code: str = Field(max_length=40)
    name: str = Field(min_length=1, max_length=120)
    credits: int = Field(ge=1, le=30)
    grade: float = Field(ge=0, le=100)


class Profile(BaseModel):
    level: Literal["college", "bachelor", "graduate"]
    major: str
    year: int = Field(ge=1, le=4)
    gpa: float = Field(ge=0, le=100)
    english_level: Literal["A1", "A2", "B1", "B2", "C1", "C2"]
    ielts: float | None = Field(default=None, ge=0, le=9)
    interests: list[str] = Field(default=[], max_length=50)
    target_program: str
    bachelor_credits: int = Field(default=0, ge=0, le=400)


class PathwayRequest(BaseModel):
    profile: Profile
    courses: list[Course] = Field(default=[], max_length=100)


def bishkek_today() -> date:
    return datetime.now(ZoneInfo("Asia/Bishkek")).date()


@app.get("/api/reference")
def reference():
    return {"programs": PROGRAMS, "majors": list(MAJORS.values()), "courses": COURSES,
            "countries": sorted({a["country"] for a in AGREEMENTS})}


@app.post("/api/pathway")
def pathway(req: PathwayRequest):
    """Кредиты по всем программам бакалавриата и подобранные соглашения одним ответом."""
    p = req.profile
    if p.major not in MAJORS:
        raise HTTPException(422, "Неизвестная специальность")
    courses = [c.model_dump() for c in req.courses]
    credits = [evaluate_credits(courses, prog, EQUIVALENCY) for prog in PROGRAMS]
    target = next((c for c in credits if c["program"] == p.target_program), None)
    if target is None:
        raise HTTPException(422, "Неизвестная программа бакалавриата")

    # Кредиты бакалавра уже включают зачтённое из колледжа, поэтому не складываем их.
    earned = target["recognized"] if p.level == "college" else p.bachelor_credits
    profile, field, today = p.model_dump(), MAJORS[p.major]["field"], bishkek_today()
    matches = [match_agreement(a, profile, field, earned, today) for a in AGREEMENTS]
    matches.sort(key=lambda m: sort_key(m, p.interests))
    return {"credits": credits, "earned": earned, "matches": matches}


@app.get("/api/agreements/{agreement_id}/deadline.ics")
def calendar(agreement_id: str):
    a = next((x for x in AGREEMENTS if x["id"] == agreement_id), None)
    if a is None or a["deadline"] is None:
        raise HTTPException(404, "У программы нет даты дедлайна")
    return Response(deadline_ics(a), media_type="text/calendar",
                    headers={"Content-Disposition": f'attachment; filename="{a["id"]}-deadline.ics"'})


DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True))
