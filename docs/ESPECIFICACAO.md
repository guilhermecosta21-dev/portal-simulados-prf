# ESPECIFICAÇÃO TÉCNICA
## Portal de Simulados PRF

**Projeto:** Portal de Simulados PRF – Agente Administrativo (Cebraspe)  
**Instituição:** SENAI – Serviço Nacional de Aprendizagem Industrial  
**Versão:** 0.2 – Revisada com base na implementação  
**Data:** 09/12/2026

---

## 1. Visão geral

O Portal de Simulados PRF é uma aplicação web desenvolvida para auxiliar candidatos que estão se preparando para concursos da Polícia Rodoviária Federal (PRF).

A plataforma permite que os usuários acessem simulados, respondam questões no formato Certo ou Errado, acompanhem seus resultados e analisem seu desempenho.

O sistema também possui funcionalidades administrativas para o gerenciamento de simulados e questões.

## 2. Problema identificado

Candidatos que se preparam para concursos precisam praticar questões, organizar seus estudos e acompanhar sua evolução.

A ausência de uma plataforma centralizada pode dificultar esse processo, tornando mais trabalhoso o acesso aos simulados e a análise dos resultados.

## 3. Objetivo do sistema

Desenvolver uma plataforma web que centralize a realização de simulados, o gerenciamento de questões e o acompanhamento do desempenho dos usuários.

## 4. Tecnologias utilizadas

- **Backend:** C# e ASP.NET Core.
- **Frontend:** HTML, CSS, JavaScript e Razor Views.
- **Banco de dados:** MySQL.
- **Persistência:** Entity Framework Core.
- **Autenticação:** JWT (JSON Web Token).
- **Segurança de senhas:** BCrypt.
- **Controle de versão:** Git e GitHub.

## 5. Requisitos funcionais

### RF01 — Cadastro e autenticação

O sistema deve permitir que usuários criem contas e realizem login utilizando e-mail e senha.

O cadastro público cria usuários com perfil Aluno. A autenticação gera um token JWT para acesso aos recursos protegidos.

### RF02 — Catálogo de simulados

O sistema deve disponibilizar um catálogo de simulados publicados.

O aluno pode consultar os simulados, filtrar por nível e visualizar seu estado de progresso, como não iniciado, em andamento ou concluído.

### RF03 — Realização de simulados

O sistema deve permitir que os alunos iniciem simulados, respondam questões, alterem respostas enquanto a tentativa estiver em andamento e retomem uma tentativa existente.

Também deve permitir reiniciar uma tentativa em andamento, mediante confirmação na interface.

### RF04 — Resultados e desempenho

O sistema deve calcular e apresentar os resultados das tentativas finalizadas.

O resultado inclui acertos, erros, questões em branco, nota líquida, aproveitamento percentual e diagnóstico de desempenho por disciplina.

### RF05 — Gestão administrativa

O sistema deve permitir que administradores cadastrem e editem simulados e questões, além de publicar, despublicar e inativar questões.

As operações administrativas devem ser restritas ao perfil Admin.

## 6. Regras de negócio

### RN01 — Cadastro e segurança

- O e-mail deve ser único.
- O nome deve possuir no máximo 100 caracteres.
- O e-mail deve possuir no máximo 150 caracteres e apresentar formato válido.
- A senha deve possuir pelo menos 8 caracteres, uma letra maiúscula e um número.
- As senhas devem ser armazenadas utilizando hash BCrypt.
- O login deve validar a senha informada contra o hash armazenado.

### RN02 — Perfis de usuário e permissões

O sistema possui dois perfis:

- **Aluno:** pode consultar simulados publicados, realizar tentativas e consultar seus próprios resultados.
- **Admin:** possui acesso às operações administrativas e pode consultar recursos de outros usuários.

O cadastro público cria sempre um usuário com perfil Aluno.

### RN03 — Correção e aproveitamento

O sistema utiliza o critério de pontuação Cebraspe:

- Resposta correta: +1 ponto.
- Resposta incorreta: -1 ponto.
- Questão em branco: 0 ponto.

A nota líquida é calculada pela fórmula:

**Nota líquida = Acertos - Erros**

O aproveitamento percentual é calculado por:

**Aproveitamento = máximo entre 0 e (Nota líquida / Total de questões × 100)**

O resultado percentual é arredondado para o inteiro mais próximo.

### RN04 — Níveis, publicação e questões

Cada nível possui uma quantidade fixa de questões:

| Nível | Quantidade |
|---|---:|
| Fácil | 30 |
| Médio | 50 |
| Difícil | 80 |
| Extremo | 120 |

- Um simulado recém-cadastrado começa como rascunho.
- A quantidade de questões é definida automaticamente conforme o nível.
- Um simulado só pode ser publicado quando possuir exatamente a quantidade exigida de questões ativas.
- Questões são cadastradas como ativas.
- A exclusão de questões é lógica, por meio da alteração do campo `ativo`.
- Se um simulado publicado deixar de possuir a quantidade exigida de questões ativas, ele retorna automaticamente ao estado de rascunho.
- O histórico de respostas de questões inativadas deve ser preservado.

### RN05 — Ciclo de vida das tentativas

- Cada aluno pode possuir no máximo uma tentativa em andamento para o mesmo simulado.
- Ao solicitar novamente o início de um simulado com tentativa em andamento, o sistema deve retomar a tentativa existente.
- As respostas registradas devem ser preservadas durante a retomada.
- O sistema deve permitir uma nova tentativa após a finalização da anterior.
- Reiniciar uma tentativa em andamento apaga suas respostas e remove a tentativa para que outra possa ser iniciada.
- Uma tentativa finalizada não pode ser reiniciada nem receber novas respostas.
- Os resultados das tentativas finalizadas devem ser preservados.

### RN06 — Classificação de desempenho

O aproveitamento percentual determina a classificação:

| Aproveitamento | Classificação |
|---|---|
| 70% ou mais | MELHOR |
| De 50% até 69% | PRECISA_MELHORAR |
| Abaixo de 50% | RUIM |

A classificação é calculada tanto para o resultado geral quanto para o diagnóstico por disciplina.

### RN07 — Segurança e acesso aos dados

- Os endpoints protegidos exigem autenticação por token JWT.
- Somente administradores podem executar operações de gestão.
- Alunos só podem consultar, alterar, finalizar ou reiniciar suas próprias tentativas.
- Administradores possuem permissão de acesso às tentativas de outros usuários.
- O gabarito e o comentário não devem ser apresentados durante a prova normal.
- No modo de estudo, o sistema pode retornar o gabarito e o comentário ao salvar uma resposta.
- Após a finalização, o gabarito e os comentários ficam disponíveis na revisão da tentativa.

## 7. Modelo de dados

O banco de dados utiliza seis entidades principais:

| Entidade | Responsabilidade |
|---|---|
| Usuario | Armazena dados de usuários, credenciais e perfil. |
| Disciplina | Representa as disciplinas do conteúdo programático. |
| Simulado | Armazena título, descrição, nível e estado de publicação. |
| Questao | Armazena enunciado, gabarito, comentário e estado de atividade. |
| Tentativa | Registra a realização de um simulado por um usuário. |
| Resposta | Armazena a resposta marcada para cada questão de uma tentativa. |

### Relacionamentos principais

- Um usuário pode possuir várias tentativas.
- Um simulado pode possuir várias questões.
- Uma disciplina pode estar relacionada a várias questões.
- Um simulado pode possuir várias tentativas.
- Uma tentativa pode possuir várias respostas.
- Uma questão pode aparecer em respostas de diferentes tentativas.

As relações e respectivas chaves estrangeiras serão representadas no Diagrama Entidade-Relacionamento (DER).

## 8. Contratos da API

A API utiliza comunicação HTTP com dados em formato JSON.

Os endpoints protegidos utilizam autenticação Bearer JWT.

### 8.1 Autenticação — RF01

| Método | Endpoint | Finalidade |
|---|---|---|
| POST | `/api/auth/register` | Cadastrar aluno. |
| POST | `/api/auth/login` | Autenticar usuário e gerar JWT. |

### 8.2 Simulados — RF02 e RF05

| Método | Endpoint | Finalidade |
|---|---|---|
| GET | `/api/simulados` | Listar simulados publicados, com filtro opcional por nível. |
| GET | `/api/simulados/{id}` | Consultar detalhes de um simulado. |
| POST | `/api/simulados/{id}/tentativas` | Iniciar ou retomar tentativa. |
| POST | `/api/simulados` | Cadastrar simulado como rascunho (Admin). |
| PUT | `/api/simulados/{id}` | Editar dados e publicar ou despublicar (Admin). |

### 8.3 Tentativas e resultados — RF03 e RF04

| Método | Endpoint | Finalidade |
|---|---|---|
| GET | `/api/tentativas/{id}/questoes` | Consultar questões e respostas da tentativa. |
| PUT | `/api/tentativas/{id}/respostas/{questaoId}` | Salvar ou alterar resposta. |
| DELETE | `/api/tentativas/{id}` | Reiniciar tentativa em andamento. |
| POST | `/api/tentativas/{id}/finalizar` | Finalizar tentativa e calcular pontuação. |
| GET | `/api/tentativas/{id}/resultado` | Consultar boletim e diagnóstico de desempenho. |

### 8.4 Gestão de questões — RF05

| Método | Endpoint | Finalidade |
|---|---|---|
| POST | `/api/questoes` | Cadastrar questão (Admin). |
| PUT | `/api/questoes/{id}` | Editar questão (Admin). |
| DELETE | `/api/questoes/{id}` | Inativar questão (Admin). |

## 9. Critérios gerais de aceitação

O sistema será considerado funcional quando:

- O usuário conseguir realizar cadastro e login.
- O sistema impedir o cadastro de e-mails duplicados.
- O aluno conseguir consultar simulados publicados.
- O aluno conseguir iniciar, responder, retomar e finalizar simulados.
- O sistema calcular corretamente acertos, erros, questões em branco e nota líquida.
- O aluno conseguir consultar o resultado e o diagnóstico por disciplina.
- O administrador conseguir cadastrar e editar simulados e questões.
- O sistema impedir a publicação de simulados com quantidade incorreta de questões ativas.
- O sistema respeitar as permissões de acesso de cada perfil.

## 10. Documentação complementar

Os seguintes materiais complementam esta especificação:

- `DER.png`: Diagrama Entidade-Relacionamento do banco de dados.
- `wireframes/`: representações visuais das principais telas.
- `RELATO-IA.md`: registro da utilização de inteligência artificial durante o desenvolvimento.

## 11. Observações técnicas

- O banco de dados é criado e estruturado pelo script SQL localizado em `database/01_ddl.sql`.
- Os dados iniciais são inseridos pelo script `database/02_dml.sql`.
- O projeto utiliza mapeamento explícito das entidades por meio do Entity Framework Core.
- O sistema não utiliza migrations para criação automática do banco de dados.
- As regras de negócio são implementadas principalmente na camada de serviços.

**Atenção:** os usuários de demonstração inseridos pelo seed possuem valores provisórios no campo `senha_hash`. Para autenticação real, é necessário substituir esses valores por hashes BCrypt válidos.

## 12. Histórico de versões

| Versão | Data | Descrição |
|---|---|---|
| 0.1 | 09/12/2026 | Criação inicial da especificação técnica. |
| 0.2 | 09/12/2026 | Revisão das regras de negócio, modelo de dados e contratos da API com base na implementação existente. |