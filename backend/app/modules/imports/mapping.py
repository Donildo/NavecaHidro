"""Mapeamento entre colunas da planilha e campos do sistema.

Funciona em duas camadas:
1. O perfil de importação (import_profiles.column_map) diz explicitamente
   "coluna X da planilha -> campo Y". Ele sempre vence.
2. Para as colunas que o perfil não cobre, tentamos reconhecer pelo nome
   (aliases abaixo) e pelos atributos técnicos cadastrados.
"""

from app.core.text import normalize_search

# Campos do sistema que a importação entende
FIELDS: dict[str, str] = {
    "sku": "Código interno (SKU)",
    "name": "Nome / descrição da peça",
    "brand": "Marca / fabricante",
    "department": "Departamento (Hidráulica / Elétrica)",
    "category": "Categoria / grupo",
    "ean": "Código de barras (EAN)",
    "manufacturer_code": "Código do fabricante",
    "equivalent_codes": "Códigos equivalentes (separados por ;)",
    "price_publico": "Preço público",
    "price_cnpj": "Preço revenda CNPJ",
    "stock_qty": "Saldo em estoque",
    "lead_days": "Prazo de entrega (dias)",
    "sale_unit": "Unidade de venda",
    "pack_qty": "Quantidade por embalagem",
    "status": "Situação (ativo, lançamento, inativo, fora de linha)",
    "technical_note": "Observação técnica",
    "fractionable": "Vende fracionado (Sim/Não)",
    "min_fraction": "Fração mínima",
}
ATTR_PREFIX = "attr:"

ALIASES: dict[str, list[str]] = {
    "sku": [
        "sku",
        "codigo",
        "cod",
        "cod.",
        "codigo interno",
        "cod interno",
        "cod produto",
        "codigo produto",
        "codigo do produto",
        "referencia",
        "ref",
        "ref.",
        "id produto",
    ],
    "name": [
        "nome",
        "descricao",
        "descricao produto",
        "descricao do produto",
        "produto",
        "nome do produto",
        "item",
        "descricao tecnica",
        "desc",
    ],
    "brand": ["marca", "fabricante", "fornecedor marca"],
    "department": ["departamento", "depto", "setor", "linha"],
    "category": ["categoria", "grupo", "subgrupo", "familia", "classe", "tipo"],
    "ean": ["ean", "codigo de barras", "cod barras", "cod. barras", "gtin", "ean13", "barras"],
    "manufacturer_code": [
        "codigo fabricante",
        "cod fabricante",
        "cod. fabricante",
        "ref fabricante",
        "referencia fabricante",
        "part number",
    ],
    "equivalent_codes": ["equivalentes", "codigos equivalentes", "similares", "equivalencia"],
    "price_publico": [
        "preco",
        "preco venda",
        "preco de venda",
        "valor",
        "valor venda",
        "vl venda",
        "vlr venda",
        "preco publico",
        "preco varejo",
        "pv",
        "preco unitario",
        "valor unitario",
        "vl unit",
    ],
    "price_cnpj": [
        "preco cnpj",
        "preco revenda",
        "preco atacado",
        "valor revenda",
        "vl revenda",
        "preco profissional",
        "preco b2b",
    ],
    "stock_qty": [
        "estoque",
        "saldo",
        "qtd",
        "qtde",
        "quantidade",
        "qtd estoque",
        "saldo estoque",
        "estoque atual",
        "disponivel",
    ],
    "lead_days": ["prazo", "prazo entrega", "prazo de entrega", "dias entrega"],
    "sale_unit": ["unidade", "un", "und", "unid", "unidade venda", "unidade de venda", "um"],
    "pack_qty": ["embalagem", "qtd embalagem", "qtd por embalagem", "emb", "multiplo"],
    "status": ["status", "situacao", "ativo", "vigencia"],
    "technical_note": ["observacao", "observacoes", "obs", "observacao tecnica", "nota tecnica"],
    "fractionable": ["fraciona", "fracionado", "vende fracionado"],
    "min_fraction": ["fracao minima", "minimo fracionado", "venda minima"],
}

_ALIAS_LOOKUP = {normalize_search(a): field for field, al in ALIASES.items() for a in al}


def known_header(header: str) -> bool:
    return normalize_search(header) in _ALIAS_LOOKUP


def resolve_mapping(
    headers: list[str],
    profile_map: dict[str, str],
    attribute_aliases: dict[str, str],
    auto: bool = True,
) -> dict[str, str]:
    """Retorna {cabeçalho da planilha: campo}. Nunca mapeia dois cabeçalhos para o mesmo campo.

    attribute_aliases: {"diametro nominal": "attr:diametro", "diametro": "attr:diametro", ...}
    """
    profile_norm = {normalize_search(k): v for k, v in profile_map.items()}
    result: dict[str, str] = {}
    used: set[str] = set()

    # 1) o que o perfil manda
    for h in headers:
        field = profile_norm.get(normalize_search(h))
        if field and field not in used and (field in FIELDS or field.startswith(ATTR_PREFIX)):
            result[h] = field
            used.add(field)

    if not auto:
        return result

    # 2) reconhecimento automático do restante
    for h in headers:
        if h in result:
            continue
        nh = normalize_search(h)
        field = _ALIAS_LOOKUP.get(nh) or attribute_aliases.get(nh)
        if field and field not in used:
            result[h] = field
            used.add(field)
    return result
