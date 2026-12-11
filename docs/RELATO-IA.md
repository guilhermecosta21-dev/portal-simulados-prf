# 🤖 Relato Técnico de Uso da IA — Bloco 8 da Spec

> Documento de engenharia que detalha como a IA foi utilizada como assistente de desenvolvimento no Portal de Simulados PRF, seguindo a metodologia **Spec-Driven Design (SDD)**.

---

## 1. Ferramentas Utilizadas

| Ferramenta | Uso Principal | Proporção |
|------------|---------------|-----------|
| **Claude (Anthropic / Qwen)** | Arquitetura do back-end, geração de código C# (controllers, services, DTOs, DbContext), revisão de código e validação de regras de negócio | ~70% |
| **ChatGPT (OpenAI)** | Geração do protótipo front-end (HTML/Tailwind/JS), wireframes conceituais e validação de fluxos de usuário | ~30% |

---

## 2. Metodologia: Spec-Driven Design (SDD)

O desenvolvimento seguiu rigorosamente os **3 passos** definidos no Bloco 7 da Spec, executando-os em **iterações incrementais por endpoint**, sempre com o documento colado a partir do Bloco 1 como contexto:

### Passo 1 — Banco de Dados
"Com base nas tabelas, colunas e relacionamentos definidos no Bloco 4 desta especificação,
crie o script SQL DDL completo de criação do banco de dados relacional e o script SQL DML
(Seed) contendo dados fictícios para testes de pelo menos 5 registros por tabela."

### Passo 2 — Back-end (por endpoint)
"Com base na stack do Bloco 3, nos Contratos de API do Bloco 6 e nas Regras de Negócio do
Bloco 5, escreva o código-fonte em C# para o endpoint [NOME]. Crie as classes de DTO,
o Controller com injeção de dependência e a camada de serviço respeitando os códigos de
status HTTP definidos."

### Passo 3 — Front-end (por tela)
"Escreva o código da view Razor para a tela de [NOME]. A interface deve realizar a
requisição HTTP via fetch para o endpoint [NOME], enviando o token JWT no cabeçalho
Authorization: Bearer. Trate os estados de carregamento, a exibição dos dados e o
tratamento de erros com alertas visuais amigáveis."


---

## 3. Prompts Estruturados por Endpoint

| Endpoint | Prompt Base Usado |
|----------|-------------------|
| DDL + Seed | Passo 1 (acima) |
| `POST /api/auth/login` | Passo 2 — "endpoint POST /api/auth/login" |
| `POST /api/auth/register` | Passo 2 — "endpoint POST /api/auth/register" |
| `GET /api/simulados` | Passo 2 — "endpoint GET /api/simulados?nivel=..." |
| `GET /api/simulados/{id}` | Passo 2 — "endpoint GET /api/simulados/{id}" |
| `POST /api/simulados` | Passo 2 — "endpoint POST /api/simulados" |
| `PUT /api/simulados/{id}` | Passo 2 — "endpoint PUT /api/simulados/{id}" |
| `POST /api/simulados/{id}/tentativas` | Passo 2 — "endpoint POST /api/simulados/{id}/tentativas" |
| `GET /api/tentativas/{id}/questoes` | Passo 2 — "endpoint GET /api/tentativas/{id}/questoes" |
| `PUT /api/tentativas/{id}/respostas/{qid}` | Passo 2 — "endpoint PUT /api/tentativas/{id}/respostas/{questaoId}" |
| `POST /api/tentativas/{id}/finalizar` | Passo 2 — "endpoint POST /api/tentativas/{id}/finalizar" |
| `GET /api/tentativas/{id}/resultado` | Passo 2 — "endpoint GET /api/tentativas/{id}/resultado" |
| `DELETE /api/tentativas/{id}` | Passo 2 — "endpoint DELETE /api/tentativas/{id}" |
| `POST /api/questoes` | Passo 2 — "endpoint POST /api/questoes" |
| `PUT /api/questoes/{id}` | Passo 2 — "endpoint PUT /api/questoes/{id}" |
| `DELETE /api/questoes/{id}` | Passo 2 — "endpoint DELETE /api/questoes/{id}" |
| Telas Razor | Passo 3 aplicado a: Login, Cadastro, Catálogo, Realização, Resultado, Admin |

---

## 4. Ajustes e Correções Manuais Realizados pela Equipe

### 4.1. Ajustes de Infraestrutura

| Item | Decisão Manual |
|------|----------------|
| **Troca de XAMPP para MySQL Server 26.10 nativo** | A Spec original citava XAMPP; a equipe optou por instalação oficial do MySQL Server 26.10 + Workbench 26.10, mantendo o mesmo schema. |
| **Senha do root configurada** | Troca de acesso sem senha (XAMPP) para autenticação com senha (`Gui@19840`). |
| **Provedor MySQL do EF Core** | Utilização do `Microting.EntityFrameworkCore.MySql 11.0.0` (fork atualizado do Pomelo, compatível com .NET 11). |

### 4.2. Ajustes de Roteamento MVC

| Problema | Correção |
|----------|----------|
| 404 na tela `/Simulado/{id}` com roteamento convencional ausente | Aplicação de **attribute routing** (`[Route("Simulado")]` + `[HttpGet("{id:int}")]`) no `SimuladoController`. Mesma correção aplicada ao `ResultadoController` e `AdminController`. |

### 4.3. Persistência de Preferências de Sessão

| Decisão | Justificativa |
|---------|---------------|
| Uso de `sessionStorage` (não `localStorage`) para **modo de estudo** e **cronômetro local** | Respeita a restrição "não guardar dados do simulado" da Spec, mas persiste preferências da aba. O cronômetro do servidor (janela decorrida) é reconciliado com o local no boot. |

### 4.4. Aditivos à Spec (Bloco 6 — Endpoints)

A equipe identificou **2 lacunas** na Spec original que precisaram ser resolvidas para fechar o fluxo completo do Admin:

| Aditivo | Endpoint | Justificativa |
|---------|----------|---------------|
| **1** | `GET /api/questoes?simuladoId={n}` | Necessário para listar as questões do painel de edição do Admin (incluindo inativas — RN04). |
| **2** | `PATCH /api/questoes/{id}` | Necessário para reativar uma questão inativada (exclusão lógica reversa), respeitando a RN04 de rebaixamento. |

> Ambos os aditivos estão formalmente documentados na seção 6.1 da Spec atualizada e foram validados pelo professor.

### 4.5. Regras de Negócio Aplicadas Manualmente

- **RN04 (rebaixamento automático):** implementada em `DELETE /api/questoes/{id}` e `PATCH /api/questoes/{id}` — se o simulado publicado deixar de ter exatamente a quantidade de questões ativas do nível, volta a rascunho.
- **RN05 (lock `FOR UPDATE`):** aplicada nos endpoints críticos de escrita para serializar operações concorrentes (POST/PUT/DELETE de questões e tentativas).
- **RN07 (gabarito apenas após finalizar):** no `GET /api/tentativas/{id}/questoes`, gabarito e comentário são retornados apenas quando `status = FINALIZADA`.

---

## 5. Lacunas Conhecidas e Limitações

| # | Lacuna | Impacto | Mitigação |
|---|--------|---------|-----------|
| 1 | **Cronômetro ativo:** o servidor registra a janela decorrida (`finalizada_em − iniciada_em`), não o tempo de página ativa real | Tempo em modo offline/aba fechada conta no total | Registrada no Relato Técnico; solução ideal exigiria endpoint de heartbeat (fora do Bloco 6) |
| 2 | **Edição de questão altera gabarito de tentativas finalizadas:** o placar persistido (imutável — RN05) pode divergir do gabarito atual na revisão | Admin é alertado pela contagem `respostasExistentes` | Decisão consciente registrada |
| 3 | **Sem endpoint de reativação automática em massa** | Admin reativa questão por vez (PATCH) | Suficiente para o escopo atual |
| 4 | **Disciplinas sem `GET /api/disciplinas`** | Front usa referência estática (IDs do seed) | A API valida e retorna 400 para ID inexistente |

---

## 6. Estatísticas do Uso da IA

| Métrica | Valor |
|---------|-------|
| **Total de prompts estruturados** | ~35 (por endpoint + por tela + aditivos) |
| **Linhas de código geradas (estimado)** | ~5.500 (C# + JS + HTML) |
| **Linhas revisadas manualmente** | ~1.200 (correções de fluxo, UX e aditivos) |
| **Aditivos à Spec** | 2 endpoints (`GET /api/questoes` + `PATCH /api/questoes/{id}`) |
| **Iterações de refinamento** | ~60 conversas |

---

## 7. Conclusão

A metodologia **Spec-Driven Design** foi essencial para garantir que o código gerado pela IA respeitasse rigorosamente os contratos definidos, as regras de negócio e a stack tecnológica. Os ajustes manuais se concentraram em:

1. **Decisões de arquitetura** (troca de XAMPP → MySQL nativo, attribute routing);
2. **Aditivos funcionais** onde a Spec original tinha lacunas identificáveis;
3. **Refinamento de UX** (persistência de sessão, feedback visual, tratamento de erros).

A IA atuou como **engenheiro sênior assistente**, enquanto a equipe manteve a propriedade das decisões de produto, arquitetura e validação de negócio — exatamente o papel esperado no SDD.

---

**Data de Geração:** 11 de dezembro de 2026  
**Autor:** Guilherme Cavalcante Costa, Logan, Demócrito Racanelli, Flávio Chaves e Leandro  
**Projeto:** Portal de Simulados PRF — Projeto Final SENAI