from datetime import date

import pytest
from fastapi.testclient import TestClient

from app import main
from app.rules import evaluate_credits, match_agreement

TODAY = date(2026, 12, 29)
BASE = {"level": "bachelor", "major": "bac_cs", "year": 2, "gpa": 80, "english_level": "B2", "ielts": 6.5,
        "interests": [], "target_program": "cs", "bachelor_credits": 120}


def match(agreement_id, field="it", credits=120, today=TODAY, **changes):
    a = next(x for x in main.AGREEMENTS if x["id"] == agreement_id)
    return match_agreement(a, {**BASE, **changes}, field, credits, today)


def state(result, key):
    return next(c["state"] for c in result["checks"] if c["key"] == key)


@pytest.mark.parametrize("gpa,expected", [(75, "fit"), (74.9, "near"), (65, "near"), (64.9, "no")])
def test_published_gpa_threshold(gpa, expected):
    assert match("erasmus", gpa=gpa)["status"] == expected


def test_assumed_threshold_never_closes_program():
    assert match("nau", gpa=40)["status"] == "near"


def test_missing_certificate_is_near_unless_optional():
    assert state(match("erasmus", ielts=None), "english") == "near"
    assert state(match("ugrad", ielts=None), "english") == "ok"


def test_field_level_and_year_limits():
    assert match("hof", field="economics")["status"] == "no"
    assert match("erasmus", level="college")["status"] == "no"
    assert match("erasmus", year=1)["status"] == "near"
    assert match("erasmus", year=4)["status"] == "no"
    assert state(match("fulbright", year=4), "level") == "near"


def test_credits_drive_2plus2():
    assert match("nau", credits=120)["status"] == "fit"
    assert match("nau", credits=119)["status"] == "near"


def test_unpublished_terms_are_not_called_a_fit():
    assert match("missouri")["status"] == "ask"


def test_deadline_day_is_still_open():
    assert match("ugrad", today=date(2027, 1, 11))["closed"] is False
    assert match("ugrad", today=date(2027, 1, 12))["closed"] is True


def test_credit_recognition():
    program = {"id": "cs", "name": "CS", "total_credits": 240}
    course = {"code": "COL-101", "name": "Математика", "credits": 6, "grade": 50}
    eq = main.EQUIVALENCY
    assert evaluate_credits([course], program, eq)["recognized"] == 6
    assert evaluate_credits([{**course, "grade": 49}], program, eq)["recognized"] == 0
    assert evaluate_credits([{**course, "credits": 4}], program, eq)["recognized"] == 4
    assert evaluate_credits([course, course], program, eq)["recognized"] == 6
    assert evaluate_credits([{**course, "code": "X"}], program, eq)["recognized"] == 0


def test_api():
    client = TestClient(main.app)
    courses = [{"code": "COL-201", "name": "Основы программирования", "credits": 6, "grade": 90}]
    body = client.post("/api/pathway", json={"profile": {**BASE, "level": "college"}, "courses": courses}).json()
    assert body["earned"] == 6
    assert len(body["matches"]) == len(main.AGREEMENTS)
    body = client.post("/api/pathway", json={"profile": BASE, "courses": courses}).json()
    assert body["earned"] == 120
    assert client.post("/api/pathway", json={"profile": {**BASE, "gpa": 101}}).status_code == 422


def test_calendar_file():
    client = TestClient(main.app)
    res = client.get("/api/agreements/ugrad/deadline.ics")
    assert "TRIGGER:-P14D" in res.text and "TRIGGER:-P3D" in res.text
    assert all(len(line.encode()) <= 75 for line in res.text.split("\r\n"))
    assert client.get("/api/agreements/nau/deadline.ics").status_code == 404
