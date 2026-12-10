"""Limpeza de valores vindos de planilhas (formatos brasileiros, unidades, medidas).

Cada função recebe o texto cru da célula e devolve o valor tratado,
ou levanta ValueError com uma mensagem que aparece para o usuário na prévia.
"""

import re
from decimal import Decimal, InvalidOperation

from app.core.text import normalize_search

EMPTY = {"", "-", "--", "n/a", "na", "nan", "none", "null", "#n/d", "#n/a"}


def is_empty(value: object) -> bool:
    return value is None or normalize_search(str(value)) in EMPTY


def clean_text(value: object) -> str | None:
    if is_empty(value):
        return None
    return re.sub(r"\s+", " ", str(value)).strip()


def parse_decimal(value: object) -> Decimal | None:
    """Aceita '1.234,56', 'R$ 48,90', '48.9', '1,234.56', 48.9."""
    if is_empty(value):
        return None
    if isinstance(value, (int, float, Decimal)):
        return Decimal(str(value))
    txt = str(value).strip()
    if normalize_search(txt) in {"sob consulta", "consultar", "a consultar"}:
        return None
    txt = re.sub(r"[^\d,.\-]", "", txt)
    if not txt or not re.search(r"\d", txt):
        raise ValueError(f"valor numérico inválido: {value!r}")
    if "," in txt and "." in txt:
        if txt.rfind(",") > txt.rfind("."):  # 1.234,56
            txt = txt.replace(".", "").replace(",", ".")
        else:  # 1,234.56
            txt = txt.replace(",", "")
    elif "," in txt:  # 48,90  /  1,5
        txt = txt.replace(".", "").replace(",", ".")
    elif re.fullmatch(r"-?\d{1,3}(\.\d{3})+", txt):  # 1.234 / 12.345.678 (milhar)
        txt = txt.replace(".", "")
    try:
        return Decimal(txt)
    except InvalidOperation:
        raise ValueError(f"valor numérico inválido: {value!r}") from None


def parse_price(value: object) -> Decimal | None:
    d = parse_decimal(value)
    if d is None:
        return None
    if d < 0:
        raise ValueError(f"preço negativo: {value!r}")
    return d.quantize(Decimal("0.01"))


def parse_int(value: object) -> int | None:
    d = parse_decimal(value)
    if d is None:
        return None
    if d != d.to_integral_value():
        raise ValueError(f"esperado número inteiro: {value!r}")
    return int(d)


_TRUE = {"sim", "s", "x", "true", "verdadeiro", "1", "yes", "y"}
_FALSE = {"nao", "n", "false", "falso", "0", "no"}


def parse_bool(value: object) -> bool | None:
    if is_empty(value):
        return None
    v = normalize_search(str(value))
    if v in _TRUE:
        return True
    if v in _FALSE:
        return False
    raise ValueError(f"esperado Sim/Não: {value!r}")


def _gtin_ok(digits: str) -> bool:
    body, check = digits[:-1], int(digits[-1])
    total = sum(int(d) * (3 if i % 2 == 0 else 1) for i, d in enumerate(reversed(body)))
    return (10 - total % 10) % 10 == check


def normalize_ean(value: object) -> str | None:
    """EAN-8/12/13/14 com dígito verificador. Corrige '7891234560011.0' vindo do Excel."""
    if is_empty(value):
        return None
    txt = str(value).strip()
    if re.fullmatch(r"\d+\.0+", txt):
        txt = txt.split(".")[0]
    if re.fullmatch(r"\d+(\.\d+)?[eE]\+?\d+", txt):
        raise ValueError(
            f"EAN em notação científica ({txt}); formate a coluna como texto na planilha"
        )
    digits = re.sub(r"\D", "", txt)
    if len(digits) not in (8, 12, 13, 14):
        raise ValueError(f"EAN com {len(digits)} dígitos: {value!r}")
    if not _gtin_ok(digits):
        raise ValueError(f"EAN com dígito verificador inválido: {digits}")
    return digits


_UNITS = {
    "UN": {"un", "und", "unid", "unidade", "unidades", "pc", "pç", "pc.", "peca", "pecas", "u"},
    "MT": {"m", "mt", "mts", "metro", "metros", "ml"},
    "RL": {"rl", "rolo", "rolos"},
    "CX": {"cx", "caixa", "caixas"},
    "PCT": {"pct", "pacote", "pacotes", "pc t"},
    "KG": {"kg", "quilo", "kilo"},
    "BR": {"br", "barra", "barras"},
    "KIT": {"kit", "kits"},
    "CJ": {"cj", "conjunto", "jogo", "jg"},
    "LT": {"lt", "l", "litro", "litros"},
}
_UNIT_LOOKUP = {alias: unit for unit, aliases in _UNITS.items() for alias in aliases}


def normalize_unit(value: object) -> str | None:
    if is_empty(value):
        return None
    key = normalize_search(str(value)).rstrip(".")
    if key in _UNIT_LOOKUP:
        return _UNIT_LOOKUP[key]
    if key.upper() in _UNITS:
        return key.upper()
    raise ValueError(f"unidade desconhecida: {value!r} (use UN, MT, RL, CX, PCT, KG, BR, KIT...)")


def normalize_measure(value: object) -> str | None:
    """Padroniza medidas técnicas: '1/2 pol', "1/2''", '½' -> '1/2"'; '2,5mm2' -> '2,5 mm²'."""
    txt = clean_text(value)
    if txt is None:
        return None
    for frac, rep in {"½": "1/2", "¼": "1/4", "¾": "3/4"}.items():
        txt = txt.replace(frac, rep)
    txt = re.sub(r"(\d)\s*(?:pol(?:egadas?)?\.?|''|”|“|″)(?=\W|$)", r'\1"', txt, flags=re.I)
    txt = re.sub(r"(\d)\s*mm2\b", r"\1 mm²", txt, flags=re.I)
    txt = re.sub(r"(\d)\s*mm²", r"\1 mm²", txt)
    return txt


_STATUS = {
    "ativo": "ativo",
    "ativa": "ativo",
    "a": "ativo",
    "normal": "ativo",
    "lancamento": "lancamento",
    "novo": "lancamento",
    "novidade": "lancamento",
    "inativo": "inativo",
    "inativa": "inativo",
    "i": "inativo",
    "bloqueado": "inativo",
    "fora de linha": "fora_linha",
    "fora_linha": "fora_linha",
    "descontinuado": "fora_linha",
}


def normalize_status(value: object) -> str | None:
    if is_empty(value):
        return None
    key = normalize_search(str(value))
    if key not in _STATUS:
        raise ValueError(
            f"status desconhecido: {value!r} (ativo, lançamento, inativo, fora de linha)"
        )
    return _STATUS[key]


def split_codes(value: object) -> list[str]:
    txt = clean_text(value)
    if txt is None:
        return []
    return [c.strip() for c in re.split(r"[;,|/\n]+", txt) if c.strip()]


# Palavras usadas para descobrir o departamento quando a planilha não tem essa coluna.
_DEPT_KEYWORDS = {
    "eletrica": [
        "cabo",
        "fio",
        "disjuntor",
        "tomada",
        "interruptor",
        "lampada",
        "led",
        "reator",
        "quadro",
        "contator",
        "eletroduto",
        "plug",
        "plugue",
        "fusivel",
        "rele",
        "dr ",
        "idr",
        "dps",
        "luminaria",
        "refletor",
        "fita isolante",
        "terminal",
        "conector",
        "barramento",
        "canaleta",
        "soquete",
        "sensor",
        "extensao",
        "filtro de linha",
        "motor",
        "chave boia",
        "campainha",
    ],
    "hidraulica": [
        "tubo",
        "cano",
        "registro",
        "joelho",
        "luva",
        "conexao",
        "valvula",
        "mangueira",
        "torneira",
        "caixa d",
        "sifao",
        "ralo",
        "engate",
        "adaptador",
        "bucha",
        "niple",
        "flange",
        "boia",
        "vaso",
        "descarga",
        "veda rosca",
        "veda-rosca",
        "adesivo pvc",
        "cola pvc",
        "esgoto",
        "soldavel",
        "cpvc",
        "ppr",
        "pex",
        "te ",
        "curva",
        "uniao",
        "caixa sifonada",
        "chuveiro",
        "misturador",
        "bomba",
        "hidrometro",
        "cavalete",
    ],
}


def guess_department(*texts: str | None) -> str | None:
    blob = " " + normalize_search(" ".join(t for t in texts if t)) + " "
    scores = {
        dept: sum(1 for kw in kws if (" " + kw) in blob) for dept, kws in _DEPT_KEYWORDS.items()
    }
    best = max(scores, key=lambda k: scores[k])
    if scores[best] == 0 or list(scores.values()).count(scores[best]) > 1:
        return None
    return best
