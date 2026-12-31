from fastapi.testclient import TestClient

from app.modules.notifications import service as notifications
from tests.conftest import PASSWORD, auth, ok


def _register(client: TestClient, email: str = "new@example.com", **extra: object) -> dict:
    body = {"email": email, "password": PASSWORD, "full_name": "New Student", "locale": "fa", "accept_terms": True}
    body.update(extra)
    return client.post("/api/v1/auth/register", json=body)


def test_register_requires_terms_and_strong_password(client: TestClient) -> None:
    assert _register(client, accept_terms=False).status_code == 422
    assert _register(client, password="short").status_code == 422
    assert _register(client, password="onlyletters").status_code == 422


def test_register_verify_login_and_me(client: TestClient, monkeypatch) -> None:
    captured: dict[str, str] = {}
    monkeypatch.setattr(
        notifications, "send_verification_email", lambda user, token, bg: captured.setdefault("token", token)
    )
    user = ok(_register(client), 201)
    assert user["roles"] == ["student"]
    assert user["email_verified"] is False
    assert _register(client).json()["error"]["code"] == "email_taken"

    verified = ok(client.post("/api/v1/auth/verify-email", json={"token": captured["token"]}))
    assert verified["email_verified"] is True
    # tokens are single-use
    assert client.post("/api/v1/auth/verify-email", json={"token": captured["token"]}).status_code == 400

    login = ok(client.post("/api/v1/auth/login", json={"email": "NEW@example.com", "password": PASSWORD}))
    assert login["user"]["email"] == "new@example.com"
    assert {"access_token", "refresh_token", "csrf_token"} <= set(client.cookies.keys())
    assert ok(client.get("/api/v1/auth/me"))["full_name"] == "New Student"


def test_wrong_password_is_rejected(client: TestClient, make_user) -> None:
    user = make_user()
    response = client.post("/api/v1/auth/login", json={"email": user.email, "password": "Wrong-pass1"})
    assert response.status_code == 401
    assert response.json()["error"]["code"] == "invalid_credentials"


def test_cookie_auth_requires_csrf_for_unsafe_methods(client: TestClient, make_user) -> None:
    user = make_user()
    ok(client.post("/api/v1/auth/login", json={"email": user.email, "password": PASSWORD}))
    response = client.patch("/api/v1/auth/me", json={"full_name": "Changed"})
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "csrf_failed"
    csrf = client.cookies["csrf_token"]
    updated = ok(client.patch("/api/v1/auth/me", json={"full_name": "Changed"}, headers={"X-CSRF-Token": csrf}))
    assert updated["full_name"] == "Changed"


def test_refresh_rotation_and_reuse_detection(client: TestClient, make_user) -> None:
    user = make_user()
    ok(client.post("/api/v1/auth/login", json={"email": user.email, "password": PASSWORD}))
    first = client.cookies["refresh_token"]

    ok(client.post("/api/v1/auth/refresh", json={"refresh_token": first}))
    second = client.cookies["refresh_token"]
    assert second != first

    # Replaying the rotated token revokes the whole family, including the newest token.
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": first}).status_code == 401
    assert client.post("/api/v1/auth/refresh", json={"refresh_token": second}).status_code == 401


def test_password_reset_flow(client: TestClient, make_user, monkeypatch) -> None:
    user = make_user()
    captured: dict[str, str] = {}
    monkeypatch.setattr(
        notifications, "send_password_reset_email", lambda u, token, bg: captured.setdefault("token", token)
    )
    assert client.post("/api/v1/auth/forgot-password", json={"email": user.email}).status_code == 204
    # Unknown emails look identical to the caller.
    assert client.post("/api/v1/auth/forgot-password", json={"email": "nobody@example.com"}).status_code == 204

    new_password = "N3w-password!"
    reset = client.post("/api/v1/auth/reset-password", json={"token": captured["token"], "password": new_password})
    assert reset.status_code == 204
    ok(client.post("/api/v1/auth/login", json={"email": user.email, "password": new_password}))


def test_role_guards(client: TestClient, make_user) -> None:
    student = make_user()
    assert client.get("/api/v1/admin/users", headers=auth(student)).status_code == 403
    assert client.get("/api/v1/mentor/dashboard", headers=auth(student)).status_code == 403
    assert client.get("/api/v1/auth/me").status_code == 401
