"""End-to-end business flows: purchase → manual payment → delivery → confirmation, and package quotes."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.enums import Role
from app.modules.settings import service as site_settings
from tests.conftest import auth, ok

PDF = b"%PDF-1.4\n% test document\n"


def _complete_profile(client: TestClient, headers: dict[str, str]) -> None:
    cv = ok(
        client.post(
            "/api/v1/documents",
            files={"file": ("cv.pdf", PDF, "application/pdf")},
            data={"title": "My CV", "kind": "cv"},
            headers=headers,
        ),
        201,
    )
    ok(
        client.post(
            "/api/v1/me/educations",
            json={"degree_level": "master", "institution": "University of Tehran", "field_of_study": "CS"},
            headers=headers,
        ),
        201,
    )
    profile = ok(
        client.put(
            "/api/v1/me/profile",
            json={
                "country_of_residence": "ir",
                "target_degree": "phd",
                "target_countries": ["de", "nl"],
                "research_interests": "Machine learning for healthcare",
                "cv_document_id": cv["id"],
            },
            headers=headers,
        )
    )
    assert profile["is_complete"] is True
    assert profile["target_countries"] == ["DE", "NL"]


def _service(client: TestClient, headers: dict[str, str], **overrides: object) -> dict:
    body = {
        "category": "documents",
        "name_fa": "نگارش SOP",
        "name_en": "SOP writing",
        "price_irr": 50_000_000,
        "price_eur": 30000,
        "revisions_included": 1,
        "validity_days": 90,
    }
    body.update(overrides)
    return ok(client.post("/api/v1/admin/services", json=body, headers=headers), 201)


def test_direct_purchase_manual_payment_delivery_and_review(client: TestClient, make_user, db: Session) -> None:
    admin = make_user(Role.ADMIN, Role.MENTOR)
    admin_h = auth(admin)
    site_settings.update(db, {"default_mentor_id": admin.id})
    db.commit()
    service = _service(client, admin_h)

    student = make_user()
    student_h = auth(student)

    # Incomplete profile blocks purchase.
    blocked = client.post(
        "/api/v1/orders", json={"items": [{"service_id": service["id"]}], "currency": "IRR"}, headers=student_h
    )
    assert blocked.json()["error"]["code"] == "profile_incomplete"

    _complete_profile(client, student_h)
    ok(
        client.post(
            "/api/v1/admin/coupons",
            json={"code": "welcome10", "discount_type": "percent", "value": 10},
            headers=admin_h,
        ),
        201,
    )
    order = ok(
        client.post(
            "/api/v1/orders",
            json={"items": [{"service_id": service["id"]}], "currency": "IRR", "coupon_code": "WELCOME10"},
            headers=student_h,
        ),
        201,
    )
    assert order["status"] == "pending_payment"
    assert order["total"] == {"amount": 45_000_000, "currency": "IRR"}
    assert order["number"].startswith("AWM-")

    payment = ok(
        client.post(
            f"/api/v1/orders/{order['id']}/pay/manual",
            files={"receipt": ("receipt.pdf", PDF, "application/pdf")},
            data={"reference": "TRX-123", "paid_at": "2026-12-18T10:00:00Z"},
            headers=student_h,
        ),
        201,
    )
    assert payment["status"] == "pending_verification"

    approved = ok(client.post(f"/api/v1/admin/payments/{payment['id']}/approve", json={}, headers=admin_h))
    assert approved["status"] == "succeeded"

    paid = ok(client.get(f"/api/v1/orders/{order['id']}", headers=student_h))
    assert paid["status"] == "paid"
    assert paid["mentor"]["id"] == admin.id  # default mentor auto-assigned
    item_id = paid["items"][0]["id"]

    # Mentor delivers: the first delivery is free, then one included revision, then the limit is reached.
    ok(client.post(f"/api/v1/mentor/order-items/{item_id}/deliver", json={"note": "Draft 1"}, headers=admin_h))
    ok(client.post(f"/api/v1/mentor/order-items/{item_id}/deliver", json={"note": "Draft 2"}, headers=admin_h))
    limit = client.post(f"/api/v1/mentor/order-items/{item_id}/deliver", json={}, headers=admin_h)
    assert limit.json()["error"]["code"] == "revision_limit_reached"

    messages = ok(client.get(f"/api/v1/orders/{order['id']}/messages", headers=student_h))
    assert len(messages) == 2 and messages[0]["sender"]["role_hint"] == "mentor"

    confirmed = ok(client.post(f"/api/v1/order-items/{item_id}/confirm", headers=student_h))
    assert confirmed["items"][0]["status"] == "completed"

    review = ok(
        client.post(
            f"/api/v1/order-items/{item_id}/review",
            json={"rating": 5, "comment": "Excellent help!", "display_name": "Sara", "allow_publish": True},
            headers=student_h,
        ),
        201,
    )
    ok(client.patch(f"/api/v1/admin/reviews/{review['id']}", json={"is_published": True}, headers=admin_h))
    assert ok(client.get("/api/v1/testimonials"))[0]["display_name"] == "Sara"

    notifications = ok(client.get("/api/v1/notifications", headers=student_h))
    assert notifications["total"] >= 3


def test_unverified_student_cannot_order(client: TestClient, make_user) -> None:
    admin = make_user(Role.ADMIN)
    service = _service(client, auth(admin))
    student = make_user(verified=False)
    response = client.post(
        "/api/v1/orders", json={"items": [{"service_id": service["id"]}], "currency": "IRR"}, headers=auth(student)
    )
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "email_not_verified"


def test_package_request_quote_expands_items(client: TestClient, make_user) -> None:
    admin = make_user(Role.ADMIN, Role.MENTOR)
    admin_h = auth(admin)
    sop = _service(client, admin_h)
    emails = _service(client, admin_h, name_en="Professor emails", name_fa="ایمیل به استاد", category="academic_email")
    package = _service(
        client,
        admin_h,
        kind="package",
        category="phd_admissions",
        name_en="Full PhD package",
        name_fa="پکیج کامل دکتری",
        package_items=[{"service_id": sop["id"], "quantity": 1}, {"service_id": emails["id"], "quantity": 5}],
    )
    assert package["requires_request"] is True

    student = make_user()
    student_h = auth(student)
    _complete_profile(client, student_h)

    direct = client.post(
        "/api/v1/orders", json={"items": [{"service_id": package["id"]}], "currency": "IRR"}, headers=student_h
    )
    assert direct.status_code == 422

    request = ok(
        client.post(
            "/api/v1/service-requests",
            json={"service_id": package["id"], "message": "I want to apply to 5 German universities."},
            headers=student_h,
        ),
        201,
    )
    quoted = ok(
        client.post(
            f"/api/v1/admin/service-requests/{request['id']}/quote",
            json={"amount": 300_000_000, "currency": "IRR"},
            headers=admin_h,
        )
    )
    assert quoted["status"] == "quoted" and quoted["order_id"]

    order = ok(client.get(f"/api/v1/orders/{quoted['order_id']}", headers=student_h))
    assert order["total"]["amount"] == 300_000_000
    assert {(i["title_en"], i["quantity"]) for i in order["items"]} == {("SOP writing", 1), ("Professor emails", 5)}


def test_mentor_cannot_access_unassigned_order(client: TestClient, make_user) -> None:
    admin = make_user(Role.ADMIN)
    service = _service(client, auth(admin))
    student = make_user()
    _complete_profile(client, auth(student))
    order = ok(
        client.post(
            "/api/v1/orders", json={"items": [{"service_id": service["id"]}], "currency": "IRR"}, headers=auth(student)
        ),
        201,
    )
    other_mentor = make_user(Role.MENTOR)
    assert client.get(f"/api/v1/orders/{order['id']}", headers=auth(other_mentor)).status_code == 404
    assert client.get(f"/api/v1/orders/{order['id']}/messages", headers=auth(other_mentor)).status_code == 404
    another_student = make_user()
    assert client.get(f"/api/v1/orders/{order['id']}", headers=auth(another_student)).status_code == 404


def test_disguised_upload_is_rejected(client: TestClient, make_user) -> None:
    student = make_user()
    response = client.post(
        "/api/v1/documents",
        files={"file": ("cv.pdf", b"MZ\x90\x00 not a pdf", "application/pdf")},
        data={"kind": "cv"},
        headers=auth(student),
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "file_type_not_allowed"
