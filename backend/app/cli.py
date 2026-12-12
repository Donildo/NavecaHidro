"""Linha de comando do backend.

python -m app.cli seed                         # departamentos, atributos e usuários de dev
python -m app.cli seed --demo                  # + produtos de exemplo do protótipo
python -m app.cli seed --demo --se-vazio       # produtos de exemplo só se o catálogo estiver vazio
python -m app.cli importar planilha.xlsx --dry-run
python -m app.cli importar planilha.xlsx --perfil padrao --aba "Produtos"
python -m app.cli criar-admin --email voce@loja.com --nome "Seu Nome" --senha "..."
"""

import argparse
import sys
from pathlib import Path

from sqlalchemy import select

from app.core.db import SessionLocal
from app.core.security import hash_password
from app.models import BatchStatus, ImportBatch, ImportRow, Product, Role, RowAction, User
from app.modules.imports.pipeline import analyze_file, commit_batch
from app.seed import link_demo_substitutes, seed_base

DEMO_FILE = Path(__file__).resolve().parent.parent / "amostras" / "produtos_exemplo.csv"


def _print_batch(db, batch: ImportBatch, show_errors: int = 20) -> None:
    print(f"\nLote #{batch.id} · {batch.file_name} · perfil '{batch.profile_name}'")
    print(f"Status: {batch.status}")
    if batch.message:
        print(f"Info: {batch.message}")
    if batch.column_map_used:
        print("Colunas reconhecidas:")
        for col, fld in batch.column_map_used.items():
            print(f"   {col!r:32} -> {fld}")
    print(
        f"Linhas: {batch.total} | inserir: {batch.to_insert} | atualizar: {batch.to_update} "
        f"| com erro: {batch.errors} | com aviso: {batch.warnings}"
    )
    if batch.errors and show_errors:
        rows = db.scalars(
            select(ImportRow)
            .where(ImportRow.batch_id == batch.id, ImportRow.action == RowAction.ERROR)
            .order_by(ImportRow.row_number)
            .limit(show_errors)
        ).all()
        print(f"\nPrimeiras {len(rows)} linhas com erro:")
        for r in rows:
            erros = "; ".join(m["mensagem"] for m in r.messages if m["nivel"] == "erro")
            print(f"   linha {r.row_number}: {erros}")


def cmd_seed(args) -> int:
    with SessionLocal() as db:
        seed_base(db)
        print("Departamentos, atributos e usuários de desenvolvimento criados.")
        if args.demo and args.se_vazio and db.scalar(select(Product.id).limit(1)):
            print("Catálogo já tem peças: exemplos não reimportados.")
            return 0
        if args.demo:
            batch = analyze_file(db, DEMO_FILE, profile_name="padrao")
            if batch.status != BatchStatus.VALIDATED:
                _print_batch(db, batch)
                return 1
            if batch.to_insert + batch.to_update:
                commit_batch(db, batch.id)
            link_demo_substitutes(db)
            _print_batch(db, batch)
    return 0


def cmd_importar(args) -> int:
    path = Path(args.arquivo)
    if not path.exists():
        print(f"Arquivo não encontrado: {path}", file=sys.stderr)
        return 2
    with SessionLocal() as db:
        batch = analyze_file(db, path, profile_name=args.perfil, sheet=args.aba)
        _print_batch(db, batch)
        if batch.status != BatchStatus.VALIDATED:
            return 1
        if args.dry_run:
            print(
                "\n--dry-run: nada foi gravado. Rode sem --dry-run para gravar as linhas válidas."
            )
            return 0
        if batch.to_insert + batch.to_update == 0:
            print("\nNenhuma linha válida para gravar.")
            return 1
        batch = commit_batch(db, batch.id)
        print(f"\nGravado: {batch.to_insert} novas, {batch.to_update} atualizadas.")
    return 0


def cmd_criar_admin(args) -> int:
    with SessionLocal() as db:
        if db.scalar(select(User).where(User.email == args.email)):
            print("Já existe um usuário com esse e-mail.", file=sys.stderr)
            return 1
        db.add(
            User(
                email=args.email,
                name=args.nome,
                password_hash=hash_password(args.senha),
                role=Role.ADMIN,
                price_tier="cnpj",
            )
        )
        db.commit()
    print(f"Admin {args.email} criado.")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli", description="Naveca backend")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("seed", help="cria dados iniciais")
    p.add_argument("--demo", action="store_true", help="importa também os produtos de exemplo")
    p.add_argument(
        "--se-vazio",
        action="store_true",
        help="com --demo: só importa os exemplos se o catálogo estiver vazio",
    )
    p.set_defaults(func=cmd_seed)

    p = sub.add_parser("importar", help="importa uma planilha de produtos")
    p.add_argument("arquivo")
    p.add_argument("--perfil", default="padrao")
    p.add_argument("--aba", default=None, help="nome da aba (xlsx/ods)")
    p.add_argument("--dry-run", action="store_true", help="só valida e mostra a prévia")
    p.set_defaults(func=cmd_importar)

    p = sub.add_parser("criar-admin", help="cria um usuário administrador")
    p.add_argument("--email", required=True)
    p.add_argument("--nome", required=True)
    p.add_argument("--senha", required=True)
    p.set_defaults(func=cmd_criar_admin)

    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
