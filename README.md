# 🚔 Portal de Simulados PRF — Agente Administrativo

> Plataforma preparatória para o concurso da **Polícia Rodoviária Federal (PRF)** — cargo de Agente Administrativo, banca **Cebraspe**. Treine no padrão real da prova: julgamento Certo/Errado, com erro anulando um acerto, em volume e dificuldade progressivos.

![Badge .NET 11](https://img.shields.io/badge/.NET-11.0-512BD4)
![Badge MySQL](https://img.shields.io/badge/MySQL-26.10-4479A1)
![Badge JWT](https://img.shields.io/badge/Auth-JWT%20Bearer-000000)
![Badge License](https://img.shields.io/badge/License-MIT-green)

---

## 🎯 Visão Geral

Candidatos ao concurso da PRF têm dificuldade de treinar no padrão real da banca Cebraspe: questões de julgamento Certo/Errado onde o erro anula um acerto, em volumes de 30, 50, 80 ou 120 questões e em dificuldades progressivas.

O **Portal de Simulados PRF** resolve esse problema oferecendo:

- ✅ **5 simulados** organizados por nível (Fácil → Médio → Difícil → Extremo)
- ✅ **Salvamento automático** de cada resposta no servidor (MySQL)
- ✅ **Modo Prova Real** (sem gabarito) e **Modo Estudo** (com comentário imediato)
- ✅ **Boletim Oficial** com nota líquida Cebraspe e diagnóstico por disciplina
- ✅ **Retomada** da tentativa em andamento (mesmo fechando o navegador)
- ✅ **Painel Admin** para gestão completa de simulados e banco de questões

---

## 🛠️ Stack Tecnológica

| Camada | Tecnologia |
|---|---|
| **Back-end** | ASP.NET Core MVC (.NET 11) com C# |
| **Front-end** | Razor Views + HTML5 + CSS3 + JavaScript puro + Tailwind CSS |
| **Gráficos** | Chart.js (tela de Resultado e Diagnóstico) |
| **Banco de Dados** | MySQL Server 26.10 + Workbench 26.10 |
| **ORM** | Entity Framework Core (Microting.EntityFrameworkCore.MySql 11.0.0) |
| **Autenticação** | JWT Bearer + BCrypt (hash de senhas) |

---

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
├── database/
│   ├── der.png            # Diagrama Entidade-Relacionamento
│   ├── 01_ddl.sql            # Script de criação do banco
│   └── 02_dml.sql           # Dados fictícios de teste
├── docs/
│   └── wireframes/
│       ├── WF01.png
│       ├── WF02.png
│       ├── WF03.png
│       ├── WF04.png
│       ├── WF05.png
│       ├── spec.docx
│       ├── relato-ia.md
        └── video-demonstração.mp4
├── PortalSimuladosPrf/    # Projeto ASP.NET Core MVC
│   ├── Controllers/
│   │   ├── Api/           # Controllers de API REST
│   │   └── [MVC].cs       # Controllers de Views Razor
│   ├── Contracts/         # DTOs de entrada/saída
│   ├── Data/              # DbContext + entidades
│   ├── Models/
│   ├── Services/          # Camada de serviço (lógica de negócio)
│   ├── Views/             # Telas Razor
│   └── wwwroot/
│       └── js/            # JavaScript das telas
└── README.md
```
```

---

## 🚀 Como Rodar Localmente

### Pré-requisitos

- [.NET 11 SDK](https://dotnet.microsoft.com/download/dotnet/11.0)
- [MySQL Server 26.10](https://dev.mysql.com/downloads/installer/) (sem XAMPP)
- [MySQL Workbench 26.10](https://dev.mysql.com/downloads/workbench/)

### 1. Clonar o repositório

```bash
git clone https://github.com/guilhermecosta21-dev/portal-simulados-prf.git
cd portal-simulados-prf