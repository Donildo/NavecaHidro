import csv
import io
from decimal import Decimal

from sqlalchemy import select

from app.models import Product
from app.modules.imports.pipeline import analyze_file, commit_batch


def test_admin_rows_have_codes_stock_and_prices(client, demo_catalog, admin_headers):
    body = client.get(
        "/admin/products", params={"q": "HID-REG-50-PVC"}, headers=admin_headers
    ).json()
    row = next(r for r in body["items"] if r["sku"] == "HID-REG-50-PVC")
    assert row["ean"] == "7891234560018"
    assert row["manufacturer_code"] == "TIG-270050"
    assert row["equivalents"] == 1
    assert row["price_publico"] == "48.90" and row["price_cnpj"] == "41.50"
    assert row["stock"]["qty"] == "142.00"
    assert "Soldável" in row["attributes_summary"]
    assert row["has_photo"] is False and "Foto principal" in row["missing"]


def test_admin_lists_discontinued_with_substitute(client, demo_catalog, admin_headers):
    body = client.get(
        "/admin/products", params={"status": "fora_linha"}, headers=admin_headers
    ).json()
    assert [r["sku"] for r in body["items"]] == ["ELE-QDC-12-ANT"]
    assert body["items"][0]["substitute_sku"] == "ELE-QDC-12-PRO"


def test_admin_department_filter(client, demo_catalog, admin_headers):
    body = client.get(
        "/admin/products",
        params={"department": "eletrica", "page_size": 100},
        headers=admin_headers,
    ).json()
    assert body["total"] == 6  # 5 ativas + 1 fora de linha
    assert {r["department_slug"] for r in body["items"]} == {"eletrica"}


def test_summary(client, demo_catalog, admin_headers):
    client.get("/catalog/products", params={"q": "contator 65a"})  # busca sem resultado
    s = client.get("/admin/summary", headers=admin_headers).json()
    assert s["total"] == 12
    assert s["active"] == 11
    assert {d["slug"]: d["count"] for d in s["active_by_department"]} == {
        "eletrica": 5,
        "hidraulica": 6,
    }
    assert s["discontinued"] == 1 and s["discontinued_with_substitute"] == 1
    assert s["pending"] == 12  # nenhuma peça da amostra tem foto
    assert s["no_result_searches"] == 1
    assert s["top_no_result_term"] == "contator 65a"
    assert s["last_batch"]["status"] == "concluido"


def test_summary_requires_admin(client, cnpj_headers):
    assert client.get("/admin/summary", headers=cnpj_headers).status_code == 403
    assert client.get("/admin/products/export.csv", headers=cnpj_headers).status_code == 403


def test_export_has_import_columns(client, demo_catalog, admin_headers):
    r = client.get("/admin/products/export.csv", headers=admin_headers)
    assert r.status_code == 200
    assert "attachment" in r.headers["content-disposition"]
    text = r.content.decode("utf-8-sig")
    rows = list(csv.DictReader(io.StringIO(text), delimiter=";"))
    assert len(rows) == 12
    reg = next(x for x in rows if x["SKU"] == "HID-REG-50-PVC")
    assert reg["Preço público"] == "48,90" and reg["Preço CNPJ"] == "41,50"
    assert reg["Situação"] == "Ativo" and reg["Diâmetro nominal"]
    cable = next(x for x in rows if x["SKU"] == "ELE-CAB-25-AZ")
    assert cable["Vende fracionado"] == "Sim" and cable["Fração mínima"] == "5"


def test_export_then_import_changes_nothing(client, db, demo_catalog, admin_headers, tmp_path):
    """Baixar a planilha e importar de volta sem mexer: tudo vira 'atualizar', sem erro."""

    def snapshot():
        db.expire_all()
        out = {}
        for p in db.scalars(select(Product)).unique():
            out[p.sku] = (
                p.name,
                p.status,
                p.attributes,
                p.sale_unit,
                p.pack_qty,
                p.fractionable,
                p.min_fraction,
                p.technical_note,
                sorted((pr.tier, pr.value) for pr in p.prices),
                sorted((c.type, c.value) for c in p.codes),
                (p.stock.qty, p.stock.lead_days) if p.stock else None,
            )
        return out

    before = snapshot()
    path = tmp_path / "catalogo.csv"
    path.write_bytes(client.get("/admin/products/export.csv", headers=admin_headers).content)
    batch = analyze_file(db, path)
    assert batch.errors == 0, [r.messages for r in batch.rows if r.action == "erro"]
    assert batch.to_insert == 0 and batch.to_update == 12
    commit_batch(db, batch.id)
    assert snapshot() == before


def test_export_edit_price_and_reimport(client, db, demo_catalog, admin_headers, tmp_path):
    text = client.get("/admin/products/export.csv", headers=admin_headers).content.decode(
        "utf-8-sig"
    )
    lines = text.splitlines()
    out = []
    for line in lines:
        if line.startswith("HID-VED-1850;"):
            line = line.replace(";12,50;", ";13,90;", 1)
        out.append(line)
    path = tmp_path / "precos.csv"
    path.write_text("\n".join(out), encoding="utf-8")
    batch = analyze_file(db, path)
    commit_batch(db, batch.id)
    db.expire_all()
    fita = db.scalar(select(Product).where(Product.sku == "HID-VED-1850"))
    assert fita.price_for("publico") == Decimal("13.90")


def test_batch_has_uploader_name(client, demo_catalog, admin_headers):
    from tests.conftest import SAMPLES

    with open(SAMPLES / "planilha_baguncada.xlsx", "rb") as f:
        batch = client.post(
            "/admin/imports",
            files={"file": ("planilha.xlsx", f)},
            headers=admin_headers,
        ).json()
    assert batch["user_name"] == "Rafael Mendes"
    listed = client.get("/admin/imports", headers=admin_headers).json()["items"][0]
    assert listed["user_name"] == "Rafael Mendes"


def test_report_counts_no_results(client, demo_catalog, admin_headers):
    client.get("/catalog/products", params={"q": "flange inox"})
    client.get("/catalog/products", params={"q": "flange inox"})
    client.get("/catalog/products", params={"q": "registro"})
    r = client.get("/admin/reports/searches", headers=admin_headers).json()
    assert r["total_searches"] == 3 and r["no_results_total"] == 2
    assert r["no_results"][0] == {"term": "flange inox", "count": 2, "last_results": 0}
