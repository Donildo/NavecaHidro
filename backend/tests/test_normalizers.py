from decimal import Decimal

import pytest

from app.modules.imports import normalizers as N


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("R$ 48,90", Decimal("48.90")),
        ("1.234,56", Decimal("1234.56")),
        ("1,234.56", Decimal("1234.56")),
        ("48.9", Decimal("48.90")),
        (48.9, Decimal("48.90")),
        ("2,35", Decimal("2.35")),
        ("1.250", Decimal("1250.00")),
        ("Sob consulta", None),
        ("", None),
        ("-", None),
    ],
)
def test_parse_price(raw, expected):
    assert N.parse_price(raw) == expected


def test_parse_price_invalid():
    with pytest.raises(ValueError):
        N.parse_price("abc")


def test_ean_valid_and_excel_float():
    assert N.normalize_ean("7891234560018") == "7891234560018"
    assert N.normalize_ean("7891234560018.0") == "7891234560018"


@pytest.mark.parametrize("bad", ["7891234560099", "123", "7.89123E+12"])
def test_ean_invalid(bad):
    with pytest.raises(ValueError):
        N.normalize_ean(bad)


@pytest.mark.parametrize(
    ("raw", "unit"),
    [
        ("pç", "UN"),
        ("UND", "UN"),
        ("metro", "MT"),
        ("Rolo", "RL"),
        ("pacote", "PCT"),
        ("BARRA", "BR"),
    ],
)
def test_units(raw, unit):
    assert N.normalize_unit(raw) == unit


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("1/2 pol", '1/2"'),
        ("3/4''", '3/4"'),
        ("½ polegada", '1/2"'),
        ("2,5mm2", "2,5 mm²"),
        ("50mm (1.1/2 pol)", '50mm (1.1/2")'),
    ],
)
def test_measures(raw, expected):
    assert N.normalize_measure(raw) == expected


def test_status():
    assert N.normalize_status("Lançamento") == "lancamento"
    assert N.normalize_status("Fora de linha") == "fora_linha"
    assert N.normalize_status("DESCONTINUADO") == "fora_linha"


@pytest.mark.parametrize(
    ("name", "dept"),
    [
        ("Joelho 90 Soldável 25mm", "hidraulica"),
        ("Disjuntor Bipolar 20A", "eletrica"),
        ("Cabo Flexível 2,5mm", "eletrica"),
        ("Registro Esfera 50mm", "hidraulica"),
        ("Item Genérico", None),
    ],
)
def test_guess_department(name, dept):
    assert N.guess_department(name) == dept
