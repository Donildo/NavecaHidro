"""Dados iniciais: departamentos, atributos técnicos e usuários de desenvolvimento."""

from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models import AttributeDefinition, Department, Product, ProductStatus, Role, User

DEPARTMENTS = {
    "hidraulica": "Hidráulica",
    "eletrica": "Elétrica",
}

# (chave, rótulo, unidade, obrigatório) — RF01
ATTRIBUTES = {
    "hidraulica": [
        ("diametro", "Diâmetro nominal", "mm/pol", True),
        ("conexao", "Conexão", None, False),
        ("pressao_max", "Pressão máxima", "bar", False),
        ("material", "Material", None, False),
        ("temperatura_max", "Temperatura máxima", "°C", False),
    ],
    "eletrica": [
        ("tensao", "Tensão nominal", "V", True),
        ("corrente", "Corrente", "A", False),
        ("bitola", "Bitola", "mm²", False),
        ("grau_ip", "Grau de proteção IP", None, False),
        ("curva", "Curva", None, False),
    ],
}

DEV_USERS = [
    # e-mail, nome, senha, papel, tier, desconto máx.
    ("admin@naveca.local", "Rafael Mendes", "admin123", Role.ADMIN, "cnpj", 0),
    ("vendedor@naveca.local", "Carlos Silva", "vendedor123", Role.SELLER, "cnpj", 8),
    ("revenda@naveca.local", "Instaladora Souza & Filhos", "revenda123", Role.CUSTOMER, "cnpj", 0),
    ("cliente@naveca.local", "Cliente Público", "cliente123", Role.CUSTOMER, "publico", 0),
]


def seed_base(db: Session, with_dev_users: bool = True) -> None:
    depts: dict[str, Department] = {}
    for slug, name in DEPARTMENTS.items():
        d = db.scalar(select(Department).where(Department.slug == slug))
        if d is None:
            d = Department(slug=slug, name=name)
            db.add(d)
        depts[slug] = d
    db.flush()

    for slug, attrs in ATTRIBUTES.items():
        for pos, (key, label, unit, required) in enumerate(attrs):
            exists = db.scalar(
                select(AttributeDefinition).where(
                    AttributeDefinition.department_id == depts[slug].id,
                    AttributeDefinition.key == key,
                )
            )
            if exists is None:
                db.add(
                    AttributeDefinition(
                        department_id=depts[slug].id,
                        key=key,
                        label=label,
                        unit=unit,
                        required=required,
                        filterable=True,
                        position=pos,
                    )
                )

    if with_dev_users:
        settings = get_settings()
        shared = settings.demo_users_password
        if settings.app_env == "prod" and not shared:
            raise RuntimeError(
                "Defina DEMO_USERS_PASSWORD: em produção os usuários de teste "
                "não podem usar as senhas de desenvolvimento"
            )
        for email, name, dev_pwd, role, tier, disc in DEV_USERS:
            pwd = shared or dev_pwd
            if db.scalar(select(User).where(User.email == email)) is None:
                db.add(
                    User(
                        email=email,
                        name=name,
                        password_hash=hash_password(pwd),
                        role=role,
                        price_tier=tier,
                        max_discount_pct=Decimal(disc),
                        cnpj="12.345.678/0001-90"
                        if tier == "cnpj" and role == Role.CUSTOMER
                        else None,
                    )
                )
    db.commit()


def link_demo_substitutes(db: Session) -> None:
    """No protótipo, o 'Quadro 12 Disj. Série I' saiu de linha; substituto: 'Série Pro'."""
    old = db.scalar(select(Product).where(Product.sku == "ELE-QDC-12-ANT"))
    new = db.scalar(select(Product).where(Product.sku == "ELE-QDC-12-PRO"))
    if old and new:
        old.status = ProductStatus.FORA_LINHA
        old.substitute_id = new.id
        db.commit()
