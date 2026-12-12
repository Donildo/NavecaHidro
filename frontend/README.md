# Naveca · Frontend do Catálogo

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 · TanStack Query · Zustand.
Consome a API FastAPI em `../backend`.

## Rodar localmente

Requisitos: Node.js 24 e o backend no ar (`cd ../backend && make up`).

```bash
cd frontend
cp .env.example .env.local   # só na primeira vez
npm install                  # só na primeira vez
npm run dev                  # http://localhost:3000
```

| Comando | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento com recarga automática |
| `npm run build` / `npm start` | build e servidor de produção |
| `npm run lint` | ESLint |
| `npm run typecheck` | checagem de tipos do TypeScript |
| `npm test` | testes de unidade (Vitest) das regras em `src/lib` |
| `npm run test:e2e` | testes no navegador (Playwright), veja abaixo |
| `npm run gen:api` | **regera os tipos da API** a partir do backend (rode sempre que a API mudar) |

## Como o frontend fala com a API

- **Server Components** usam `publicApi` / `userApi()` de `src/lib/api/server.ts` e chamam o FastAPI direto (`API_URL`).
- **Client Components** usam `browserApi` de `src/lib/api/browser.ts`, que chama `/api/backend/...`.
  Essa rota (`src/app/api/backend/[...path]/route.ts`) repassa para o FastAPI e acrescenta o
  token de login guardado no cookie httpOnly `naveca_token`. O JavaScript da página nunca vê o token.
- Os tipos (`src/lib/api/schema.d.ts`) são gerados do OpenAPI do backend. Se a API mudar e o
  frontend não for atualizado, o `npm run typecheck` acusa o erro.

## Login e perfis

- O login é uma Server Action (`src/lib/auth-actions.ts`): chama o FastAPI e guarda o JWT no
  cookie httpOnly `naveca_token` (SameSite=Lax; só HTTPS em produção, veja `COOKIE_SECURE`).
- `getSession()` (`src/lib/auth.ts`) confirma o usuário no backend (`/auth/me`) a cada requisição.
- O seletor "Público / CNPJ" do cabeçalho grava o cookie `naveca_price_view`; o servidor e o proxy
  mandam `X-Price-View` para a API, que decide o preço.
- `src/proxy.ts` manda para o login quem abre `/admin` sem sessão e apaga cookies vencidos.
  Quem não é administrador vê "Acesso restrito" (o papel é confirmado no backend).
- A rota `/api/backend` recusa escrita vinda de outro site (checagem de origem).

Usuários de desenvolvimento (criados pelo `make seed` do backend): `admin@naveca.local` /
`admin123`, `vendedor@naveca.local` / `vendedor123`, `revenda@naveca.local` / `revenda123`,
`cliente@naveca.local` / `cliente123`.

## Painel administrativo (/admin)

- **Peças e produtos** e **Pendências**: lista com busca, departamento e situação (filtros na URL),
  nota do cadastro e o que falta em cada peça. "Baixar em planilha" exporta o que está filtrado;
  a planilha pode ser editada e reimportada.
- **Importação**: arraste a planilha (.xlsx ou .csv) → prévia com o que será inserido, atualizado,
  ignorado ou tem erro → "Gravar no catálogo". Nada é gravado antes de confirmar. A página do lote
  se atualiza sozinha enquanto grava. Planilha repetida pede confirmação.
- **Relatórios de busca**: mais buscados e buscas sem resultado em 7, 30 ou 90 dias.

## Testes

**Unidade** (`npm test`, Vitest): regras sem tela em `src/lib/*.test.ts`. Inclui quantidade
fracionada, R$ e unidades, conversor de pressão e bitola, filtros na URL, mensagem do WhatsApp e
vencimento do login. Rodam em menos de 1 segundo, sem backend.

**Navegador** (`npm run test:e2e`, Playwright, pasta `e2e/`): percorrem a loja e o painel de verdade.

```bash
cd ../backend && make up && make seed   # backend com os dados de exemplo
cd ../frontend && npm run test:e2e      # faz o build e sobe o Next sozinho (ou usa o que já estiver na porta 3000)
```

- Rodam no computador e no celular (Pixel 7). Usam o Google Chrome instalado; sem ele:
  `npx playwright install chromium && PW_BUNDLED=1 npm run test:e2e`.
- `a11y.spec.ts` varre as páginas com o axe (WCAG 2.1 AA) e falha se alguma rolar para o lado.
- `admin.spec.ts` importa `backend/amostras/planilha_baguncada.xlsx` e grava no banco de
  desenvolvimento (os dados são os mesmos da amostra, então repetir não muda nada).
- Contra outro endereço (ex.: o container): `E2E_BASE_URL=http://localhost:3000 npm run test:e2e`.
- Em caso de falha, o rastro fica em `test-results/` (`npx playwright show-trace <arquivo>`).

## Docker

`Dockerfile` gera a imagem de produção (Next em modo `standalone`, cerca de 230 MB, roda sem root).
Para subir junto com o backend, use o `docker-compose.yml` da raiz do projeto (veja o README de lá).

- `NEXT_PUBLIC_WHATSAPP_NUMBER` é argumento de build (vai para o navegador).
- `API_URL` e `COOKIE_SECURE` são lidos ao rodar; a mesma imagem serve para qualquer ambiente.

## Design

As cores, fontes, tamanhos de texto, raios e espaçamentos vêm do protótipo
(`../NavecaHidro/stitch_.../code.html`) e estão em `src/app/globals.css`.

Use as **cores semânticas**, que trocam sozinhas no modo escuro:
`bg-surface`, `bg-surface-container-low`, `text-on-surface`, `text-on-surface-variant`,
`bg-primary` + `text-on-primary`, `bg-secondary` + `text-on-secondary`, `border-outline-variant`...
Sempre combine um fundo com o seu par `on-*`.

Tipografia: `font-headline text-headline-md`, `font-body text-body-md`, `font-label text-label-lg`,
`font-mono text-mono-sm`. Espaçamentos: `p-gutter-md`, `gap-gutter-sm`, `px-page-margin`.
Ícones: `<Icon name="search" />` (Material Symbols).

## Atenção: Next.js 16

Esta versão tem mudanças importantes (veja `AGENTS.md`):
- Com `cacheComponents`, qualquer componente que leia `cookies()`, `searchParams` ou dados sem cache
  precisa estar dentro de `<Suspense>`.
- O antigo `middleware.ts` agora se chama `proxy.ts`.
- A documentação da versão instalada está em `node_modules/next/dist/docs/`.

## Estrutura

```
e2e/                   testes no navegador (Playwright)
src/
  proxy.ts             protege /admin e limpa login vencido
  app/
    admin/             painel (só administrador): peças, pendências, importacao/ (envio, histórico, [id] prévia do lote), relatorios
    (loja)/            páginas da loja: catálogo (/), produto/[slug], comparar, carrinho, login, nao-achou
    api/backend/       proxy para o FastAPI
    globals.css        tokens do design
  components/
    layout/            Header, Footer, busca, tema claro/escuro, botão do WhatsApp, providers
    catalog/           card, filtros, ordenação, paginação
    product/           ficha técnica e comparador
    cart/              gaveta, página do carrinho, quantidade, envio pelo WhatsApp
    admin/             menu, números do painel, tabela de peças, envio de planilha, gravação do lote
    account/           login, menu da conta, seletor de preço
    ui/                componentes básicos (Icon, ScrollArea...)
  lib/
    api/               clientes e tipos da API
    auth.ts            sessão (usuário logado, perfil, seletor de preço)
    auth-actions.ts    login, sair e seletor de preço (Server Actions)
    admin.ts           dados do painel no servidor (resumo, paginação)
    admin-labels.ts    nomes em português de situação, status do lote e ação
    stores/cart.ts     carrinho e opções do pedido (salvos no navegador; preço sempre relido da API)
    stores/compare.ts  peças marcadas para comparar
    whatsapp.ts        texto do pedido enviado ao WhatsApp da loja
    quantity.ts        regras de quantidade (peça fracionada, mínimo)
    units.ts           conversor de pressão e bitola
    format.ts          R$, quantidades e unidades
    env.ts             variáveis de ambiente
```
