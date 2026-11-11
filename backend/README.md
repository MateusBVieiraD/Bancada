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

Com as migrações aplicadas, inicie a API na pasta `backend`:

```bash
PYTHONPATH=src uv run --locked uvicorn bancada.main:app --reload
```

Abra `http://127.0.0.1:8000/docs` e use `POST /api/v1/companies/register` para cadastrar uma empresa e seu primeiro administrador:

```json
{
  "name": "Assistência Exemplo",
  "email": "ana@example.com",
  "admin": {
    "name": "Ana",
    "email": "ana@example.com",
    "password": "senha-de-teste-123"
  }
}
```

O e-mail da empresa é obrigatório no cadastro e no `PUT /api/v1/companies/edit/{company_id}`.
Ele pode ser igual ao e-mail do administrador.

O `GET /api/v1/companies` exige uma conta ativa com `is_platform_admin=true`.
Para testar no Swagger local, use **Authorize** e informe o e-mail e a senha
da conta de administrador da plataforma. A rota usa HTTP Basic enquanto o
login por JWT é preparado. Em ambiente remoto, use HTTPS.

### Convite para a equipe

Aplique a migração `0009` com `uv run --locked alembic upgrade head` e configure
`SMTP_HOST`, `SMTP_PORT` e `SMTP_SENDER` no `.env`. O servidor deve oferecer
STARTTLS. Se exigir autenticação, preencha também `SMTP_USERNAME` e `SMTP_PASSWORD`.

1. O administrador envia nome, e-mail e papel para `POST /api/v1/users/register`.
   A conta começa pendente e o código é enviado ao e-mail cadastrado.
2. O destinatário envia o código recebido no campo `token` e a senha escolhida
   no campo `password` para `POST /api/v1/users/invitations/accept`. O código
   vale por 24 horas. O sucesso retorna `204`.
3. Se o envio falhar após o cadastro ou o código expirar, o administrador pode
   usar `POST /api/v1/users/{user_id}/invitations/resend`. O reenvio invalida
   o código anterior. Alterar o e-mail de uma conta pendente também invalida
   o código anterior. Reenvie o convite para usar o endereço atualizado.
