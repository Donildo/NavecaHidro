# Naveca · Backend do Catálogo

API do catálogo online da Naveca Elétrica e Hidráulica.
Python 3.12 · FastAPI · PostgreSQL 16 · SQLAlchemy 2 · Alembic · Celery + Redis · pandas.

Arquitetura: **monolito modular em camadas** (router → service → banco), com
**fila de tarefas** para o **pipeline ETL** de importação de planilhas.

## Rodar localmente

Requisitos: Docker com Docker Compose.

```bash
cd backend
cp .env.example .env        # só na primeira vez
make up                     # sobe banco, Redis, API e worker
make seed                   # usuários de teste + 12 produtos do protótipo
```

Abra **http://localhost:8000/docs**: é a documentação interativa (Swagger).
Dá para testar todos os endpoints por ali.

Para usar as rotas de admin no Swagger, clique em **Authorize** e entre com:

| Perfil | E-mail | Senha | O que vê |
|---|---|---|---|
| Admin | admin@naveca.local | admin123 | tudo, inclusive /admin |
| Vendedor | vendedor@naveca.local | vendedor123 | preço CNPJ, desconto máx. 8% |
| Revenda CNPJ | revenda@naveca.local | revenda123 | preço público + CNPJ |
| Cliente | cliente@naveca.local | cliente123 | preço público |
| (sem login) | | | preço público (ou oculto, com `PUBLIC_PRICES_VISIBLE=false`) |

> Esses usuários e senhas são **só para desenvolvimento**.

Portas usadas: API `8000`, Postgres `5440`, Redis `6390`.

## Importar a sua planilha

1. Copie o arquivo para `backend/amostras/` (CSV, XLSX, XLS ou ODS).
2. Veja a prévia sem gravar nada:
   ```bash
   make previa ARQ=amostras/minha_planilha.xlsx
   make previa ARQ=amostras/minha_planilha.xlsx ABA="Produtos"   # se tiver várias abas
   ```
3. Se estiver certo, grave:
   ```bash
   make importar ARQ=amostras/minha_planilha.xlsx
   ```

Também dá para fazer pela API (é o que a tela de admin vai usar):
`POST /admin/imports` (envia e devolve a prévia) → `GET /admin/imports/{id}/rows?action=erro`
→ `POST /admin/imports/{id}/commit` → `GET /admin/imports/{id}/errors.xlsx`.

### O que a importação faz sozinha

- Acha a linha do cabeçalho, mesmo com título ou linhas em branco antes dela.
- Reconhece colunas por nomes comuns: `CÓD`, `DESCRIÇÃO`, `VL VENDA`, `SALDO`, `UND`, `GRUPO`...
  e também pelos nomes dos atributos técnicos (`Diâmetro nominal`, `Tensão nominal`, `Bitola`...).
- Converte `R$ 1.234,56`, `pç`/`und`/`metro`, `1/2 pol` → `1/2"`, `2,5mm2` → `2,5 mm²`.
- Valida o dígito do EAN, SKU repetido, preço inválido, unidade desconhecida.
- Quando não há coluna de departamento, deduz Hidráulica/Elétrica pelo nome da peça.
- Atualiza só as colunas presentes: uma planilha com `SKU;Preço público` muda só o preço.
- Grava tudo ou nada: se uma linha falhar na gravação, o lote inteiro é desfeito.
- Bloqueia o reenvio de um arquivo idêntico já importado (use `force=true` para repetir).

Modelo de planilha: `GET /admin/imports/template.csv`. Exemplos em `amostras/`.

**Se a sua planilha usar nomes de coluna que o sistema não reconhece**, crie um perfil:

```http
PUT /admin/import-profiles/minha-planilha
{
  "column_map": {"REFERÊNCIA LOJA": "sku", "NOME DO ITEM": "name", "BITOLA MM": "attr:bitola"},
  "defaults":   {"sale_unit": "UN"}
}
```
e importe com `--perfil minha-planilha` (ou `profile=minha-planilha` na API).
Os campos aceitos estão em `GET /admin/imports/fields`.

## Endpoints principais

| Rota | Para quê |
|---|---|
| `GET /catalog/products?q=&department=&category=&attr.diametro=&in_stock=&sort=` | listagem com busca e filtros técnicos |
| `GET /catalog/products/{slug}` | ficha técnica (fora de linha → 301 para o substituto) |
| `GET /catalog/filters` | filtros técnicos montados pelos atributos cadastrados |
| `GET /catalog/suggest?q=` | autocompletar da busca |
| `GET /catalog/compare?ids=1,2,3` | comparador lado a lado (RF21) |
| `POST /cart/quote` | preço, estoque, subtotais e avisos do carrinho para o perfil de quem está vendo (não grava nada) |
| `POST /auth/login` · `GET /auth/me` | login JWT. Depois de 5 senhas erradas seguidas o e-mail fica bloqueado por 15 min (429) |
| `GET /admin/products?q=&department=&status=&only_pending=` | todas as peças, com nota de cadastro e o que falta (RF23) |
| `GET /admin/summary` | números do painel: ativas por departamento, pendentes, fora de linha, buscas sem resultado, último lote |
| `GET /admin/products/export.csv` | planilha (`;`, abre no Excel) com os mesmos filtros da lista; dá para editar e reimportar |
| `GET /admin/reports/searches?days=30` | mais buscados e buscas sem resultado, com totais do período (RF24) |
| `/admin/imports/*` · `/admin/import-profiles/*` | importação em massa (RF12) |

### Preço por perfil

- Visitante: preço público (ou nenhum, com `PUBLIC_PRICES_VISIBLE=false`).
- Revenda CNPJ aprovada, vendedor e administrador: preço público e CNPJ.
- O header `X-Price-View: publico` faz quem vê CNPJ receber só o público (seletor do site,
  vendedor no balcão). Ele nunca dá acesso ao preço CNPJ a quem não tem.
- Token vencido ou inválido vale como visitante nas rotas públicas; as rotas que exigem login
  respondem 401.

## Desenvolvimento

```bash
python3 -m venv .venv && .venv/bin/pip install -e ".[dev]"
make test        # 56 testes, usam o banco naveca_test
make lint
make migracao MSG="descrição"   # depois de alterar app/models
```

Rodar a API fora do Docker (com o banco e o Redis do compose no ar):
```bash
.venv/bin/uvicorn app.main:app --reload
.venv/bin/celery -A app.worker worker --loglevel=info     # em outro terminal
```
Com `TASKS_EAGER=true` no `.env`, a importação roda dentro da API e o worker não é necessário.

## Estrutura

```
app/
  core/        config, banco, segurança (JWT/argon2), dependências
  models/      tabelas (catálogo, usuários, importação, logs de busca)
  schemas/     contratos de entrada/saída da API (Pydantic)
  modules/
    catalog/   listagem, ficha, filtros, sugestão, texto de busca, completude
    pricing/   regra única de preço por perfil
    search/    log de buscas
    auth/      login
    admin/     lista admin, pendências, relatórios
    imports/   readers → mapping → normalizers → pipeline (analisar/gravar) → tasks
  cli.py       comandos: seed, importar, criar-admin
  worker.py    Celery
alembic/       migrações
amostras/      planilhas de exemplo
tests/
```

## Próximos módulos (ainda não implementados)

Orçamentos, Modo Balcão e Pastas por Obra (RF18/19/22) · "Não achou?" com foto (RF20) ·
kits e acessórios (RF14/16/17) · upload de fotos e PDFs (S3) · conector do ERP.
