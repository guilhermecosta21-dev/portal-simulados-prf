# Cenários de Aceitação — Portal de Simulados PRF

**Projeto:** Portal de Simulados PRF  
**Versão:** 1.0  
**Data:** 09/12/2026

Este documento reúne os cenários de aceitação dos cinco requisitos funcionais do sistema. Os cenários seguem o padrão **Dado / Quando / Então** e complementam os registros de execução armazenados nas respectivas pastas `RF01` a `RF05`.

---

## RF01 — Cadastro e autenticação

### Cenário 1: Login com credenciais válidas

**Dado** que existe um usuário cadastrado com e-mail e senha válidos,

**Quando** o usuário envia uma solicitação de login com essas credenciais,

**Então** o sistema deve retornar HTTP 200, gerar um token de autenticação e apresentar os dados básicos do usuário.

### Cenário 2: Login com senha incorreta

**Dado** que existe um usuário cadastrado,

**Quando** ele tenta entrar utilizando uma senha incorreta,

**Então** o sistema deve retornar HTTP 401 e informar que as credenciais são inválidas.

### Cenário 3: Cadastro com e-mail já existente

**Dado** que já existe uma conta cadastrada com determinado endereço de e-mail,

**Quando** uma nova solicitação de cadastro utiliza esse mesmo endereço,

**Então** o sistema deve impedir o cadastro e retornar HTTP 409, informando que o e-mail já está cadastrado.

---

## RF02 — Catálogo de simulados

### Cenário 1: Listar simulados disponíveis

**Dado** que existem simulados publicados no sistema e o aluno está autenticado,

**Quando** ele solicita a listagem de simulados,

**Então** o sistema deve retornar HTTP 200 e apresentar os simulados publicados disponíveis.

### Cenário 2: Filtrar simulados por dificuldade

**Dado** que existem simulados publicados de diferentes níveis de dificuldade,

**Quando** o aluno solicita a listagem informando um nível específico,

**Então** o sistema deve retornar HTTP 200 e apresentar somente os simulados correspondentes ao filtro solicitado.

### Cenário 3: Acessar catálogo sem autenticação

**Dado** que uma pessoa não possui um token de autenticação válido,

**Quando** ela tenta acessar a listagem de simulados,

**Então** o sistema deve negar o acesso e retornar HTTP 401.

---

## RF03 — Realização de simulados

### Cenário 1: Responder uma questão

Dado que o aluno possui uma tentativa em andamento,

Quando ele envia uma resposta para determinada questão,

Então o sistema deve salvar a resposta, retornar HTTP 200 e atualizar a quantidade de questões respondidas e em branco.

### 

Cenário 2: Retomar tentativa em andamento

Dado que o aluno possui uma tentativa com status EM_ANDAMENTO,

Quando ele solicita novamente o início daquele simulado,

Então o sistema deve retornar HTTP 200 com a tentativa existente, preservando as respostas registradas e o tempo já utilizado.

### Cenário 3: Alterar resposta de tentativa finalizada

**Dado** que o aluno possui uma tentativa já finalizada,

**Quando** ele tenta alterar uma resposta dessa tentativa,

**Então** o sistema deve impedir a alteração e retornar HTTP 409.

---

## RF04 — Resultados e desempenho

### Cenário 1: Calcular nota líquida

**Dado** que o aluno finalizou um simulado contendo respostas corretas, incorretas e em branco,

**Quando** ele solicita o resultado da tentativa,

**Então** o sistema deve apresentar os totais de acertos, erros e questões em branco, calcular a nota líquida considerando +1 para acertos, -1 para erros e 0 para questões em branco, e apresentar o aproveitamento.

### Cenário 2: Consultar desempenho por disciplina

**Dado** que o aluno finalizou um simulado com questões de diferentes disciplinas,

**Quando** ele solicita o resultado detalhado,

**Então** o sistema deve apresentar o desempenho separado por disciplina, incluindo totais de questões, acertos, erros, questões em branco, nota líquida, aproveitamento e classificação.

### Cenário 3: Consultar tentativa de outro usuário

**Dado** que existe uma tentativa pertencente a outro aluno,

**Quando** um aluno tenta consultar essa tentativa sem possuir permissão administrativa,

**Então** o sistema deve negar o acesso e retornar HTTP 403.

---

## RF05 — Gestão administrativa

### Cenário 1: Cadastrar questão

**Dado** que um usuário autenticado possui perfil de administrador e existe um simulado disponível para edição,

**Quando** ele envia os dados válidos de uma nova questão,

**Então** o sistema deve cadastrar a questão e retornar HTTP 201 com os dados registrados.

### Cenário 2: Acessar gestão sem permissão

**Dado** que um usuário está autenticado com perfil de aluno,

**Quando** ele tenta executar uma operação administrativa,

**Então** o sistema deve negar a operação e retornar HTTP 403.

### Cenário 3: Inativar questão já utilizada

**Dado** que existe uma questão que já foi utilizada em uma tentativa,

**Quando** o administrador solicita sua exclusão,

**Então** o sistema deve realizar a inativação lógica da questão, retornar HTTP 204 e preservar o histórico de respostas já registrado.

---

## Observações

- Os cenários descrevem os comportamentos esperados do sistema.
- Os registros de execução e as respostas HTTP observadas estão documentados separadamente nas pastas `RF01`, `RF02`, `RF03`, `RF04` e `RF05`.
- A existência de um cenário documentado não significa, por si só, que todos os testes automatizados foram implementados.
- Os resultados apresentados nos arquivos de execução devem ser utilizados como evidências dos testes realizados.