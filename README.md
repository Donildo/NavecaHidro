# NavecaHidro

Catálogo online da Naveca Elétrica e Hidráulica.

- [backend/](backend/README.md): API FastAPI, PostgreSQL, importação de planilhas (Celery + Redis).
- [frontend/](frontend/README.md): loja e painel administrativo em Next.js.

## Subir tudo com Docker

```bash
docker compose up -d --build
docker compose exec api python -m app.cli seed --demo   # só na primeira vez: usuários e peças de exemplo
```

- Loja: http://localhost:3000 (painel em /admin)
- API: http://localhost:8000/docs

O `docker-compose.yml` da raiz inclui o do backend e acrescenta o frontend (`web`). Os dois usam o
mesmo nome de projeto (`naveca`), então dá para continuar subindo só o backend com
`cd backend && make up` sem perder o banco.

O WhatsApp da loja entra no build do frontend:
`NEXT_PUBLIC_WHATSAPP_NUMBER=5592999999999 docker compose up -d --build web`.

Em produção (atrás de HTTPS), troque `COOKIE_SECURE` para `"true"` no serviço `web` e use senhas próprias
e um `JWT_SECRET` novo no `.env` do backend.
