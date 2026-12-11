from decimal import Decimal

from pydantic import BaseModel, Field

from app.schemas.catalog import ProductCard, ProductRef


class CartItemIn(BaseModel):
    sku: str = Field(max_length=60)
    qty: Decimal = Field(gt=0, le=100000, max_digits=12, decimal_places=2)


class CartQuoteIn(BaseModel):
    items: list[CartItemIn] = Field(max_length=100)


class CartLine(BaseModel):
    """Uma linha do carrinho já com o preço do perfil de quem está vendo.

    status: ok | fora_linha | nao_encontrado
    warnings (códigos; o texto fica no frontend):
      sob_consulta, sem_estoque, estoque_insuficiente, encomenda,
      abaixo_fracao_minima, nao_fraciona
    """

    sku: str
    qty: Decimal
    status: str
    product: ProductCard | None = None
    substitute: ProductRef | None = None
    fractionable: bool = False
    min_fraction: Decimal | None = None
    subtotal: Decimal | None = None
    cnpj_subtotal: Decimal | None = None
    warnings: list[str] = []


class CartQuote(BaseModel):
    lines: list[CartLine]
    # None quando o visitante não pode ver preço (PUBLIC_PRICES_VISIBLE=false).
    total: Decimal | None
    cnpj_total: Decimal | None = None
    # Há itens sem preço (sob consulta): o total é parcial.
    has_on_request: bool = False
    prices_visible: bool
