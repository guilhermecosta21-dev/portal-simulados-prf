# Portal de Simulados PRF

Plataforma web de simulados voltada à preparação de candidatos para concursos da Polícia Rodoviária Federal (PRF), com questões no formato Certo ou Errado, acompanhamento de desempenho e gerenciamento administrativo.

O projeto foi desenvolvido como parte do projeto final do curso Técnico em Desenvolvimento de Sistemas do SENAI, utilizando práticas de desenvolvimento orientado a requisitos e Spec-Driven Design.

## Objetivo

Disponibilizar um ambiente de estudos no qual os candidatos possam realizar simulados, acompanhar seus resultados, identificar dificuldades por disciplina e revisar questões.

A plataforma também oferece recursos administrativos para gerenciamento de simulados e questões.

## Funcionalidades

O sistema está organizado em cinco requisitos funcionais:

| Código | Funcionalidade |
|---|---|
| RF01 | Cadastro e autenticação de usuários |
| RF02 | Catálogo e consulta de simulados |
| RF03 | Realização de simulados e registro de respostas |
| RF04 | Consulta de resultados e análise de desempenho |
| RF05 | Gestão administrativa de simulados e questões |

## Tecnologias utilizadas

- **C#** — linguagem principal.
- **.NET 11** — plataforma de desenvolvimento.
- **ASP.NET Core MVC** — estrutura da aplicação web e API.
- **Razor Views** — construção das páginas.
- **HTML, CSS e JavaScript** — tecnologias de interface.
- **Entity Framework Core** — acesso e mapeamento dos dados.
- **MySQL** — sistema de gerenciamento do banco de dados.
- **JWT Bearer** — autenticação baseada em tokens.
- **BCrypt.Net-Next** — hash seguro de senhas.

## Estrutura do projeto

```text
portal-simulados-prf/
│
├── database/
│   ├── 01_ddl.sql
│   ├── 02_dml.sql
│   └── DER.png
│
├── docs/
│   ├── ESPECIFICACAO.md
│   ├── RELATO-IA.md
│   └── wireframes/
│       └── WF01-Autenticacao.drawio.png
│
├── src/
│   └── PrfSimulados.Web/
│       └── PrfSimulados.Web/
│
├── tests/
│   ├── RF01/
│   ├── RF02/
│   ├── RF03/
│   ├── RF04/
│   ├── RF05/
│   └── CENARIOS-ACEITACAO.md
│
└── README.md
```
```

## Banco de dados

O banco de dados utilizado é o MySQL, com o nome:

`portal_simulados_prf`

O modelo possui seis entidades principais:

- Usuários
- Disciplinas
- Simulados
- Questões
- Tentativas
- Respostas

O diagrama entidade-relacionamento está disponível em `database/DER.png`.

### Preparação do banco

1. Inicie o serviço do MySQL.
2. Abra um cliente MySQL.
3. Execute o script `database/01_ddl.sql` para criar o banco e as tabelas.
4. Execute `database/02_dml.sql` para inserir os dados de demonstração.

**Atenção:** o script de dados contém valores ilustrativos no campo `senha_hash`. Eles não são hashes BCrypt válidos. As contas inseridas por esse script não estão prontas para autenticação. Para testar o login, utilize contas cadastradas pela aplicação ou substitua os valores por hashes BCrypt válidos.

**Importante:** o script DDL remove as tabelas existentes antes de recriá-las. Não o execute em um banco com dados que deseja preservar.

## Configuração da aplicação

Antes de iniciar o projeto, configure a conexão com o banco de dados e a chave JWT.

A aplicação utiliza as seguintes configurações:

- `ConnectionStrings:DefaultConnection`
- `Jwt:Key`
- `Jwt:Issuer`
- `Jwt:Audience`
- `Jwt:ExpiracaoMinutos`

O arquivo `appsettings.json` contém valores de configuração de desenvolvimento. Não coloque senhas reais ou chaves JWT em arquivos versionados.

Como o projeto já possui configuração de User Secrets, é possível configurar os valores localmente pelo terminal:

```powershell
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Port=3306;Database=portal_simulados_prf;User=root;Password=SUA_SENHA;"
```

Configure também uma chave JWT secreta e suficientemente longa:

```powershell
dotnet user-secrets set "Jwt:Key" "SUA_CHAVE_SECRETA_LONGA_E_ALEATORIA"
```

Substitua os valores ilustrativos pelos dados do ambiente local. Não compartilhe essas informações.

## Como executar

### Pré-requisitos

- .NET SDK 11.
- MySQL Server compatível com o esquema do projeto.
- Git.
- Editor de código, como Visual Studio ou Visual Studio Code.

### Executando a aplicação

No terminal, acesse a pasta do projeto:

```powershell
cd src/PrfSimulados.Web/PrfSimulados.Web
```

Restaure as dependências:

```powershell
dotnet restore
```

Compile o projeto:

```powershell
dotnet build
```

Execute a aplicação:

```powershell
dotnet run
```

Após a inicialização, acesse o endereço local informado pelo terminal.

## Testes de aceitação

Os cenários de aceitação estão organizados por requisito funcional na pasta `tests`.

O documento `tests/CENARIOS-ACEITACAO.md` reúne os cenários no padrão:

- Dado
- Quando
- Então

Os arquivos individuais de cada requisito registram evidências e respostas observadas durante os testes.

## Documentação complementar

- `docs/ESPECIFICACAO.md` — especificação funcional e técnica do sistema.
- `database/DER.png` — diagrama entidade-relacionamento.
- `database/01_ddl.sql` — criação da estrutura do banco.
- `database/02_dml.sql` — dados de demonstração.
- `tests/` — cenários e registros de testes de aceitação.


## Configuração da aplicação

Antes de iniciar o projeto, configure a conexão com o banco de dados e a chave JWT.

A aplicação utiliza as seguintes configurações:

- `ConnectionStrings:DefaultConnection` — conexão com o MySQL.
- `Jwt:Key` — chave secreta utilizada para assinar os tokens.
- `Jwt:Issuer` — identificador do emissor dos tokens.
- `Jwt:Audience` — público destinatário dos tokens.
- `Jwt:ExpiracaoMinutos` — tempo de validade dos tokens.

Os valores de `Jwt:Issuer`, `Jwt:Audience` e `Jwt:ExpiracaoMinutos` já possuem configurações padrão no `appsettings.json`. A chave JWT e a senha do banco devem ser configuradas no ambiente local.

### Configurando User Secrets

O projeto utiliza o recurso User Secrets do .NET para armazenar informações sensíveis fora dos arquivos versionados.

No terminal, acesse a pasta que contém o arquivo `.csproj`:

```powershell
cd src/PrfSimulados.Web/PrfSimulados.Web
```

Configure a conexão com o banco de dados, substituindo `SUA_SENHA` pela senha do MySQL:

```powershell
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Port=3306;Database=portal_simulados_prf;User=root;Password=SUA_SENHA;"
```

Configure também uma chave JWT secreta, longa e aleatória:

```powershell
dotnet user-secrets set "Jwt:Key" "SUA_CHAVE_SECRETA_LONGA_E_ALEATORIA"
```

**Importante:** substitua os valores ilustrativos pelos dados do seu ambiente. Não compartilhe nem versione senhas ou chaves secretas.


## Controle de versão

O desenvolvimento utiliza Git e GitHub para controle de versão e organização do trabalho.

As branches do projeto seguem a organização por funcionalidades e etapas de desenvolvimento.

## Projeto acadêmico

**Projeto:** Portal de Simulados PRF  
**Curso:** Técnico em Desenvolvimento de Sistemas  
**Instituição:** SENAI

Projeto desenvolvido para fins educacionais.