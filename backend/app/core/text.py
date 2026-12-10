"""Utilitários de texto usados na busca, nos slugs e na importação."""

import re
import unicodedata


def unaccent(text: str) -> str:
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(c for c in nfkd if not unicodedata.combining(c))


def normalize_search(text: str | None) -> str:
    """Minúsculas, sem acento e com espaços simples: 'Cabo Flexível  2,5' -> 'cabo flexivel 2,5'."""
    if not text:
        return ""
    return re.sub(r"\s+", " ", unaccent(str(text)).lower()).strip()


def slugify(text: str) -> str:
    base = normalize_search(text)
    base = base.replace('"', " pol ").replace("²", "2")
    base = re.sub(r"[^a-z0-9]+", "-", base)
    return base.strip("-")
