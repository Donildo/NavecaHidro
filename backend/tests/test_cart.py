from app.core.config import get_settings


def _quote(client, items, headers=None):
    r = client.post("/cart/quote", json={"items": items}, headers=headers or {})
    assert r.status_code == 200, r.text
    return r.json()


def _line(body, sku):
    return next(line for line in body["lines"] if line["sku"] == sku)


def test_quote_totals_public(client, demo_catalog):
    body = _quote(
        client,
        [{"sku": "HID-REG-50-PVC", "qty": 2}, {"sku": "ELE-DISJ-2P20", "qty": 3}],
    )
    assert _line(body, "HID-REG-50-PVC")["subtotal"] == "97.80"
    assert _line(body, "ELE-DISJ-2P20")["subtotal"] == "104.70"
    assert body["total"] == "202.50"
    assert body["cnpj_total"] is None
    assert body["prices_visible"] is True
    # visitante não recebe o preço CNPJ em nenhum lugar da resposta
    assert "41.50" not in str(body) and "28.40" not in str(body)


def test_quote_cnpj_total(client, demo_catalog, cnpj_headers):
    body = _quote(client, [{"sku": "HID-REG-50-PVC", "qty": 2}], cnpj_headers)
    assert body["total"] == "97.80"
    assert body["cnpj_total"] == "83.00"
    assert _line(body, "HID-REG-50-PVC")["cnpj_subtotal"] == "83.00"


def test_quote_merges_repeated_sku(client, demo_catalog):
    body = _quote(client, [{"sku": "HID-VED-1850", "qty": 1}, {"sku": "HID-VED-1850", "qty": 2}])
    assert len(body["lines"]) == 1
    assert _line(body, "HID-VED-1850")["qty"] == "3"
    assert body["total"] == "37.50"


def test_quote_on_request_and_lead_time(client, demo_catalog):
    body = _quote(client, [{"sku": "HID-MNG-R2-12", "qty": 10}, {"sku": "HID-COL-175", "qty": 1}])
    hose = _line(body, "HID-MNG-R2-12")
    assert hose["subtotal"] is None
    assert "sob_consulta" in hose["warnings"] and "encomenda" in hose["warnings"]
    assert body["has_on_request"] is True
    assert body["total"] == "24.90"  # total parcial, só o que tem preço


def test_quote_stock_and_fraction_warnings(client, demo_catalog):
    body = _quote(
        client,
        [
            {"sku": "HID-TE-34-LAT", "qty": 20},  # estoque 12
            {"sku": "ELE-CAB-25-AZ", "qty": "2.5"},  # vendido por metro, mínimo 5 m
            {"sku": "HID-COL-175", "qty": "1.5"},  # não fraciona
        ],
    )
    assert _line(body, "HID-TE-34-LAT")["warnings"] == ["estoque_insuficiente"]
    cable = _line(body, "ELE-CAB-25-AZ")
    assert cable["warnings"] == ["abaixo_fracao_minima"]
    assert cable["fractionable"] is True and cable["min_fraction"] == "5.00"
    assert cable["subtotal"] == "5.98"  # 2,5 m x R$ 2,39 (arredonda para cima no meio centavo)
    assert _line(body, "HID-COL-175")["warnings"] == ["nao_fraciona"]


def test_quote_discontinued_and_unknown(client, demo_catalog):
    body = _quote(client, [{"sku": "ELE-QDC-12-ANT", "qty": 1}, {"sku": "NAO-EXISTE", "qty": 1}])
    old = _line(body, "ELE-QDC-12-ANT")
    assert old["status"] == "fora_linha"
    assert old["substitute"]["sku"] == "ELE-QDC-12-PRO"
    assert old["subtotal"] is None
    assert _line(body, "NAO-EXISTE")["status"] == "nao_encontrado"
    assert body["total"] == "0.00"


def test_quote_hidden_prices(client, demo_catalog, monkeypatch):
    monkeypatch.setattr(get_settings(), "public_prices_visible", False)
    body = _quote(client, [{"sku": "HID-REG-50-PVC", "qty": 1}])
    assert body["total"] is None and body["prices_visible"] is False
    assert _line(body, "HID-REG-50-PVC")["subtotal"] is None
    assert "48.90" not in str(body)


def test_quote_validation(client):
    assert client.post("/cart/quote", json={"items": [{"sku": "X", "qty": 0}]}).status_code == 422
    too_many = [{"sku": f"S{i}", "qty": 1} for i in range(101)]
    assert client.post("/cart/quote", json={"items": too_many}).status_code == 422


def test_card_has_sale_fraction(client, demo_catalog):
    items = client.get("/catalog/products", params={"q": "cabo flexivel"}).json()["items"]
    assert items[0]["fractionable"] is True and items[0]["min_fraction"] == "5.00"
