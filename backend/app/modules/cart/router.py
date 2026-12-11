from fastapi import APIRouter

from app.core.deps import DB, CurrentViewer
from app.modules.cart import service
from app.schemas.cart import CartQuote, CartQuoteIn

router = APIRouter(prefix="/cart", tags=["Carrinho"])


@router.post("/quote", response_model=CartQuote)
def quote(body: CartQuoteIn, db: DB, viewer: CurrentViewer):
    """Preço, estoque e avisos das peças do carrinho, para o perfil de quem está vendo.

    Não grava nada: o pedido em si é enviado pelo WhatsApp da loja.
    """
    return service.quote(db, body.items, viewer)
