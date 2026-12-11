from tests.conftest import SAMPLES


def test_health(client):
    assert client.get("/health").json()["status"] == "ok"


def test_list_and_department_filter(client, demo_catalog):
    r = client.get("/catalog/products", params={"department": "hidraulica"})
    assert r.status_code == 200
    body = r.json()
    assert body["total"] == 6
    assert all(p["category"]["department"]["slug"] == "hidraulica" for p in body["items"])


def test_discontinued_hidden_from_listing(client, demo_catalog):
    skus = [
        p["sku"] for p in client.get("/catalog/products", params={"page_size": 100}).json()["items"]
    ]
    assert "ELE-QDC-12-ANT" not in skus
    assert "ELE-QDC-12-PRO" in skus


def test_search_without_accents_and_by_code(client, demo_catalog):
    r = client.get("/catalog/products", params={"q": "cabo flexivel"})
    assert [p["sku"] for p in r.json()["items"]] == ["ELE-CAB-25-AZ"]

    r = client.get("/catalog/products", params={"q": "TIG-270050"})
    assert (
        r.json()["items"][0]["sku"] == "HID-REG-50-PVC"
    )  # dono do código vem antes do equivalente


def test_technical_attribute_filter(client, demo_catalog):
    r = client.get("/catalog/products", params={"attr.diametro": '3/4" (DN20)'})
    assert [p["sku"] for p in r.json()["items"]] == ["HID-TE-34-LAT"]


def test_filters_endpoint(client, demo_catalog):
    body = client.get("/catalog/filters", params={"department": "eletrica"}).json()
    labels = {g["label"] for g in body["attributes"]}
    assert {"Tensão nominal", "Grau de proteção IP"} <= labels


def test_price_visibility_by_profile(client, demo_catalog, cnpj_headers):
    slug = "registro-esfera-soldavel-50mm"
    public = client.get(f"/catalog/products/{slug}").json()["price"]
    assert public["value"] == "48.90" and public["cnpj_value"] is None

    cnpj = client.get(f"/catalog/products/{slug}", headers=cnpj_headers).json()["price"]
    assert cnpj["cnpj_value"] == "41.50"


def test_hidden_prices_for_visitors(client, demo_catalog, monkeypatch):
    from app.core.config import get_settings

    monkeypatch.setattr(get_settings(), "public_prices_visible", False)
    p = client.get("/catalog/products/registro-esfera-soldavel-50mm").json()
    assert p["price"] is None


def test_on_request_price(client, demo_catalog):
    p = client.get("/catalog/products", params={"q": "mangueira"}).json()["items"][0]
    assert p["price"]["on_request"] is True and p["price"]["value"] is None


def test_discontinued_redirects_to_substitute(client, demo_catalog):
    r = client.get("/catalog/products/quadro-12-disjuntores-serie-i", follow_redirects=False)
    assert r.status_code == 301
    assert r.headers["location"].endswith("/quadro-12-disjuntores-serie-pro")


def test_suggest_prefix_first(client, demo_catalog):
    names = [s["name"] for s in client.get("/catalog/suggest", params={"q": "disj"}).json()]
    assert names[0].startswith("Disjuntor")


def test_search_is_logged_for_reports(client, demo_catalog, admin_headers):
    client.get("/catalog/products", params={"q": "contator 65a"})
    report = client.get("/admin/reports/searches", headers=admin_headers).json()
    assert any(t["term"] == "contator 65a" for t in report["no_results"])


def test_admin_requires_admin_role(client, cnpj_headers):
    assert client.get("/admin/products").status_code == 401
    assert client.get("/admin/products", headers=cnpj_headers).status_code == 403


def test_bad_login(client):
    r = client.post("/auth/login", data={"username": "admin@naveca.local", "password": "x"})
    assert r.status_code == 401


def test_upload_preview_commit_and_errors_file(client, demo_catalog, admin_headers):
    with open(SAMPLES / "planilha_baguncada.xlsx", "rb") as f:
        r = client.post(
            "/admin/imports",
            headers=admin_headers,
            files={"file": ("lista.xlsx", f, "application/octet-stream")},
        )
    assert r.status_code == 201, r.text
    batch = r.json()
    assert (batch["to_insert"], batch["to_update"], batch["errors"]) == (2, 1, 4)

    errors = client.get(
        f"/admin/imports/{batch['id']}/rows", params={"action": "erro"}, headers=admin_headers
    ).json()
    assert errors["total"] == 4

    xlsx = client.get(f"/admin/imports/{batch['id']}/errors.xlsx", headers=admin_headers)
    assert xlsx.status_code == 200 and xlsx.content[:2] == b"PK"

    done = client.post(f"/admin/imports/{batch['id']}/commit", headers=admin_headers).json()
    assert done["status"] == "concluido"

    # mesmo arquivo de novo é bloqueado
    with open(SAMPLES / "planilha_baguncada.xlsx", "rb") as f:
        again = client.post(
            "/admin/imports",
            headers=admin_headers,
            files={"file": ("lista.xlsx", f, "application/octet-stream")},
        )
    assert again.status_code == 409


def test_upload_rejects_unsupported_format(client, admin_headers):
    r = client.post(
        "/admin/imports",
        headers=admin_headers,
        files={"file": ("foto.png", b"\x89PNG", "image/png")},
    )
    assert r.status_code == 415


def test_pending_registrations(client, demo_catalog, admin_headers):
    body = client.get(
        "/admin/products", params={"only_pending": True}, headers=admin_headers
    ).json()
    first = body["items"][0]
    assert first["completeness_score"] < 100 and first["missing"]


def test_listing_puts_name_prefix_first(client, demo_catalog):
    items = client.get("/catalog/products", params={"q": "disjuntor"}).json()["items"]
    assert items[0]["sku"] == "ELE-DISJ-2P20"


def test_same_attribute_multiple_values_is_or(client, demo_catalog):
    r = client.get(
        "/catalog/products",
        params=[("attr.diametro", '3/4" (DN20)'), ("attr.diametro", '1/2" (DN12)')],
    )
    assert {p["sku"] for p in r.json()["items"]} == {"HID-TE-34-LAT", "HID-MNG-R2-12"}


def test_different_attributes_are_and(client, demo_catalog):
    r = client.get("/catalog/products", params={"attr.tensao": "400V", "attr.grau_ip": "IP65"})
    assert [p["sku"] for p in r.json()["items"]] == ["ELE-QDC-18-IP65"]


def test_card_has_manufacturer_code_and_technical_note(client, demo_catalog):
    card = client.get("/catalog/products", params={"q": "HID-REG-50-PVC"}).json()["items"][0]
    assert card["manufacturer_code"] == "TIG-270050"
    assert card["technical_note"].startswith("Uso exclusivo para água fria")


def test_detail_specs_have_labels_in_registration_order(client, demo_catalog):
    specs = client.get("/catalog/products/registro-esfera-soldavel-50mm").json()["specs"]
    assert [s["key"] for s in specs] == [
        "diametro",
        "conexao",
        "pressao_max",
        "material",
        "temperatura_max",
    ]
    pressao = specs[2]
    assert pressao == {
        "key": "pressao_max",
        "label": "Pressão máxima",
        "unit": "bar",
        "value": "16 bar",
    }


def test_compare_returns_specs_for_mixed_departments(client, demo_catalog):
    ids = [
        client.get("/catalog/products", params={"q": sku}).json()["items"][0]["id"]
        for sku in ("HID-REG-50-PVC", "ELE-DISJ-2P20")
    ]
    body = client.get("/catalog/compare", params={"ids": f"{ids[0]},{ids[1]}"}).json()
    assert [p["sku"] for p in body] == ["HID-REG-50-PVC", "ELE-DISJ-2P20"]
    assert body[1]["specs"][0]["label"] == "Tensão nominal"
