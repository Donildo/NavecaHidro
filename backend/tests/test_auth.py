import jwt

from app.core.config import get_settings


def _login(client, email, password):
    return client.post("/auth/login", data={"username": email, "password": password})


def test_me_returns_profile(client, cnpj_headers):
    me = client.get("/auth/me", headers=cnpj_headers).json()
    assert me["email"] == "revenda@naveca.local" and me["price_tier"] == "cnpj"


def test_invalid_token_is_visitor_on_public_pages(client, demo_catalog):
    bad = {"Authorization": "Bearer nao-e-um-token"}
    r = client.get("/catalog/products/registro-esfera-soldavel-50mm", headers=bad)
    assert r.status_code == 200
    assert r.json()["price"]["cnpj_value"] is None
    # mas rotas que exigem login continuam recusando
    me = client.get("/auth/me", headers=bad)
    assert me.status_code == 401 and "expirada" in me.json()["detail"]


def test_expired_token_is_visitor(client, demo_catalog):
    s = get_settings()
    token = jwt.encode(
        {"sub": "1", "role": "admin", "exp": 1}, s.jwt_secret, algorithm=s.jwt_algorithm
    )
    headers = {"Authorization": f"Bearer {token}"}
    assert client.get("/catalog/products", headers=headers).status_code == 200
    assert client.get("/admin/products", headers=headers).status_code == 401


def test_price_view_public_hides_cnpj(client, demo_catalog, cnpj_headers):
    slug = "registro-esfera-soldavel-50mm"
    full = client.get(f"/catalog/products/{slug}", headers=cnpj_headers).json()["price"]
    assert full["cnpj_value"] == "41.50"
    public = client.get(
        f"/catalog/products/{slug}", headers={**cnpj_headers, "X-Price-View": "publico"}
    ).json()["price"]
    assert public["value"] == "48.90" and public["cnpj_value"] is None
    quote = client.post(
        "/cart/quote",
        json={"items": [{"sku": "HID-REG-50-PVC", "qty": 1}]},
        headers={**cnpj_headers, "X-Price-View": "publico"},
    ).json()
    assert quote["cnpj_total"] is None


def test_price_view_cannot_upgrade(client, demo_catalog):
    headers = {"X-Price-View": "cnpj"}
    price = client.get("/catalog/products/registro-esfera-soldavel-50mm", headers=headers).json()
    assert price["price"]["cnpj_value"] is None


def test_login_blocked_after_failures(client):
    for _ in range(5):
        assert _login(client, "cliente@naveca.local", "errada").status_code == 401
    r = _login(client, "Cliente@Naveca.local", "cliente123")  # nem a senha certa passa
    assert r.status_code == 429
    assert int(r.headers["Retry-After"]) > 0
    # outro e-mail não é afetado
    assert _login(client, "revenda@naveca.local", "revenda123").status_code == 200


def test_success_resets_failures(client):
    for _ in range(4):
        _login(client, "cliente@naveca.local", "errada")
    assert _login(client, "cliente@naveca.local", "cliente123").status_code == 200
    for _ in range(4):
        _login(client, "cliente@naveca.local", "errada")
    assert _login(client, "cliente@naveca.local", "cliente123").status_code == 200
