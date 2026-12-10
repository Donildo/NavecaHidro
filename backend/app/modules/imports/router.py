import io
import re
import shutil
import tempfile
from pathlib import Path
from typing import Annotated

import pandas as pd
from fastapi import APIRouter, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import PlainTextResponse, StreamingResponse
from sqlalchemy import func, select

from app.core.config import get_settings
from app.core.deps import DB, AdminUser
from app.models import BatchStatus, ImportBatch, ImportProfile, ImportRow
from app.modules.imports.mapping import FIELDS
from app.modules.imports.pipeline import analyze_file, commit_batch, file_sha256
from app.modules.imports.readers import SUPPORTED
from app.modules.imports.tasks import commit_batch_task
from app.schemas.catalog import Page
from app.schemas.imports import BatchOut, ProfileIn, ProfileOut, RowOut

router = APIRouter(prefix="/admin/imports", tags=["Admin · Importação (RF12)"])

TEMPLATE_COLUMNS = [
    "SKU",
    "Nome",
    "Marca",
    "Departamento",
    "Categoria",
    "EAN",
    "Código fabricante",
    "Equivalentes",
    "Preço público",
    "Preço CNPJ",
    "Estoque",
    "Unidade",
    "Embalagem",
    "Situação",
    "Observação técnica",
]
TEMPLATE_EXAMPLE = [
    [
        "HID-REG-50-PVC",
        "Registro Esfera Soldável 50mm",
        "Tigre",
        "Hidráulica",
        "Registros e Válvulas",
        "7891234560011",
        "TIG-270050",
        "AMANCO-9124",
        "48,90",
        "41,50",
        "142",
        "UN",
        "6",
        "Ativo",
        "Uso exclusivo para água fria (máx. 45 °C)",
    ],
]


def _batch_or_404(db, batch_id: int) -> ImportBatch:
    batch = db.get(ImportBatch, batch_id)
    if batch is None:
        raise HTTPException(404, "Lote não encontrado")
    return batch


@router.get("/template.csv", response_class=PlainTextResponse)
def template():
    """Modelo de planilha com as colunas reconhecidas automaticamente."""
    buf = io.StringIO()
    pd.DataFrame(TEMPLATE_EXAMPLE, columns=TEMPLATE_COLUMNS).to_csv(buf, sep=";", index=False)
    return PlainTextResponse(
        "﻿" + buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="modelo_importacao_naveca.csv"'},
    )


@router.get("/fields")
def fields(_: AdminUser) -> dict[str, str]:
    """Campos de destino aceitos no mapeamento (além de 'attr:<chave>' para atributos)."""
    return FIELDS


@router.post("", response_model=BatchOut, status_code=201)
def upload(
    db: DB,
    user: AdminUser,
    file: Annotated[UploadFile, File(description="CSV, XLSX, XLS ou ODS")],
    profile: Annotated[str, Form()] = "padrao",
    sheet: Annotated[str | None, Form()] = None,
    force: Annotated[bool, Form(description="Reimportar um arquivo já gravado")] = False,
):
    """Envia a planilha e devolve a PRÉVIA. Nada é gravado no catálogo até o /commit."""
    settings = get_settings()
    name = Path(file.filename or "planilha").name
    if Path(name).suffix.lower() not in SUPPORTED:
        raise HTTPException(415, "Envie um arquivo CSV, XLSX, XLS ou ODS")

    dest_dir = Path(settings.storage_dir) / "imports"
    dest_dir.mkdir(parents=True, exist_ok=True)
    max_bytes = settings.max_upload_mb * 1024 * 1024
    with tempfile.NamedTemporaryFile(dir=dest_dir, delete=False, suffix=Path(name).suffix) as tmp:
        size = 0
        while chunk := file.file.read(1 << 20):
            size += len(chunk)
            if size > max_bytes:
                tmp.close()
                Path(tmp.name).unlink(missing_ok=True)
                raise HTTPException(413, f"Arquivo maior que {settings.max_upload_mb} MB")
            tmp.write(chunk)
        tmp_path = Path(tmp.name)

    digest = file_sha256(tmp_path)
    if not force:
        done = db.scalar(
            select(ImportBatch).where(
                ImportBatch.file_hash == digest, ImportBatch.status == BatchStatus.DONE
            )
        )
        if done is not None:
            tmp_path.unlink(missing_ok=True)
            raise HTTPException(
                409,
                f"Este arquivo já foi importado no lote {done.id}. Use force=true para repetir.",
            )

    safe = re.sub(r"[^\w.\-]+", "_", name)
    final = dest_dir / f"{digest[:12]}_{safe}"
    shutil.move(tmp_path, final)

    try:
        return analyze_file(
            db, final, file_name=name, profile_name=profile, sheet=sheet, user_id=user.id
        )
    except ValueError as e:
        raise HTTPException(422, str(e)) from None


@router.get("", response_model=Page[BatchOut])
def list_batches(
    db: DB,
    _: AdminUser,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
):
    total = db.scalar(select(func.count(ImportBatch.id))) or 0
    items = db.scalars(
        select(ImportBatch)
        .order_by(ImportBatch.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).all()
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.get("/{batch_id}", response_model=BatchOut)
def get_batch(batch_id: int, db: DB, _: AdminUser):
    return _batch_or_404(db, batch_id)


@router.get("/{batch_id}/rows", response_model=Page[RowOut])
def batch_rows(
    batch_id: int,
    db: DB,
    _: AdminUser,
    action: Annotated[str | None, Query(pattern="^(inserir|atualizar|erro|ignorar)$")] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=200)] = 50,
):
    """Linhas da prévia. Use action=erro para ver só o que precisa corrigir."""
    _batch_or_404(db, batch_id)
    stmt = select(ImportRow).where(ImportRow.batch_id == batch_id)
    if action:
        stmt = stmt.where(ImportRow.action == action)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    items = db.scalars(
        stmt.order_by(ImportRow.row_number).offset((page - 1) * page_size).limit(page_size)
    ).all()
    return Page(items=items, total=total, page=page, page_size=page_size)


@router.post("/{batch_id}/commit", response_model=BatchOut)
def commit(batch_id: int, db: DB, _: AdminUser):
    """Confirma a prévia e grava as linhas válidas (as linhas com erro são puladas)."""
    batch = _batch_or_404(db, batch_id)
    if batch.status != BatchStatus.VALIDATED:
        raise HTTPException(
            409, f"Lote está '{batch.status}'; só lotes 'validado' podem ser gravados"
        )
    if batch.to_insert + batch.to_update == 0:
        raise HTTPException(422, "Nenhuma linha válida para gravar")

    if get_settings().tasks_eager:
        try:
            return commit_batch(db, batch_id)
        except Exception as e:
            db.refresh(batch)
            raise HTTPException(500, batch.message or str(e)) from None

    batch.status = BatchStatus.QUEUED
    db.commit()
    commit_batch_task.delay(batch_id)
    return batch


@router.get("/{batch_id}/errors.xlsx")
def errors_xlsx(batch_id: int, db: DB, _: AdminUser):
    """Planilha só com as linhas com erro e o motivo, para corrigir e reenviar."""
    batch = _batch_or_404(db, batch_id)
    rows = db.scalars(
        select(ImportRow)
        .where(ImportRow.batch_id == batch_id, ImportRow.action == "erro")
        .order_by(ImportRow.row_number)
    ).all()
    records = [
        {
            "Linha original": r.row_number,
            "Erros": " | ".join(
                (f"[{m['coluna']}] " if m.get("coluna") else "") + m["mensagem"]
                for m in r.messages
                if m["nivel"] == "erro"
            ),
            **r.raw,
        }
        for r in rows
    ]
    buf = io.BytesIO()
    pd.DataFrame(records).to_excel(buf, index=False, sheet_name="Erros")
    buf.seek(0)
    filename = f"erros_lote_{batch.id}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ------------------------------------------------------------------ perfis de importação

profiles_router = APIRouter(prefix="/admin/import-profiles", tags=["Admin · Importação (RF12)"])


@profiles_router.get("", response_model=list[ProfileOut])
def list_profiles(db: DB, _: AdminUser):
    return db.scalars(select(ImportProfile).order_by(ImportProfile.name)).all()


@profiles_router.put("/{name}", response_model=ProfileOut)
def upsert_profile(name: str, body: ProfileIn, db: DB, _: AdminUser):
    """Ex.: {"column_map": {"CÓD": "sku", "DESCRIÇÃO": "name", "BITOLA": "attr:bitola"},
    "defaults": {"sale_unit": "UN"}}"""
    bad = [v for v in body.column_map.values() if v not in FIELDS and not v.startswith("attr:")]
    if bad:
        raise HTTPException(422, f"Campos desconhecidos: {', '.join(bad)}")
    profile = db.scalar(select(ImportProfile).where(ImportProfile.name == name))
    if profile is None:
        profile = ImportProfile(name=name)
        db.add(profile)
    profile.column_map = body.column_map
    profile.defaults = body.defaults
    db.commit()
    return profile
