# Bancada — contexto para continuar em outra máquina

Atualizado em **11/11/2026**. Este documento registra o estado do projeto, as decisões tomadas e os passos para reproduzir o ambiente. Use-o como ponto de partida em uma nova conversa e confira o repositório antes de alterar código.

## 1. Ponto de retomada

- Repositório GitHub: `https://github.com/MateusBVieiraD/Bancada.git`.
- Referência local verificada em 11/11/2026: branch `main`, commit `361c338` (`Criação das APIs de empresas e usuarios`), alinhada com a referência local de `origin/main`. As APIs de empresas e usuários e as migrações até `0009` estão versionadas. A API de clientes, a revisão do modelo e dos dados de teste, o protótipo refinado e esta atualização de contexto estão no trabalho local.
- O backend tem configuração de banco, modelos SQLAlchemy, migrações Alembic até `0009` e três testes automatizados. O FastAPI em `main.py` monta as rotas de empresas, usuários e clientes em `/api/v1`. Equipamentos, ordens de serviço e os demais módulos operacionais têm modelos persistidos e aguardam serviços e rotas.
- O mobile é um projeto Expo inicial com Expo Router, com rotas em `mobile/src/app/`. O painel React separado ainda precisa ser criado.
- A comparação do protótipo está em [Bancada - Layout atualizado.html](<Bancada - Layout atualizado.html>) (antes) e [Bancada - Protótipo refinado.html](<Bancada - Protótipo refinado.html>) (depois, cópia local ainda não versionada). O refinamento usa a referência visual `DESIGN.md` enviada por Mateus, com superfícies claras, azul nas ações e estados discretos. Preserva a tipografia condensada, as etiquetas recortadas de OS e as 21 pranchas com seus scripts. A galeria reúne painel web, aplicativo e orçamento do cliente. O dashboard refinado foi conferido no Chrome e o HTML de origem foi preservado byte a byte. O export original do Claude, `Design (2).html`, estava em Downloads.
- O [guia técnico em PDF](output/pdf/Bancada_Guia_Tecnico.pdf) descreve os módulos e inclui uma página final de execução local. Inclua-o no commit se quiser disponibilizá-lo no GitHub.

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

Se já tiver um clone, confira `git status --short --branch` e, estando na `main` e com o trabalho local salvo, rode `git pull --ff-only origin main`. Depois de publicar as alterações, confirme que o clone contém as rotas de usuários e que `uv run --locked alembic heads` lista `0009`.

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

No Windows de Mateus, foram confirmados Git, Python 3.15.2, `uv`, Node.js, npm e Docker Desktop com motor Linux no contexto `desktop-linux`. Se `docker version` mostrar apenas `Client` e erro de conexão, abra o Docker Desktop e aguarde a seção `Server` aparecer. O `PYTHONPATH=src` inclui `backend/src` na busca de módulos do Python. Em PowerShell, a configuração vale para o terminal atual e seus processos filhos.

`uv sync --locked` instala as versões registradas em `backend/uv.lock`. Entre as dependências estão FastAPI, Uvicorn, SQLAlchemy, Alembic, psycopg com binários, Pydantic Settings e pwdlib com Argon2. O resultado verificado foi **3 testes executados, OK**. Eles usam SQLite em memória com chaves estrangeiras habilitadas. Você pode rodá-los antes de ligar o Docker.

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

O Compose usa PostgreSQL 18, expõe `127.0.0.1:5432` e guarda os dados em um volume nomeado. Os valores em `.env.example` servem para desenvolvimento local. O `.env` real é ignorado pelo Git. Se a porta já estiver em uso, configure o Compose e a `DATABASE_URL` para apontarem para a porta correta, ou use um banco local existente. Confira a URL antes de aplicar a migração. O comando `alembic current` deve mostrar `0009 (head)` para o código documentado.

No Mac, confirmei as migrações em um PostgreSQL 18 temporário. A aplicação ao banco de desenvolvimento permanente ainda não foi verificada. Se quiser inspecionar o SQL sem conexão ao banco, execute `uv run --locked alembic upgrade head --sql`.

### API e convites

Com o banco em execução e as migrações aplicadas, rode em `backend`:

```bash
PYTHONPATH=src uv run --locked uvicorn bancada.main:app --reload
```

Abra [Swagger local](http://127.0.0.1:8000/docs). Cadastre a empresa e seu primeiro administrador em `POST /api/v1/companies/register`. Use **Authorize** com as credenciais criadas para testar a gestão da própria empresa e da equipe.

Em **Username**, use o e-mail enviado em `admin.email`, com a senha de `admin.password`. A conta criada tem papel `admin` na empresa. O privilégio de plataforma é um campo separado, `users.is_platform_admin`, que começa falso. O Swagger permite testar sem instalação adicional. Para usar o Postman Web com `localhost`, instale e selecione o Postman Desktop Agent.

No PowerShell, dentro de `backend`, abra o PostgreSQL com `docker compose exec postgres psql -U bancada -d bancada`. Use `SELECT id, name, email, company_id, role, is_platform_admin FROM users;` para conferir as contas e `\q` para sair. Mateus informou que a base ainda não tinha cadastros de usuário e dispensou a limpeza. Nenhum dado foi apagado nessa sessão.

Para enviar convites, configure `SMTP_HOST`, `SMTP_PORT` e `SMTP_SENDER` no `.env`. Configure `SMTP_USERNAME` e `SMTP_PASSWORD` se o servidor exigir autenticação. O transporte usa STARTTLS e a porta padrão é 587. As verificações de convite usaram envio simulado.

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
| `src/bancada/core/config.py` | Carrega `DATABASE_URL` e a configuração SMTP a partir do `.env` |
| `src/bancada/database/base.py` | Define a `DeclarativeBase` e reúne as tabelas em `Base.metadata` |
| `src/bancada/database/session.py` | Configura a engine com `pool_pre_ping` e a fábrica `SessionLocal` |
| `src/bancada/core/dependencies.py` | Fornece a sessão, autentica por HTTP Basic com UTF-8 e verifica o privilégio de plataforma |
| `src/bancada/models/` | Contém as entidades persistidas e suas restrições |
| `src/bancada/schemas/` | Contratos Pydantic de empresas, usuários, aceite de convite e clientes |
| `src/bancada/modules/` | Local das regras de negócio |
| `src/bancada/api/v1/routes/` | Local das rotas HTTP |
| `migrations/` | Configuração e histórico do Alembic |
| `tests/test_service_order_models.py` | Testes do orçamento versionado, do isolamento e da exclusão de uma empresa |

A sessão aberta por `get_db()` não faz commit automaticamente. O fluxo que altera dados precisa definir onde começa e termina a transação, especialmente quando a mesma ação grava uma OS e seu histórico.

## 5. Modelos e decisões do banco

A alteração de maior impacto em relação à especificação inicial é que **cada usuário pertence a exatamente uma empresa**. A relação é 1:N. A FK obrigatória está em `users.company_id`. O modelo intermediário `CompanyUser` foi descartado por decisão do projeto.

| Modelo | O que guarda e quais regras aplica |
|---|---|
| `Company` | Nome, e-mail de contato obrigatório, status ativo, datas e contador de OS. O contato pode ser igual ao e-mail do administrador. |
| `User` | Empresa, nome, e-mail, hash da senha, status, papel e privilégio de plataforma. Para convite pendente, guarda digest e validade, e a senha fica nula. `Company.users` e `User.company` são relacionamentos ORM. |
| `Customer` | Cliente de uma assistência. A API exige nome, telefone e e-mail. O modelo ORM agora declara telefone e e-mail obrigatórios. As colunas no PostgreSQL migrado até `0009` ainda aceitam `NULL`. |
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
| `0007` | Adiciona o e-mail de contato da empresa |
| `0008` | Torna o e-mail obrigatório e preenche registros antigos usando o e-mail de um administrador quando disponível |
| `0009` | Adiciona digest, validade e restrições de convite de primeiro acesso |

O modelo descreve a tabela no Python. A migração descreve a mudança que o Alembic vai executar no PostgreSQL. O Alembic registra em `alembic_version` até onde o banco foi atualizado. Para uma mudança futura de esquema, crie uma nova revisão ligada à anterior. Revise o SQL gerado, especialmente para gatilhos e restrições, e teste a aplicação em um banco de desenvolvimento ou temporário. Um downgrade que remove tabelas também remove os dados nelas.

O teste do orçamento confirma que preços e decisão ficam ligados à versão correspondente e rejeita decisões duplicadas, tokens duplicados e vínculos entre empresas. Outro teste verifica diagnóstico, anexo e notificação. O teste de exclusão cria registros em duas empresas e confirma que só a escolhida é apagada. Em verificações separadas no PostgreSQL temporário, foram testados a numeração concorrente da OS, o cadastro transacional, as operações de equipe, a migração `0009` e o aceite concorrente de um convite.

Os três testes existentes passaram no Windows após preencher telefone e e-mail no cliente fictício criado em `create_order`. A alteração foi nos dados de preparação, com as verificações originais preservadas. A implementação inicial de clientes foi validada chamando as funções das rotas em PostgreSQL, em um esquema de teste revertido ao final. A verificação cobriu CRUD, usuário técnico, isolamento entre empresas e conflito de chave estrangeira na exclusão. Depois de tornar os contatos obrigatórios e incluir a regra de telefone, nove exemplos foram validados diretamente em `CustomerWrite`. Falta repetir o fluxo HTTP completo no Swagger com o contrato final.

## 7. Contratos da API implementados

| Método e rota | Regra |
|---|---|
| `POST /api/v1/companies/register` | Público. Cria empresa e primeiro administrador na mesma transação. Aceita o mesmo e-mail nos dois registros. |
| `GET /api/v1/companies` | Administrador da plataforma. Lista empresas ativas com `limit` e `offset`. |
| `PUT /api/v1/companies/edit/{company_id}` | Administrador da própria empresa ativa. Atualiza nome e e-mail obrigatório. |
| `DELETE /api/v1/companies/delete/{company_id}` | Administrador da própria empresa. Exclui registros dependentes e empresa na mesma transação, retorna `204`. |
| `GET /api/v1/users` | Administrador de empresa ativa. Lista a própria equipe, incluindo contas pendentes ou desativadas. |
| `POST /api/v1/users/register` | Administrador da própria empresa. Recebe `name`, `email` e `role`, cria conta pendente e envia o token por e-mail. |
| `PUT /api/v1/users/edit/{user_id}` | Administrador da própria empresa. Atualiza nome, e-mail e papel. Uma mudança no e-mail pendente revoga o convite anterior. |
| `DELETE /api/v1/users/delete/{user_id}` | Administrador da própria empresa. Desativa a conta e revoga o convite, preservando a autoria de registros. |
| `POST /api/v1/users/{user_id}/invitations/resend` | Administrador da própria empresa. Substitui o token de uma conta que ainda não definiu senha. |
| `POST /api/v1/users/invitations/accept` | Destinatário do convite. Recebe `token` e `password`, consome o convite e ativa a conta em uma operação. |
| `POST /api/v1/customers/register` | Qualquer usuário autenticado. Cria cliente na própria empresa e retorna `201`. |
| `GET /api/v1/customers` | Lista clientes da própria empresa por nome e ID, com `limit` de 1 a 100 (padrão 50) e `offset` a partir de 0. |
| `PUT /api/v1/customers/edit/{customer_id}` | Substitui nome, telefone e e-mail do cliente da própria empresa. Retorna `404` para ID inexistente ou de outra empresa. |
| `DELETE /api/v1/customers/delete/{customer_id}` | Exclui cliente da própria empresa e retorna `204`. Retorna `404` fora do escopo e `409` se houver equipamentos vinculados. |

As rotas de clientes usam Basic Auth, sem exigir um papel específico. O escopo vem de `user.company_id`. O corpo de cadastro e edição exige `name`, `phone` e `email`. Telefone aceita até 32 caracteres e precisa ter pelo menos 11 dígitos, com espaços, parênteses e hífens opcionais e `+` inicial permitido. Por exemplo, `(11) 98765-4321` passa e `(11) 8765-4321` recebe `422`. A validação cobre formato e quantidade de dígitos. O serviço traduz a violação de `fk_devices_company_customer` em `409`, preservando os equipamentos e o histórico de OS.

O schema de resposta `CustomerRead` também exige telefone e e-mail. Registros antigos com `NULL` podem causar falha de validação na leitura. Nenhuma migração nova foi criada nesta etapa. Se a obrigatoriedade também deve valer no PostgreSQL, confirme os dados existentes e crie uma revisão após `0009` para aplicar `NOT NULL`.

O convite usa token aleatório de 32 bytes, digest SHA-256 no banco e validade de 24 horas. O token fica fora das respostas da API. A senha usa Argon2id. O reenvio substitui o token anterior. Se o SMTP estiver sem configuração, o cadastro da equipe retorna `503` antes de criar o usuário. Se o envio falhar depois da gravação, a conta fica pendente e o administrador pode reenviar. A integração de entrega real e a interface de primeiro acesso ainda estão pendentes.

A exclusão de empresa apaga os registros do banco, inclusive os metadados de anexos. A remoção dos arquivos físicos depende da camada de armazenamento futura. Um administrador de empresa não pode remover o próprio papel de administrador nem desativar a própria conta pelas rotas de equipe.

## 8. Próximo trabalho no código

1. Revise as mudanças locais e confirme o contrato final de clientes pelo Swagger. Com um usuário autenticado, envie nome e e-mail válidos, tente um telefone de 10 dígitos e espere `422`. Repita com 11 dígitos e espere `201`. Copie o ID e teste listagem, edição e exclusão. Confira também se a obrigatoriedade de telefone e e-mail deve ser aplicada por migração.
2. Valide os fluxos no Swagger e a entrega com um servidor SMTP de desenvolvimento. A aplicação FastAPI já está montada. A rota de saúde ainda precisa ser criada.
3. Evolua a autenticação HTTP Basic para JWT HS256 com segredo de ambiente, access token de 15 minutos e refresh token de 7 dias com rotação, revogação e proteção contra reutilização. Confirmação de e-mail no cadastro público da empresa e a matriz de permissões continuam pendentes. Reuse o escopo pela empresa da identidade autenticada.
4. Implemente o fluxo da OS com contratos Pydantic e serviços. A abertura deve criar a OS e o registro inicial de histórico na mesma transação. Uma mudança de status deve gravar o status anterior e novo na mesma transação que atualiza a OS. Combine as transições antes de codificar a política. Inclua cenários de concorrência, número manual duplicado e usuário tentando acessar outra empresa.
5. No orçamento, defina a criação de versões sem sobrescrever versões anteriores, a emissão de links e a validação atômica da decisão. Os campos de expiração e revogação existem, mas os prazos e regras de uso precisam ser definidos. Implemente autorização de anexos e o fluxo de notificações antes de conectar as telas.

O modo de trabalho combinado é avançar em etapas pequenas e explicar os pontos importantes do código. Mateus quer participar da implementação. Em cada etapa, indique um trecho ou comando que ele possa executar e explique o que observar. Ao relatar mudanças, destaque decisões como `__table_args__`, chaves compostas, transações e índices, e diga como foram testadas.

Antes de pedir aprovação para um teste ou comando, mostre o comando e explique em linguagem simples o que ele faz, por que precisa de aprovação, quais dados ou serviços pode afetar, qual risco cobre, quais comportamentos ficam fora da verificação e como Mateus pode reproduzir o resultado. Se for alterar um teste existente, explique por que e qual comportamento ele continua verificando.

Para publicar as alterações deste lote, revise com `git status --short` e selecione os arquivos do backend e o `BANCADA_CONTEXTO.md`. Inclua o HTML refinado se quiser disponibilizar a comparação em outro clone. O guia técnico em PDF pode ser publicado separadamente. Confira `git diff --cached --stat` antes do commit. O `.env` e a `.venv` são locais.
