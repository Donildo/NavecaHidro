import csv
from decimal import Decimal

from sqlalchemy import func, select

from app.models import BatchStatus, Product, ProductCode, RowAction
from app.modules.imports.pipeline import analyze_file, commit_batch
from tests.conftest import SAMPLES


def _write_csv(path, header, rows):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, delimiter=";")
        w.writerow(header)
        w.writerows(rows)
    return path


def test_sample_spreadsheet_imports_everything(db):
    batch = analyze_file(db, SAMPLES / "produtos_exemplo.csv")
    assert batch.status == BatchStatus.VALIDATED
    assert (batch.total, batch.to_insert, batch.errors) == (12, 12, 0)
    # colunas de atributo técnico reconhecidas pelo rótulo cadastrado
    assert batch.column_map_used["Diâmetro nominal"] == "attr:diametro"

    commit_batch(db, batch.id)
    cabo = db.scalar(select(Product).where(Product.sku == "ELE-CAB-25-AZ"))
    assert cabo.attributes["bitola"] == "2,5 mm²"
    assert cabo.fractionable is True and cabo.min_fraction == Decimal("5")
    assert cabo.sale_unit == "RL"
    assert "corfio" in cabo.search_text


def test_messy_xlsx_header_detection_and_errors(db):
    batch = analyze_file(db, SAMPLES / "planilha_baguncada.xlsx")
    assert batch.status == BatchStatus.VALIDATED
    assert "cabeçalho na linha 3" in batch.message
    assert batch.column_map_used["CÓD."] == "sku"
    assert batch.column_map_used["VL VENDA"] == "price_publico"
    actions = {r.row_number: r.action for r in batch.rows}
    assert actions[5] == RowAction.INSERT  # joelho: departamento deduzido
    assert actions[6] == RowAction.ERROR  # EAN inválido
    assert actions[8] == RowAction.ERROR  # SKU repetido
    assert actions[9] == RowAction.ERROR  # sem departamento
    assert actions[10] == RowAction.ERROR  # preço "abc"


def test_update_keeps_existing_codes(db, demo_catalog):
    """Regressão: reimportar uma peça com o mesmo EAN não pode violar a chave única."""
    batch = analyze_file(db, SAMPLES / "planilha_baguncada.xlsx")
    commit_batch(db, batch.id)

    reg = db.scalar(select(Product).where(Product.sku == "HID-REG-50-PVC"))
    db.refresh(reg)
    assert reg.price_for("publico") == Decimal("52.90")
    assert reg.stock.qty == Decimal("130")
    eans = [c.value for c in reg.codes if c.type == "ean"]
    assert eans == ["7891234560018"]


def test_partial_update_only_touches_given_columns(db, demo_catalog, tmp_path):
    f = _write_csv(tmp_path / "precos.csv", ["SKU", "Preço público"], [["ELE-DISJ-2P20", "39,90"]])
    batch = analyze_file(db, f)
    assert (batch.to_update, batch.errors) == (1, 0)
    commit_batch(db, batch.id)

    disj = db.scalar(select(Product).where(Product.sku == "ELE-DISJ-2P20"))
    db.refresh(disj)
    assert disj.price_for("publico") == Decimal("39.90")
    assert disj.price_for("cnpj") == Decimal("28.40")  # não mudou
    assert disj.brand == "WEG" and disj.attributes["tensao"] == "230/400V"


def test_missing_sku_column_fails_with_clear_message(db, tmp_path):
    f = _write_csv(tmp_path / "sem_sku.csv", ["Produto", "Valor"], [["Joelho 25mm", "2,00"]])
    batch = analyze_file(db, f)
    assert batch.status == BatchStatus.FAILED
    assert "SKU" in batch.message


def test_commit_is_all_or_nothing(db, demo_catalog, tmp_path, monkeypatch):
    f = _write_csv(
        tmp_path / "lote.csv",
        ["SKU", "Preço público"],
        [["HID-COL-175", "99,00"], ["HID-VED-1850", "88,00"]],
    )
    batch = analyze_file(db, f)

    from app.modules.imports import pipeline

    real = pipeline.apply_row
    calls = {"n": 0}

    def flaky(*args, **kwargs):
        calls["n"] += 1
        if calls["n"] == 2:
            raise RuntimeError("falha simulada")
        return real(*args, **kwargs)

    monkeypatch.setattr(pipeline, "apply_row", flaky)
    try:
        commit_batch(db, batch.id)
    except RuntimeError:
        pass

    db.expire_all()
    cola = db.scalar(select(Product).where(Product.sku == "HID-COL-175"))
    assert cola.price_for("publico") == Decimal("24.90")  # primeira linha foi desfeita
    assert db.get(type(batch), batch.id).status == BatchStatus.FAILED


def test_equivalent_codes_split(db, demo_catalog):
    disj = db.scalar(select(Product).where(Product.sku == "ELE-DISJ-2P20"))
    n = db.scalar(
        select(func.count())
        .select_from(ProductCode)
        .where(ProductCode.product_id == disj.id, ProductCode.type == "equivalente")
    )
    assert n == 2
