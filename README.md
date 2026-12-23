# EasyInvest

Aplicação local para acompanhar uma carteira de ações, consultar cotações da [Brapi](https://brapi.dev/) e simular o resultado de cada posição no fechamento do dia.

Crie uma conta de investimento, informe os ativos e as quantidades que você possui e acompanhe o valor da carteira. O EasyInvest registra posições e não envia ordens de compra ou venda.

[Instalação rápida](#instalação-rápida-com-docker) · [Desenvolvimento](#desenvolvimento-no-windows-com-vs-code) · [Primeiro acesso](#primeiro-acesso) · [Simulação](#estimativa-de-fechamento) · [Diagnóstico](#solução-de-problemas)

> [!WARNING]
> Projeto de estudo para uso local. Use dados fictícios. A API Java aceita chamadas diretas sem autenticação. Mantenha o banco e a API fora da internet.

## Como funciona

```mermaid
flowchart LR
    UI["React e TypeScript"] -->|Login e carteira| G["Gateway Express"]
    G -->|Sessão e acesso às contas| DB[(MySQL)]
    G -->|Requisições autorizadas| API["Java 21 e Spring Boot"]
    API -->|Spring Data JPA| DB
    API -->|Consulta de preços| B["Brapi"]
```

- **Frontend** apresenta o painel, calcula as estimativas e permite exportar a carteira em CSV.
- **Gateway** autentica o usuário, verifica o acesso às contas e encaminha as chamadas da carteira para o Java. Aplica bcrypt às senhas de novos cadastros e usa um cookie de sessão HttpOnly. Reiniciar o Gateway encerra as sessões em memória.
- **Backend** gerencia usuários, contas e posições. Consulta a Brapi via OpenFeign com a variável `TOKEN`.
- **MySQL** armazena os cadastros e vínculos entre contas e ativos.

## Qual modo usar?

| Objetivo | Pré-requisitos | Acesso pelo navegador |
| --- | --- | --- |
| Testar o sistema completo | Docker Desktop com Docker Compose e contêineres Linux | [localhost:3000](http://localhost:3000) |
| Editar o código e depurar | Docker Desktop, JDK 21, Node.js 24 com npm e VS Code | [localhost:5173](http://localhost:5173) |

Escolha um modo por vez. Ambos usam a porta 3000 e cada um tem seu próprio banco. Um cadastro feito em um modo não aparece automaticamente no outro.

Clone o repositório ou baixe o ZIP pelo botão **Code → Download ZIP** do GitHub e extraia os arquivos. Abra no VS Code a pasta que contém `compose.yaml`, `iniciar.ps1`, `backend/`, `gateway/` e `frontend/`. Essa é a raiz usada nos comandos abaixo.

## Instalação rápida com Docker

Com o Docker Desktop em execução, abra o **Prompt de Comando (CMD)** na raiz e execute os comandos abaixo.

```bat
docker compose version
powershell -NoProfile -File .\iniciar.ps1
```

Na primeira execução, o script cria o arquivo `.env` na raiz, gera uma senha para o MySQL e solicita o token da [Brapi](https://brapi.dev/). Pressione Enter para testar sem cotações. O Docker instala as dependências e compila o Java e o frontend.

Confira os serviços e aguarde o Java finalizar a inicialização.

```bat
docker compose ps -a
docker compose logs --tail 50 java web
```

Abra **[http://localhost:3000](http://localhost:3000)**. Nesse modo o Gateway entrega a interface compilada. Somente a porta 3000 é publicada no computador.

### Inicialização manual sem PowerShell

Se o Windows bloquear o script, execute no CMD da raiz.

```bat
if not exist .env copy .env.example .env
notepad .env
```

Defina `DB_PASSWORD` com uma senha local e preencha `TOKEN` para consultar cotações. Se o banco já foi inicializado, preserve a senha existente. Salve e execute:

```bat
docker compose up --build -d
```

Para incluir ou trocar o token posteriormente, edite apenas `TOKEN` no arquivo da raiz e rode `docker compose up -d`. O script só solicita o token quando cria o arquivo.

### Parar e retomar

```bat
docker compose down
docker compose up -d
```

O primeiro comando para e remove os contêineres. O segundo recria os serviços usando o volume `dados`. Evite `docker compose down -v`, pois a opção `-v` remove também o volume do banco.

## Desenvolvimento no Windows com VS Code

Se iniciou o sistema completo, rode `docker compose down` na raiz antes de continuar. Abra três terminais **CMD**, todos a partir da raiz. Execute cada comando em uma linha e deixe os servidores em execução.

### Terminal 1 — MySQL e Java

```bat
java -version
cd backend
docker compose up -d mysql
docker compose ps
docker compose logs --tail 20 mysql
```

Aguarde o MySQL indicar que está pronto para conexões. Substitua o valor de exemplo pelo token e execute no mesmo terminal.

```bat
set "TOKEN=SEU_TOKEN_BRAPI"
mvnw.cmd spring-boot:run
```

O Maven Wrapper baixa as dependências na primeira execução. O Java atende em `localhost:8080`. O comando `set` vale para esse terminal e os processos iniciados nele.

#### Alternativa para depurar o Java com F5

Com o banco iniciado, instale o **Extension Pack for Java** no VS Code. Crie `backend/.env` com uma linha `TOKEN=SEU_TOKEN_BRAPI`. Use o perfil abaixo em `.vscode/launch.json`. Se já houver perfis, acrescente apenas o objeto à lista `configurations`.

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "type": "java",
      "name": "EasyInvest Java",
      "request": "launch",
      "mainClass": "com.invest.agregadorinvestimento.AgregadorinvestimentoApplication",
      "cwd": "${workspaceFolder}/backend",
      "envFile": "${workspaceFolder}/backend/.env"
    }
  ]
}
```

Selecione **EasyInvest Java** em **Executar e Depurar** e pressione **F5**. O perfil carrega o arquivo indicado em `envFile`. O comando Maven no CMD não lê esse perfil. Inicie o Java por apenas um dos métodos para evitar conflito na porta 8080.

### Terminal 2 — Gateway

Crie ou confira `gateway/.env`. Os valores abaixo correspondem ao banco de teste definido em `backend/docker-compose.yml`.

```dotenv
DB_HOST=127.0.0.1
DB_PASSWORD=123
BACKEND=http://127.0.0.1:8080
```

A senha `123` serve apenas para esse ambiente de teste. A instalação completa com Docker usa a senha do arquivo da raiz.

```bat
cd gateway
node -v
npm -v
npm ci
npm start
```

Aguarde a mensagem `EasyInvest em http://localhost:3000`. Para verificar se o Gateway responde, use outro terminal com `curl.exe -i http://localhost:3000/auth/me`. Uma resposta HTTP 401 é esperada sem uma sessão autenticada.

### Terminal 3 — Frontend

```bat
cd frontend
npm ci
npm run dev
```

Abra **[http://localhost:5173](http://localhost:5173)**. O Vite atualiza a tela quando o código muda e encaminha as rotas `/auth` e `/v1` ao Gateway na porta 3000. O MySQL usa a porta 3306.

Para encerrar, pressione **Ctrl+C** nos terminais dos servidores ou pare a depuração. Na pasta `backend`, rode `docker compose stop mysql`.

## Primeiro acesso

1. Clique em **Criar cadastro**. Informe um nome sem `@`, e-mail fictício e uma senha de pelo menos 10 caracteres e no máximo 72 bytes.
2. Entre com o nome de usuário ou e-mail e a senha.
3. Crie uma conta de investimento com descrição, rua e número. Selecione essa conta para acompanhar a carteira.
4. Em **Ativos**, procure o código desejado, por exemplo `PETR4`. Se necessário, cadastre o código e a descrição.
5. Vincule o ativo à conta e informe a quantidade total. Se já tiver 100 ações e passar a ter 120, informe **120**. Repetir o vínculo substitui a quantidade anterior.
6. Em **Minha carteira**, atualize as cotações e confira o valor das posições. Em **Ativos → Detalhes**, abra um ativo vinculado e informe o custo médio por ação para simular o resultado.
7. Use o ícone de olho para ocultar valores ou exporte a carteira em CSV. Ao terminar, saia da sessão.

## Estimativa de fechamento

O campo **Fech. est.** simula o fechamento **do dia** usando a cotação mais recente e os extremos do pregão. O cálculo em [forecast.ts](frontend/src/forecast.ts) dá metade do peso ao preço atual e metade ao ponto médio entre a mínima e a máxima.

```text
Fechamento estimado = (2 × preço atual + mínima + máxima) / 4
Valor estimado      = fechamento estimado × quantidade
Variação projetada  = (fechamento estimado − preço atual) × quantidade
Resultado bruto     = (fechamento estimado − custo médio) × quantidade
```

Exemplo fictício com 100 ações, custo médio de R$ 36,00, cotação de R$ 40,00, mínima de R$ 36,00 e máxima de R$ 46,00.

| Indicador | Resultado |
| --- | ---: |
| Fechamento estimado por ação | R$ 40,50 |
| Valor estimado da posição | R$ 4.050,00 |
| Variação sobre a cotação atual | +R$ 50,00 |
| Resultado bruto sobre o custo | +R$ 450,00 |

A variação compara a projeção com o valor atual. O resultado bruto compara a mesma projeção com o valor investido. O custo médio fica no armazenamento da sessão da aba, separado por usuário, conta e ativo. Ao fechar a aba, pode ser necessário informá-lo novamente.

Sem cotações válidas, a simulação fica indisponível. Sem o custo de todas as posições, o lucro total fica incompleto. A fórmula não considera taxas, impostos ou dividendos. É um cenário matemático local, sem garantia de retorno ou previsão semanal.

## Testes e compilação

Depois de instalar as dependências com `npm ci` em cada pasta, execute na raiz.

```bat
cd frontend
npm test
npm run build
cd ..\gateway
npm test
```

O build verifica o TypeScript e gera `frontend/dist/index.html`. Para conferir essa versão com o Gateway local, inicie o banco, o Java e o Gateway e acesse [localhost:3000](http://localhost:3000). Abrir o HTML diretamente não inicia os serviços.

## Solução de problemas

| Sintoma | Como verificar |
| --- | --- |
| `Defina DB_PASSWORD` | Confira se o arquivo é `gateway/.env` e se o Windows não acrescentou `.txt`. Reinicie o Gateway. No Docker completo, confira o `.env` da raiz. |
| `Cannot find package 'mysql2'` | Execute `npm ci` dentro de `gateway` e depois `npm start`. |
| `No matching export` para `Projection` ou `ProjectionDetail` | No Windows, use a versão com `ProjectionPanel.tsx`. Confira se `Dialogs.tsx` e `Portfolio.tsx` importam os componentes de `./ProjectionPanel`. Mantenha os cálculos em `forecast.ts`. Reinicie o Vite. |
| Cadastro falha com o Docker ativo | No modo de desenvolvimento, o contêiner `guide-mysql` executa apenas o banco. Confira também os terminais do Java e do Gateway. No modo completo, consulte `docker compose logs --tail 80 db java web` na raiz. |
| A porta 5173 abre, mas o login falha | Confira se o Gateway responde na porta 3000 e se o Java terminou de iniciar na 8080. |
| Cotações indisponíveis | Confira o token no ambiente do Java, o código do ativo e o acesso da conta Brapi ao ativo. Reinicie o Java após alterar o token. |
| Porta em uso | Encerre a execução anterior. Para localizar o processo da porta 3000 no CMD, use `netstat -ano`. |

## Antes de publicar no GitHub

- Mantenha `.env`, `backend/.env` e `gateway/.env` fora do Git. Compartilhe somente exemplos sem credenciais pessoais.
- Confira `git status --short` e `git ls-files -- .env backend/.env gateway/.env`. O segundo comando deve retornar vazio. Se um segredo já foi publicado, substitua-o no serviço de origem.
- Preserve os arquivos `package-lock.json` para que `npm ci` instale as versões previstas. Deixe `node_modules/`, `target/` e `dist/` fora do repositório.
- Antes de qualquer implantação pública, revise a autenticação da API Java, a exposição de dados de usuários, as credenciais de teste e o armazenamento das sessões.
