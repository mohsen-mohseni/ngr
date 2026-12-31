from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.core.enums import Role
from tests.conftest import auth, ok


def _seed_directory(client: TestClient, admin_headers: dict[str, str]) -> dict[str, int]:
    country = ok(
        client.post(
            "/api/v1/admin/countries",
            json={"code": "de", "name_en": "Germany", "name_fa": "آلمان"},
            headers=admin_headers,
        ),
        201,
    )
    field = ok(
        client.post(
            "/api/v1/admin/research-fields",
            json={"name_en": "Computer Science", "name_fa": "علوم کامپیوتر"},
            headers=admin_headers,
        ),
        201,
    )
    child = ok(
        client.post(
            "/api/v1/admin/research-fields",
            json={"name_en": "Machine Learning", "name_fa": "یادگیری ماشین", "parent_id": field["id"]},
            headers=admin_headers,
        ),
        201,
    )
    university = ok(
        client.post(
            "/api/v1/admin/universities",
            json={"name": "Technical University of Munich", "country_id": country["id"], "city": "Munich"},
            headers=admin_headers,
        ),
        201,
    )
    professor = ok(
        client.post(
            "/api/v1/admin/professors",
            json={
                "full_name": "Jane Doe",
                "university_id": university["id"],
                "email": "jane.doe@tum.example",
                "research_field_ids": [child["id"]],
                "accepting_students": "yes",
            },
            headers=admin_headers,
        ),
        201,
    )
    return {
        "country": country["id"],
        "university": university["id"],
        "professor": professor["id"],
        "field": field["id"],
    }


def test_directory_public_listing_and_email_gating(client: TestClient, make_user) -> None:
    admin = make_user(Role.ADMIN)
    ids = _seed_directory(client, auth(admin))

    universities = ok(client.get("/api/v1/universities?country=DE"))
    assert universities["total"] == 1
    assert universities["items"][0]["professor_count"] == 1
    assert universities["items"][0]["slug"] == "technical-university-of-munich"

    # Filtering by the parent field includes professors tagged with a child field.
    professors = ok(client.get("/api/v1/professors?field=computer-science"))
    assert professors["total"] == 1
    slug = professors["items"][0]["slug"]

    anonymous = ok(client.get(f"/api/v1/professors/{slug}"))
    assert anonymous["email"] is None

    student = make_user()
    logged_in = ok(client.get(f"/api/v1/professors/{slug}", headers=auth(student)))
    assert logged_in["email"] == "jane.doe@tum.example"

    assert ok(client.get("/api/v1/countries"))[0]["code"] == "DE"
    assert ok(client.get("/api/v1/research-fields"))[0]["children"][0]["slug"] == "machine-learning"
    assert ids["professor"] > 0


def test_positions_open_only_and_unpublished_hidden(client: TestClient, make_user) -> None:
    admin = make_user(Role.ADMIN)
    headers = auth(admin)
    ids = _seed_directory(client, headers)
    base = {"university_id": ids["university"], "funding_status": "fully_funded", "funding_type": "salaried"}
    ok(
        client.post(
            "/api/v1/admin/positions",
            json={**base, "title": "PhD in ML", "deadline": str(date.today() + timedelta(days=30))},
            headers=headers,
        ),
        201,
    )
    ok(
        client.post(
            "/api/v1/admin/positions",
            json={**base, "title": "Closed PhD", "deadline": str(date.today() - timedelta(days=1))},
            headers=headers,
        ),
        201,
    )
    ok(
        client.post(
            "/api/v1/admin/positions", json={**base, "title": "Hidden PhD", "is_published": False}, headers=headers
        ),
        201,
    )

    open_positions = ok(client.get("/api/v1/positions"))
    assert [p["title"] for p in open_positions["items"]] == ["PhD in ML"]
    assert open_positions["items"][0]["is_open"] is True

    everything = ok(client.get("/api/v1/positions?open_only=false"))
    assert {p["title"] for p in everything["items"]} == {"PhD in ML", "Closed PhD"}

    assert client.get("/api/v1/positions/hidden-phd").status_code == 404


def test_csv_import_dry_run_then_apply(client: TestClient, make_user) -> None:
    admin = make_user(Role.ADMIN)
    headers = auth(admin)
    _seed_directory(client, headers)
    csv_body = (
        b"full_name,title,university_slug,department,research_fields,email\n"
        b"Alan Turing,professor,technical-university-of-munich,Informatics,machine-learning,alan@tum.example\n"
        b"Bad Row,professor,unknown-university,,,\n"
    )

    files = {"file": ("professors.csv", csv_body, "text/csv")}
    dry = ok(client.post("/api/v1/admin/import/professors?dry_run=true", files=files, headers=headers))
    assert dry["created"] == 1 and len(dry["errors"]) == 1 and dry["errors"][0]["row"] == 3
    assert ok(client.get("/api/v1/professors?q=Turing"))["total"] == 0

    applied = ok(client.post("/api/v1/admin/import/professors?dry_run=false", files=files, headers=headers))
    assert applied["created"] == 1
    assert ok(client.get("/api/v1/professors?q=Turing"))["total"] == 1


def test_saved_items_are_idempotent(client: TestClient, make_user) -> None:
    admin = make_user(Role.ADMIN)
    ids = _seed_directory(client, auth(admin))
    student = make_user()
    headers = auth(student)
    first = ok(client.post("/api/v1/me/saved", json={"professor_id": ids["professor"]}, headers=headers), 201)
    second = ok(client.post("/api/v1/me/saved", json={"professor_id": ids["professor"]}, headers=headers), 201)
    assert first["id"] == second["id"]
    assert client.post("/api/v1/me/saved", json={}, headers=headers).status_code == 422
    assert len(ok(client.get("/api/v1/me/saved?type=professor", headers=headers))) == 1
