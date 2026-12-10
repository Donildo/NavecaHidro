"""Leitura de CSV / XLSX / XLS / ODS para uma lista de linhas com cabeçalho."""

from dataclasses import dataclass
from pathlib import Path

import pandas as pd

from app.modules.imports.mapping import known_header
from app.modules.imports.normalizers import is_empty

SUPPORTED = {".csv", ".txt", ".xlsx", ".xlsm", ".xls", ".ods"}
HEADER_SCAN_ROWS = 15


@dataclass
class Table:
    sheet: str | None
    header_row: int  # número da linha do cabeçalho na planilha (1-based)
    headers: list[str]
    rows: list[tuple[int, dict[str, str | None]]]  # (número da linha, {cabeçalho: valor})


def _read_raw(path: Path, sheet: str | None) -> tuple[pd.DataFrame, str | None]:
    ext = path.suffix.lower()
    if ext not in SUPPORTED:
        raise ValueError(f"Formato não suportado: {ext}. Use CSV, XLSX, XLS ou ODS.")
    if ext in {".csv", ".txt"}:
        last_err: Exception | None = None
        for enc in ("utf-8-sig", "latin-1"):
            try:
                df = pd.read_csv(
                    path,
                    header=None,
                    dtype=str,
                    sep=None,
                    engine="python",
                    encoding=enc,
                    keep_default_na=False,
                    skip_blank_lines=False,
                )
                return df, None
            except UnicodeDecodeError as e:
                last_err = e
        raise ValueError(f"Não foi possível ler o CSV: {last_err}")

    engine = {".ods": "odf", ".xls": "xlrd"}.get(ext)
    book = pd.read_excel(path, sheet_name=None, header=None, dtype=str, engine=engine)
    if sheet is not None:
        if sheet not in book:
            raise ValueError(f"Aba '{sheet}' não existe. Abas: {', '.join(book)}")
        return book[sheet], sheet
    # Sem aba informada: usa a primeira aba que tenha um cabeçalho reconhecível
    for name, df in book.items():
        if _find_header(df)[1] >= 2:
            return df, name
    first = next(iter(book))
    return book[first], first


def _cell(v: object) -> str | None:
    if v is None or (isinstance(v, float) and pd.isna(v)):
        return None
    s = str(v).strip()
    return None if s == "" or s.lower() == "nan" else s


def _find_header(df: pd.DataFrame) -> tuple[int, int]:
    """Procura nas primeiras linhas aquela com mais nomes de coluna conhecidos."""
    best_idx, best_hits = 0, -1
    for idx in range(min(HEADER_SCAN_ROWS, len(df))):
        cells = [_cell(v) for v in df.iloc[idx].tolist()]
        hits = sum(1 for c in cells if c and known_header(c))
        if hits > best_hits:
            best_idx, best_hits = idx, hits
    if best_hits <= 0:  # nenhum cabeçalho conhecido: usa a primeira linha não vazia
        for idx in range(len(df)):
            if any(_cell(v) for v in df.iloc[idx].tolist()):
                return idx, 0
    return best_idx, best_hits


def read_table(path: str | Path, sheet: str | None = None) -> Table:
    path = Path(path)
    df, sheet_name = _read_raw(path, sheet)
    if df.empty:
        raise ValueError("A planilha está vazia.")

    header_idx, _ = _find_header(df)
    headers: list[str] = []
    seen: dict[str, int] = {}
    for i, v in enumerate(df.iloc[header_idx].tolist()):
        name = _cell(v) or f"coluna_{i + 1}"
        if name in seen:  # cabeçalhos repetidos viram "PREÇO (2)"
            seen[name] += 1
            name = f"{name} ({seen[name]})"
        else:
            seen[name] = 1
        headers.append(name)

    rows: list[tuple[int, dict[str, str | None]]] = []
    for idx in range(header_idx + 1, len(df)):
        values = [_cell(v) for v in df.iloc[idx].tolist()]
        if all(is_empty(v) for v in values):
            continue
        rows.append((idx + 1, dict(zip(headers, values, strict=False))))
    return Table(sheet=sheet_name, header_row=header_idx + 1, headers=headers, rows=rows)
