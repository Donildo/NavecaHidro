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

## Publicar para teste (Render + Vercel)

O backend vai para o Render (plano gratuito) e o frontend para o Vercel.

1. **Backend no Render:** no painel, *New > Blueprint* e escolha este repositório. O Render lê o
   `render.yaml` e cria a API e o banco. Ele pede `DEMO_USERS_PASSWORD`: é a senha dos usuários
   de teste (admin, vendedor, revenda e cliente `@naveca.local`). Na primeira subida, a API cria
   o banco e carrega as peças de exemplo.
2. **Frontend no Vercel:** projeto com *Root Directory* `frontend` e as variáveis
   `API_URL` (endereço da API no Render, ex.: `https://naveca-api.onrender.com`) e
   `NEXT_PUBLIC_WHATSAPP_NUMBER`.

Limites do gratuito: a API dorme depois de 15 min sem uso (a primeira visita leva cerca de 1 min)
e o banco do Render expira em 30 dias. A importação de planilhas roda dentro da API
(`TASKS_EAGER=true`), sem Redis nem worker.
