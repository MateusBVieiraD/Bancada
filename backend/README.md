# Backend do Bancada

O ambiente de desenvolvimento usa Python 3.15, conforme o arquivo `.python-version`.

Na pasta `backend`, copie o arquivo de exemplo e inicie o PostgreSQL de desenvolvimento com o Docker:

```bash
cp .env.example .env
docker compose up -d
docker compose exec postgres pg_isready -U bancada -d bancada
```

Quando o PostgreSQL aceitar conexões, instale as dependências e aplique as migrações:

```bash
uv sync --locked
uv run alembic upgrade head
uv run alembic current
```

O backend e o Alembic usam `DATABASE_URL`. Se já houver um PostgreSQL local, configure a URL para o banco de desenvolvimento existente.

Para rodar os testes dos modelos no macOS, execute na pasta `backend`:

```bash
PYTHONPATH=src uv run --locked python -m unittest discover -s tests -v
```

`PYTHONPATH=src` permite importar o código do projeto diretamente, mesmo quando o Python ignora o arquivo de instalação editável marcado como oculto.
