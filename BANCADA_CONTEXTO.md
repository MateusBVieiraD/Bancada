# Bancada — contexto para continuar em outra máquina

Atualizado em **11/11/2026**. Este documento registra o estado do projeto, as decisões tomadas e os passos para reproduzir o ambiente. Use-o como ponto de partida em uma nova conversa e confira o repositório antes de alterar código.

## 1. Ponto de retomada

- Repositório GitHub: `https://github.com/MateusBVieiraD/Bancada.git`.
- Referência local verificada: branch `main`, commit `af4eba8` (`Adiciona modelos, migrações e testes do backend`). A referência local `origin/main` aponta para o mesmo commit.
- O backend tem configuração de banco, modelos SQLAlchemy, migrações Alembic até `0006` e dois testes de modelos. O `main.py` e os arquivos em `api/v1/routes/` ainda estão vazios. A API do produto ainda precisa ser implementada.
- O mobile é um projeto Expo inicial com Expo Router, com rotas em `mobile/src/app/`. O painel React separado ainda precisa ser criado.
- O HTML original do Claude, `Design (2).html`, foi fornecido como referência visual e estava em Downloads. Transfira-o separadamente se quiser consultá-lo na outra máquina. A cópia `Bancada - Layout atualizado.html` foi gerada por um engano de interpretação e aparece como arquivo local não rastreado. Use o **original** como referência.
- Este Markdown foi criado após o commit acima. Para levá-lo à outra máquina, copie o arquivo ou inclua-o em um commit próprio.

## 2. Produto e escopo

O Bancada é um sistema para assistências técnicas de celulares, desktops e notebooks. O fluxo principal cobre cadastro do cliente, registro do equipamento, abertura e acompanhamento da ordem de serviço (OS), diagnóstico, orçamento, execução e entrega.

A arquitetura é um monólito modular FastAPI com PostgreSQL. O aplicativo mobile em React Native/Expo é voltado à equipe. O painel web em React é voltado à gestão. A primeira versão prevê uma página pública de aprovação de orçamento por link seguro. Um portal completo do cliente fica fora desse escopo.

Duas decisões sobre a interface para quando as telas forem implementadas:

- Nos detalhes da OS, mostrar as fotos em um carrossel. O modelo de anexos guarda os metadados necessários. Upload, armazenamento, leitura autorizada e interface ainda precisam ser implementados.
- No orçamento, o botão **Falar com a assistência** abre o WhatsApp da assistência. O telefone comercial e o fluxo de abertura do link ainda precisam ser definidos no app. O modelo atual de empresa ainda não tem esse campo.

Para uma demonstração mobile, o fluxo planejado inclui login simulado, Início, Ordens, Clientes e Perfil. Ordens deve permitir listar, filtrar, abrir, consultar e atualizar uma OS. Estoque e financeiro estão fora da primeira entrega mobile.

## 3. Preparar o projeto na outra máquina

Se ainda não tiver uma cópia, clone o repositório com uma conta que tenha acesso:

```bash
git clone https://github.com/MateusBVieiraD/Bancada.git
cd Bancada
git log -1 --oneline
```

Se já tiver um clone, confira `git status --short --branch` e, estando na `main` e com o trabalho local salvo, rode `git pull --ff-only origin main`. A referência `af4eba8` indica o mínimo esperado neste documento. Um commit posterior pode conter mais trabalho.

O clone traz os arquivos versionados. Recrie na outra máquina a `.venv`, o `node_modules` e o `.env`. O volume PostgreSQL também é local. Se houver dados de desenvolvimento que você queira levar, transfira-os por backup e restauração do PostgreSQL. As migrações recriam a estrutura das tabelas.

### Backend e testes

O projeto usa **Python 3.15**. O arquivo `backend/.python-version` seleciona `3.15`, e `pyproject.toml` declara `requires-python = ">=3.15"`. Use uma distribuição estável dessa série. O Mac foi validado com **3.15.2**. No Windows, use o Git Bash para os comandos deste documento. Um `uv` antigo pode conhecer só versões alfa da série. Atualize o próprio `uv` pelo gerenciador com que o instalou ou aponte-o explicitamente para um Python 3.15 estável já instalado.

Na raiz do clone, com Git e `uv` disponíveis:

```bash
cd backend
uv python install 3.15
uv sync --locked
uv run --locked python --version
PYTHONPATH=src uv run --locked python -m unittest discover -s tests -v
```

Em PowerShell, use `$env:PYTHONPATH = "src"` antes de `uv run --locked python -m unittest discover -s tests -v`, dentro de `backend`.

`uv sync --locked` instala as versões registradas em `backend/uv.lock`. Entre as dependências estão FastAPI, Uvicorn, SQLAlchemy, Alembic, psycopg com binários, Pydantic Settings e pwdlib com Argon2. O resultado verificado foi **2 testes executados, OK**. Eles usam SQLite em memória com chaves estrangeiras habilitadas. Você pode rodá-los antes de ligar o Docker.

Problemas que já apareceram no Mac:

- **PyYAML, Cython e `unknown slot ID 84`**. A versão antiga do `uv` baixou Python `3.15.0a8`. PyYAML falhou ao compilar e SQLAlchemy também falhou ao importar uma extensão nesse interpretador. Com Python 3.15.2, as dependências do lockfile instalaram e os testes passaram. Preserve a escolha de Python 3.15 do projeto.
- **`ModuleNotFoundError: No module named 'bancada'`**. No Mac, o arquivo `bancada.pth` da instalação editável ficou marcado como oculto, e o Python o ignorou. A alteração local com `chflags nohidden` funcionou temporariamente, mas a marcação voltou. O comando documentado usa `PYTHONPATH=src` para importar o código diretamente. Execute-o dentro de `backend`.

### PostgreSQL de desenvolvimento

Com Docker e Docker Compose disponíveis e o Docker iniciado, rode em `backend`. Copie o exemplo apenas se ainda não tiver um `.env`.

```bash
test -f .env || cp .env.example .env
docker compose up -d
docker compose exec postgres pg_isready -U bancada -d bancada
uv run --locked alembic upgrade head
uv run --locked alembic current
uv run --locked alembic check
```

O Compose usa PostgreSQL 18, expõe `127.0.0.1:5432` e guarda os dados em um volume nomeado. Os valores em `.env.example` servem para desenvolvimento local. O `.env` real é ignorado pelo Git. Se a porta já estiver em uso, configure o Compose e a `DATABASE_URL` para apontarem para a porta correta, ou use um banco local existente. Confira a URL antes de aplicar a migração. O comando `alembic current` deve mostrar `0006 (head)` para o commit de referência.

No Mac, confirmei as migrações em um PostgreSQL 18 temporário. A aplicação ao banco de desenvolvimento permanente ainda não foi verificada. Se quiser inspecionar o SQL sem conexão ao banco, execute `uv run --locked alembic upgrade head --sql`.

### Mobile

Na raiz do clone, abra a pasta `mobile` em outro terminal:

```bash
cd mobile
npm ci
npm start
```

O `package-lock.json` está versionado. O `package.json` declara Expo SDK 58, React Native 0.88.1, React 19.3 e Expo Router. Já houve uma execução bem-sucedida no Expo Go na máquina Windows. A instalação e a execução mobile na máquina de destino ainda precisam ser verificadas.

Leia `mobile/AGENTS.md` antes de alterar telas ou dependências. O arquivo indica a documentação correspondente ao SDK, recomenda `npx expo install` para pacotes do Expo e pede lint e verificação de tipos. As rotas ficam em `src/app/`, e componentes e hooks ficam fora desse diretório.

## 4. Estrutura do backend

| Caminho relativo a `backend/` | Responsabilidade |
|---|---|
| `src/bancada/core/config.py` | Carrega `DATABASE_URL` e o `.env` a partir do diretório de execução |
| `src/bancada/database/base.py` | Define a `DeclarativeBase` e reúne as tabelas em `Base.metadata` |
| `src/bancada/database/session.py` | Configura a engine com `pool_pre_ping` e a fábrica `SessionLocal` |
| `src/bancada/core/dependencies.py` | Fornece `get_db()` e fecha a sessão ao final do uso |
| `src/bancada/models/` | Contém as entidades persistidas e suas restrições |
| `src/bancada/schemas/` | Local dos contratos Pydantic da API a implementar |
| `src/bancada/modules/` | Local das regras de negócio |
| `src/bancada/api/v1/routes/` | Local das rotas HTTP |
| `migrations/` | Configuração e histórico do Alembic |
| `tests/test_service_order_models.py` | Testes do versionamento do orçamento e do isolamento entre assistências |

A sessão aberta por `get_db()` não faz commit automaticamente. O fluxo que altera dados precisa definir onde começa e termina a transação, especialmente quando a mesma ação grava uma OS e seu histórico.

## 5. Modelos e decisões do banco

A alteração de maior impacto em relação à especificação inicial é que **cada usuário pertence a exatamente uma empresa**. A relação é 1:N. A FK obrigatória está em `users.company_id`. O modelo intermediário `CompanyUser` foi descartado por decisão do projeto.

| Modelo | O que guarda e quais regras aplica |
|---|---|
| `Company` | Nome, status ativo, datas e contador de OS da assistência. Nomes podem se repetir. |
| `User` | Empresa, nome, e-mail, hash da senha, status ativo, papel e privilégio de administrador da plataforma. `Company.users` e `User.company` são relacionamentos ORM. |
| `Customer` | Cliente de uma assistência. Nome obrigatório, telefone e e-mail opcionais. |
| `Device` | Equipamento de um cliente da mesma assistência. Categoria em texto obrigatório. Marca, modelo e número de série são opcionais. |
| `ServiceOrder` | UUID, número por empresa, cliente, equipamento, problema relatado, status e datas. O status inicial é `OPEN`. Um equipamento pode aparecer em OS diferentes. |
| `ServiceOrderHistory` | Status anterior e novo, data, OS e autor opcional. A abertura pode ser registrada como `None → OPEN`. Mudanças que repetem o status são rejeitadas. |
| `Diagnostic` | Uma OS pode ter vários diagnósticos, com texto, autor e data. O autor pertence à mesma empresa da OS. |
| `Budget` | Um orçamento por OS. |
| `BudgetVersion` | Número positivo, único por orçamento, autor, observações e data. Uma revisão do orçamento deve gerar uma nova versão no serviço. |
| `BudgetItem` | Item de uma versão com posição, descrição, quantidade positiva e preço unitário não negativo. O preço usa `Decimal` com `Numeric(12, 2)`. |
| `BudgetApproval` | Registro de link para uma versão. Tem digest único do token, decisão opcional, data da decisão e campos opcionais para expiração e revogação. O índice único parcial permite vários links emitidos e uma única decisão por versão. |
| `Attachment` | OS, autor do upload, chave de armazenamento única, nome, tipo e tamanho positivo. Os bytes do arquivo ficam a cargo da camada de armazenamento. |
| `Notification` | Destinatário, título, corpo, data, OS opcional e `read_at`. |

Pontos para observar no código:

- **`User.__table_args__`** contém o índice único sobre `lower(email)`. `Ana@exemplo.com` e `ana@exemplo.com` são duplicados em toda a plataforma. O login futuro deve usar a mesma lógica de comparação. `role` aceita `admin`, `technician` ou `attendant`. `is_platform_admin` é separado e começa falso. A FK para empresa se aplica também a essa conta na modelagem atual.
- **Chaves estrangeiras compostas** mantêm os vínculos consistentes entre empresas. Em `devices`, o par `(company_id, customer_id)` aponta para um cliente da empresa. Na OS, o trio `(company_id, customer_id, device_id)` precisa bater com a linha em `devices`. Uma chave única composta na tabela referenciada permite esse vínculo. Nas futuras consultas da API, continue filtrando pela empresa do usuário autenticado.
- **Numeração da OS**. A migração `0004` inicializa `companies.last_service_order_number` com o maior número já existente por empresa. Um gatilho de inserção incrementa o contador quando `number` está ausente. Duas inserções simultâneas da mesma assistência são serializadas pela atualização do contador. O número manual é aceito se for positivo e estiver livre. Se superar o contador, a próxima numeração automática parte dele. O campo manual e o tratamento do erro na interface ainda precisam ser implementados.
- **Status da OS**. Os valores definidos são `OPEN`, `DIAGNOSIS`, `AWAITING_APPROVAL`, `AWAITING_PARTS`, `IN_PROGRESS`, `READY`, `AWAITING_PICKUP`, `DELIVERED` e `CANCELLED`. As transições permitidas e as permissões por papel ainda precisam ser discutidas.

## 6. Migrações e validação

| Revisão | Efeito |
|---|---|
| `0001` | Cria `companies` e `users`, a FK de usuário, os índices e a restrição de papel |
| `0002` | Cria `customers` e `devices` com vínculo por empresa |
| `0003` | Cria `service_orders` com vínculo ao equipamento do cliente e número único por empresa |
| `0004` | Inicializa o contador de cada empresa e cria a função e o gatilho de numeração |
| `0005` | Cria o histórico de status e as restrições compostas para OS e autor |
| `0006` | Cria diagnósticos, orçamento, versões, itens, aprovações, anexos e notificações |

O modelo descreve a tabela no Python. A migração descreve a mudança que o Alembic vai executar no PostgreSQL. O Alembic registra em `alembic_version` até onde o banco foi atualizado. Para uma mudança futura de esquema, crie uma nova revisão ligada à anterior. Revise o SQL gerado, especialmente para gatilhos e restrições, e teste a aplicação em um banco de desenvolvimento ou temporário. Um downgrade que remove tabelas também remove os dados nelas.

O teste do orçamento grava um item a R$ 99,90 na versão 1, outro a R$ 120,00 na versão 2 e confirma que a decisão continua ligada à versão 1. Testa também a rejeição de decisões duplicadas, tokens duplicados e vínculos entre empresas. O segundo teste cobre diagnóstico, anexo e notificação, incluindo tentativas de usar uma OS ou um funcionário de outra empresa. Em verificações anteriores no PostgreSQL temporário, testei aplicação, reversão e reaplicação das migrações e duas criações de OS simultâneas.

## 7. Próximo trabalho no código

1. Confirme o clone, o ambiente Python, os testes e a revisão do banco com os comandos acima.
2. Estruture a aplicação FastAPI em `main.py` e uma rota de saúde. Isso dá um ponto de entrada para testar o servidor enquanto os módulos de negócio são implementados.
3. Implemente a base de autenticação e de escopo por empresa antes de expor operações internas. O plano definido usa Argon2, JWT HS256 com segredo de ambiente, access token de 15 minutos e refresh token de 7 dias com rotação, revogação e proteção contra reutilização. A infraestrutura de tokens ainda precisa ser criada. Verifique o estado ativo da conta e da empresa e obtenha a empresa da identidade autenticada. A matriz de permissões precisa ser alinhada.
4. Implemente o fluxo da OS com contratos Pydantic e serviços. A abertura deve criar a OS e o registro inicial de histórico na mesma transação. Uma mudança de status deve gravar o status anterior e novo na mesma transação que atualiza a OS. Combine as transições antes de codificar a política. Inclua cenários de concorrência, número manual duplicado e usuário tentando acessar outra empresa.
5. No orçamento, defina a criação de versões sem sobrescrever versões anteriores, a emissão de links e a validação atômica da decisão. Os campos de expiração e revogação existem, mas os prazos e regras de uso precisam ser definidos. Implemente autorização de anexos e o fluxo de notificações antes de conectar as telas.

O modo de trabalho combinado é avançar em etapas pequenas e explicar os pontos importantes do código. Mateus quer participar da implementação. Em cada etapa, indique um trecho ou comando que ele possa executar e explique o que observar. Ao relatar mudanças, destaque decisões como `__table_args__`, chaves compostas, transações e índices, e diga como foram testadas.
