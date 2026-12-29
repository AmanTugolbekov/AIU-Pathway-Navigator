"""SQLite, собранная из JSON в backend/data. Правьте JSON и перезапускайте сервер."""

import json
import sqlite3
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"

SCHEMA = """
CREATE TABLE bachelor_program (id TEXT PRIMARY KEY, name TEXT NOT NULL, total_credits INTEGER NOT NULL);
CREATE TABLE major (id TEXT PRIMARY KEY, name TEXT NOT NULL, level TEXT NOT NULL, field TEXT NOT NULL);
CREATE TABLE college_course (code TEXT PRIMARY KEY, name TEXT NOT NULL, credits INTEGER NOT NULL);
CREATE TABLE course_equivalency (
    college_course_code TEXT NOT NULL REFERENCES college_course(code),
    bachelor_program TEXT NOT NULL REFERENCES bachelor_program(id),
    equivalent_course TEXT NOT NULL,
    credits INTEGER NOT NULL,
    PRIMARY KEY (college_course_code, bachelor_program)
);
CREATE TABLE partner_agreement (
    id TEXT PRIMARY KEY, title TEXT NOT NULL, university TEXT NOT NULL,
    country TEXT NOT NULL, city TEXT, format TEXT NOT NULL, summary TEXT NOT NULL,
    fields TEXT NOT NULL, levels TEXT NOT NULL, min_year INTEGER, max_year INTEGER,
    min_gpa REAL, min_english REAL, min_credits INTEGER,
    deadline TEXT, deadline_note TEXT, documents TEXT NOT NULL,
    assumed TEXT NOT NULL, terms_published INTEGER NOT NULL,
    certificate_optional INTEGER NOT NULL DEFAULT 0,
    note TEXT, source_url TEXT NOT NULL
);
"""

JSON_COLUMNS = ("fields", "levels", "documents", "assumed")
BOOL_COLUMNS = ("terms_published", "certificate_optional")


def _load(name: str):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def connect() -> sqlite3.Connection:
    db = sqlite3.connect(":memory:", check_same_thread=False)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    db.executescript(SCHEMA)

    cur = _load("curriculum.json")
    db.executemany("INSERT INTO bachelor_program VALUES (:id, :name, :total_credits)", cur["programs"])
    db.executemany("INSERT INTO major VALUES (:id, :name, :level, :field)", cur["majors"])
    db.executemany("INSERT INTO college_course VALUES (:code, :name, :credits)", cur["courses"])
    for course in cur["courses"]:
        for program, (name, credits) in course["equivalents"].items():
            db.execute("INSERT INTO course_equivalency VALUES (?, ?, ?, ?)", (course["code"], program, name, credits))

    for item in _load("agreements.json"):
        row = {"certificate_optional": False, **item}
        for col in JSON_COLUMNS:
            row[col] = json.dumps(row[col], ensure_ascii=False)
        cols = ", ".join(row)
        marks = ", ".join(f":{c}" for c in row)
        db.execute(f"INSERT INTO partner_agreement ({cols}) VALUES ({marks})", row)
    db.commit()
    return db


def rows(db: sqlite3.Connection, sql: str, args=()) -> list[dict]:
    return [dict(r) for r in db.execute(sql, args).fetchall()]


def agreements(db: sqlite3.Connection) -> list[dict]:
    result = rows(db, "SELECT * FROM partner_agreement")
    for row in result:
        for col in JSON_COLUMNS:
            row[col] = json.loads(row[col])
        for col in BOOL_COLUMNS:
            row[col] = bool(row[col])
    return result
