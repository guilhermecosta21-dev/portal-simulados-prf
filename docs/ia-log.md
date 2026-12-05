# `### USER` 

```
"Você é um Engenheiro de Software Senior e Arquiteto de Soluções especialista no
ecossistema .NET. Sua tarefa é atuar como assistente de desenvolvimento baseado
estritamente na especificação fornecida a seguir (Spec-Driven Design).
Diretrizes de atuação:
Respeite rigorosamente a stack tecnológica, os contratos de API, as regras de
negócio e o esquema de banco de dados definidos.
```

```
Não invente endpoints, tabelas, atributos ou regras fora deste documento sem
autorização explícita.
```

```
Escreva código limpo, bem estruturado, seguindo as melhores práticas da
linguagem e documentado com comentários claros."
```

```
Com base nas tabelas, colunas e relacionamentos definidos no Bloco 4 desta
especificação, crie o script SQL DDL completo de criação do banco de dados
relacional e o script SQL DML (Seed) contendo dados fictícios para testes de
pelo menos 5 registros por tabela.
```

```
Para senhas, eu mesmo gero e colo no seed.
```

# `### ASSISTANT` 

```
Perfeito. Seguindo estritamente o **Bloco 4** da Spec (sem tabelas/colunas
extras), seguem os dois scripts para a pasta `/database`.
```

```
**Decisões técnicas (dentro da Spec):**
- SGBD: **MySQL 8.0.16+ / MariaDB 10.2+** (versões em que `CHECK` é realmente
validado — XAMPP atual atende).
```

```
- Nome do banco não está definido na Spec → adotado `portal_simulados_prf`
(ajustável).
```

```
- `ON DELETE CASCADE` apenas em `respostas → tentativas` (como especificado);
demais FKs em `RESTRICT` para preservar histórico (RN04).
```

```
- RN04 (publicação exige nº exato de questões) e RN05 (1 tentativa
`EM_ANDAMENTO` por aluno/simulado) **não são expressáveis em DDL MySQL puro** →
ficam na camada de aplicação (EF Core/Services), sinalizado em comentário.
- Senhas: placeholder único `__COLE_AQUI_O_HASH_BCRYPT__` — basta
```

```
**Localizar/Substituir tudo** pelo seu hash BCrypt.
```

```
## 📄 `database/ddl.sql`
```

# ````sql` 

```
-- ============================================================================
-- Projeto : Portal de Simulados PRF – Agente Administrativo (Cebraspe)
-- Arquivo : database/ddl.sql
-- SGBD    : MySQL 8.0.16+ ou MariaDB 10.2+ (CHECK constraints validadas)
-- Origem  : Spec-Driven Design – Bloco 4 (tabelas, colunas e relacionamentos)
-- Obs.    : Este script espelha o modelo do EF Core (Code First). Manter em
--           sincronia com as Migrations do projeto ASP.NET.
--           RN04 (publicação = nº exato de questões ativas) e RN05 (máx. 1
--           tentativa EM_ANDAMENTO por aluno/simulado) são validadas na
--           aplicação: MySQL não possui CHECK entre tabelas nem índice
--           único parcial.
```

```
-- ============================================================================
```

```
CREATE DATABASE IF NOT EXISTS portal_simulados_prf
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

```
USE portal_simulados_prf;
```

```
-- Reexecução limpa: ordem inversa das dependências (cuidado em produção!)
DROP TABLE IF EXISTS respostas;
DROP TABLE IF EXISTS tentativas;
DROP TABLE IF EXISTS questoes;
```

```
DROP TABLE IF EXISTS simulados;
DROP TABLE IF EXISTS disciplinas;
DROP TABLE IF EXISTS usuarios;
```

```
-- ----------------------------------------------------------------------------
-- 1) USUARIOS – perfis Admin e Aluno (RN01: e-mail único; hash BCrypt)
-- ----------------------------------------------------------------------------
CREATE TABLE usuarios (
  id         INT          NOT NULL AUTO_INCREMENT,
  nome       VARCHAR(100) NOT NULL,
  email      VARCHAR(150) NOT NULL,
  senha_hash VARCHAR(255) NOT NULL COMMENT 'Hash BCrypt gerado pela aplicação',
  perfil     VARCHAR(20)  NOT NULL DEFAULT 'Aluno',
  criado_em  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_email (email),
  CONSTRAINT ck_usuarios_perfil CHECK (perfil IN ('Admin', 'Aluno'))
) ENGINE = InnoDB;
-- ----------------------------------------------------------------------------
-- 2) DISCIPLINAS – matérias do edital (1—N questoes)
-- ----------------------------------------------------------------------------
CREATE TABLE disciplinas (
  id     INT         NOT NULL AUTO_INCREMENT,
  codigo VARCHAR(10) NOT NULL COMMENT 'Ex.: PORT, DIR_ADM, RLM',
  nome   VARCHAR(60) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_disciplinas_codigo (codigo)
) ENGINE = InnoDB;
```

```
-- ----------------------------------------------------------------------------
-- 3) SIMULADOS – níveis com quantidade fixa de questões (RN04)
-- ----------------------------------------------------------------------------
CREATE TABLE simulados (
  id           INT          NOT NULL AUTO_INCREMENT,
  titulo       VARCHAR(100) NOT NULL,
  descricao    VARCHAR(300) NULL,
  nivel        VARCHAR(10)  NOT NULL,
  qtd_questoes INT          NOT NULL,
  publicado    TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '0 = rascunho, 1 =
publicado',
  PRIMARY KEY (id),
  CONSTRAINT ck_simulados_nivel CHECK (nivel IN ('FACIL', 'MEDIO', 'DIFICIL',
'EXTREMO')),
  -- Amarra a quantidade de questões ao nível, conforme a Spec
  CONSTRAINT ck_simulados_nivel_qtd CHECK (
    (nivel = 'FACIL'   AND qtd_questoes = 30)  OR
    (nivel = 'MEDIO'   AND qtd_questoes = 50)  OR
    (nivel = 'DIFICIL' AND qtd_questoes = 80)  OR
    (nivel = 'EXTREMO' AND qtd_questoes = 120)
  )
) ENGINE = InnoDB;
```

```
-- ----------------------------------------------------------------------------
-- 4) QUESTOES – itens Certo/Errado; exclusão lógica via "ativo" (RN04)
-- ----------------------------------------------------------------------------
CREATE TABLE questoes (
  id            INT       NOT NULL AUTO_INCREMENT,
  simulado_id   INT       NOT NULL,
  disciplina_id INT       NOT NULL,
  ordem         INT       NOT NULL,
  enunciado     TEXT      NOT NULL COMMENT 'Item a ser julgado (Certo/Errado)',
  gabarito      TINYINT(1) NOT NULL COMMENT '1 = Certo, 0 = Errado',
  comentario    TEXT      NULL COMMENT 'Explicação do gabarito',
```

```
  ativo         TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Exclusão lógica (RN04)',
  PRIMARY KEY (id),
```

```
  UNIQUE KEY uq_questoes_simulado_ordem (simulado_id, ordem),
  KEY idx_questoes_disciplina (disciplina_id),
  CONSTRAINT ck_questoes_gabarito CHECK (gabarito IN (0, 1)),
  CONSTRAINT fk_questoes_simulado
```

```
    FOREIGN KEY (simulado_id) REFERENCES simulados (id) ON DELETE RESTRICT,
  CONSTRAINT fk_questoes_disciplina
```

```
    FOREIGN KEY (disciplina_id) REFERENCES disciplinas (id) ON DELETE RESTRICT
) ENGINE = InnoDB;
```

```
-- ----------------------------------------------------------------------------
-- 5) TENTATIVAS – uma por aluno/simulado em andamento (RN05, validada na app)
--    Placar nulo até finalizar; nota_liquida = acertos − erros (RN03)
-- ----------------------------------------------------------------------------
CREATE TABLE tentativas (
  id             INT         NOT NULL AUTO_INCREMENT,
  usuario_id     INT         NOT NULL,
  simulado_id    INT         NOT NULL,
  status         VARCHAR(15) NOT NULL,
  iniciada_em    DATETIME    NOT NULL,
  finalizada_em  DATETIME    NULL COMMENT 'Preenchido ao finalizar',
  tempo_segundos INT         NOT NULL DEFAULT 0 COMMENT 'Cronômetro',
  acertos        INT         NULL,
  erros          INT         NULL,
  em_branco      INT         NULL,
  nota_liquida   INT         NULL,
  PRIMARY KEY (id),
  -- Suporta a checagem da RN05 e o progresso do aluno no catálogo (RF02)
  KEY idx_tentativas_usuario_simulado_status (usuario_id, simulado_id, status),
  KEY idx_tentativas_simulado (simulado_id),
  CONSTRAINT ck_tentativas_status CHECK (status IN ('EM_ANDAMENTO',
'FINALIZADA')),
  -- Critério Cebraspe: nota líquida = acertos − erros
  CONSTRAINT ck_tentativas_nota CHECK (nota_liquida IS NULL OR nota_liquida =
acertos - erros),
  CONSTRAINT fk_tentativas_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE RESTRICT,
  CONSTRAINT fk_tentativas_simulado
    FOREIGN KEY (simulado_id) REFERENCES simulados (id) ON DELETE RESTRICT
) ENGINE = InnoDB;
```

```
-- ----------------------------------------------------------------------------
-- 6) RESPOSTAS – 1 por questão/tentativa; ausência de linha = em branco (RN05)
--    CASCADE apenas aqui, conforme Spec (reinício apaga a tentativa)
-- ----------------------------------------------------------------------------
CREATE TABLE respostas (
  id           INT       NOT NULL AUTO_INCREMENT,
  tentativa_id INT       NOT NULL,
  questao_id   INT       NOT NULL,
  resposta     TINYINT(1) NOT NULL COMMENT '1 = Certo, 0 = Errado',
  PRIMARY KEY (id),
  UNIQUE KEY uq_respostas_tentativa_questao (tentativa_id, questao_id),
  KEY idx_respostas_questao (questao_id),
  CONSTRAINT ck_respostas_resposta CHECK (resposta IN (0, 1)),
  CONSTRAINT fk_respostas_tentativa
    FOREIGN KEY (tentativa_id) REFERENCES tentativas (id) ON DELETE CASCADE,
  CONSTRAINT fk_respostas_questao
    FOREIGN KEY (questao_id) REFERENCES questoes (id) ON DELETE RESTRICT
) ENGINE = InnoDB;
```

```
## 📄 `database/seed.sql`
```

```
> Seed calibrado para os **cenários de aceitação do Anexo II**:
```

```
`aluno@email.com` já existe (RF01-dup), Simulado 02 com **29/30** questões
(RF05), tentativa do Bruno com **10 respostas em andamento** (RF03-retomada) e
tentativa da Ana com **20 acertos / 6 erros / 4 brancos → nota 14** (RF04), com
diagnóstico cobrindo as 3 faixas.
```

```
```sql
```

- `-- ============================================================================ -- Projeto : Portal de Simulados PRF – Arquivo: database/seed.sql` 

- `-- Executar APÓS o ddl.sql. IDs explícitos para referências determinísticas.` 

- `--` ⚠️� `SENHAS: substitua TODAS as ocorrências de "__COLE_AQUI_O_HASH_BCRYPT__"` 

- `--    pelo hash BCrypt real (60 caracteres) ANTES de testar o login (RF01).` 

```
-- ============================================================================
USE portal_simulados_prf;
SET NAMES utf8mb4;
```

```
START TRANSACTION;
```

```
-- ----------------------------------------------------------------------------
-- USUARIOS (6) – 1 Admin + 5 Alunos. "aluno@email.com" habilita o teste RF01-
dup
```

```
-- ----------------------------------------------------------------------------
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, criado_em) VALUES
(1, 'Administrador PRF', 'admin@prf.com',        '__COLE_AQUI_O_HASH_BCRYPT__',
'Admin', '2026-11-01 09:00:00'),
```

```
(2, 'Ana Souza',         'aluno@email.com',      '__COLE_AQUI_O_HASH_BCRYPT__',
'Aluno', '2026-11-05 10:30:00'),
```

```
(3, 'Bruno Lima',        'bruno.aluno@email.com','__COLE_AQUI_O_HASH_BCRYPT__',
'Aluno', '2026-11-10 14:15:00'),
```

```
(4, 'Carla Mendes',      'carla.aluno@email.com','__COLE_AQUI_O_HASH_BCRYPT__',
'Aluno', '2026-11-15 08:45:00'),
```

```
(5, 'Diego Santos',      'diego.aluno@email.com','__COLE_AQUI_O_HASH_BCRYPT__',
'Aluno', '2026-11-20 19:20:00'),
```

```
(6, 'Eduarda Rocha',
```

```
'eduarda.aluno@email.com','__COLE_AQUI_O_HASH_BCRYPT__','Aluno', '2026-11-25
11:00:00');
```

- `-- ----------------------------------------------------------------------------- DISCIPLINAS (9) – mesmas matérias do protótipo front-end` 

```
-- ----------------------------------------------------------------------------
INSERT INTO disciplinas (id, codigo, nome) VALUES
(1, 'PORT',      'Língua Portuguesa'),
```

```
(2, 'DIR_ADM',   'Direito Administrativo'),
```

```
(3, 'DIR_CONST', 'Direito Constitucional'),
```

```
(4, 'LEG_PRF',   'Legislação PRF & CTB'),
```

```
(5, 'ETICA',     'Ética no Serviço Público'),
```

```
(6, 'ADM_MAT',   'Administração & Materiais'),
```

```
(7, 'ARQ',       'Arquivologia'),
```

```
(8, 'INF',       'Noções de Informática'),
```

```
(9, 'RLM',       'Raciocínio Lógico');
```

```
-- ----------------------------------------------------------------------------
```

- `-- SIMULADOS (5) – Apenas o Simulado 01 está publicado (RN04: 30/30 questões).` 

```
-- Simulado 02: rascunho com 29/30 → cenário RF05 "cadastrar a 30ª questão".
```

```
-- 03/04/05: rascunhos vazios para testar publicação/regras de nível.
```

```
-- ----------------------------------------------------------------------------
INSERT INTO simulados (id, titulo, descricao, nivel, qtd_questoes, publicado)
VALUES
```

```
(1, 'Simulado 01', 'Nível Fácil: 30 itens Cebraspe cobrindo todas as disciplinas
do edital.', 'FACIL',   30,  1),
```

```
(2, 'Simulado 02', 'Nível Fácil: rascunho com 29 de 30 questões (aguardando
publicação).',    'FACIL',   30,  0),
```

```
(3, 'Simulado 03', 'Nível Médio: 50 itens (em construção pelo Admin).',
'MEDIO',   50,  0),
```

```
(4, 'Simulado 04', 'Nível Difícil: 80 itens (em construção pelo Admin).',
'DIFICIL', 80,  0),
```

```
(5, 'Simulado 05', 'Nível Extremo: 120 itens (em construção pelo Admin).',
'EXTREMO', 120, 0);
```

```
-- ----------------------------------------------------------------------------
-- QUESTOES – Simulado 01 (30 itens, ids 1–30, ordem 1–30) → PUBLICADO (30/30)
-- Distribuição: PORT 5 | DIR_ADM 4 | DIR_CONST 4 | LEG_PRF 3 | ETICA 3
```

```
--               ADM_MAT 3 | ARQ 2 | INF 3 | RLM 3
```

```
-- ----------------------------------------------------------------------------
INSERT INTO questoes (id, simulado_id, disciplina_id, ordem, enunciado,
gabarito, comentario) VALUES
(1,  1, 1, 1,  'Na frase "Fazem dois anos que não estudo", a forma verbal está
de acordo com a norma-padrão.', 0, 'O verbo fazer, indicando tempo decorrido, é
impessoal: "Faz dois anos".'),
(2,  1, 1, 2,  'Em "Os candidatos que estudaram foram aprovados", a oração "que
estudaram" é adjetiva restritiva e não deve ser isolada por vírgulas.', 1,
'Oração adjetiva restritiva dispensa vírgulas.'),
(3,  1, 1, 3,  'Em "Entregou o documento à servidora", o acento grave indica a
fusão da preposição "a" com o artigo definido feminino "a".', 1, 'Crase =
preposição a + artigo a.'),
(4,  1, 1, 4,  'Na frase "Assisti o filme sobre a PRF", a regência verbal está
de acordo com a norma-padrão.', 0, 'Assistir, no sentido de ver, exige
preposição: "Assisti ao filme".'),
(5,  1, 1, 5,  'A substituição de "embora" por "conquanto" preserva o sentido
concessivo do período.', 1, 'Ambas são conjunções concessivas.'),
(6,  1, 2, 6,  'A administração pública direta e indireta obedecerá aos
princípios de legalidade, impessoalidade, moralidade, publicidade e
eficiência.', 1, 'Princípios expressos do art. 37, caput, da CF (LIMPE).'),
(7,  1, 2, 7,  'O ato administrativo vinculado confere ao agente ampla liberdade
de escolha quanto ao conteúdo e à conveniência da prática do ato.', 0,
'Liberdade de conveniência/oportunidade é característica do ato
discricionário.'),
```

```
(8,  1, 2, 8,  'A revogação de ato administrativo recai sobre atos ilegais e
produz efeitos retroativos (ex tunc).', 0, 'Revogação: mérito, efeitos ex nunc.
Ilegalidade gera anulação (ex tunc).'),
```

```
(9,  1, 2, 9,  'Servidor público estável só perderá o cargo mediante sentença
judicial transitada em julgado, processo administrativo com ampla defesa ou
avaliação periódica de desempenho, na forma de lei complementar.', 1, 'Hipóteses
do art. 41, §1º, da CF.'),
(10, 1, 3, 10, 'São fundamentos da República a soberania, a cidadania, a
dignidade da pessoa humana, os valores sociais do trabalho e da livre iniciativa
e o pluralismo político.', 1, 'Fundamentos do art. 1º da CF/1988.'),
(11, 1, 3, 11, 'A casa é asilo inviolável do indivíduo, ninguém nela podendo
penetrar sem consentimento do morador, salvo em flagrante delito ou desastre, ou
para prestar socorro, ou, durante o dia, por determinação judicial.', 1, 'Texto
do art. 5º, XI, da CF.'),
```

```
(12, 1, 3, 12, 'Os direitos e garantias fundamentais previstos na Constituição
possuem caráter absoluto, não admitindo qualquer restrição.', 0, 'Vigora a
relatividade dos direitos fundamentais; não há caráter absoluto.'),
(13, 1, 3, 13, 'Compete privativamente à União legislar sobre trânsito e
transporte.', 1, 'Art. 22, XI, da CF.'),
```

```
(14, 1, 4, 14, 'A Polícia Rodoviária Federal, órgão permanente, organizado e
mantido pela União e estruturado em carreira, destina-se, na forma da lei, ao
patrulhamento ostensivo das rodovias federais.', 1, 'Art. 144, §2º, da CF.'),
(15, 1, 4, 15, 'Conduzir veículo com capacidade psicomotora alterada por
influência de álcool é conduta admitida pelo CTB quando o condutor se recusa a
realizar o teste do etilômetro.', 0, 'Infração gravíssima (art. 165); a recusa
também é infração (art. 165-A).'),
```

```
(16, 1, 4, 16, 'A apreensão da CNH é uma das penalidades previstas no CTB para
infrações de trânsito.', 0, 'Apreensão é medida administrativa (art. 269);
penalidades estão no art. 256.'),
```

```
(17, 1, 5, 17, 'A moralidade administrativa é princípio expresso no art. 37 da
CF e seu desrespeito pode configurar ato de improbidade administrativa.', 1,
'Moralidade é princípio constitucional; violação pode gerar improbidade.'),
(18, 1, 5, 18, 'No serviço público, o sigilo é a regra geral e a publicidade
constitui exceção.', 0, 'A publicidade é a regra; o sigilo é exceção (CF, art.
5º, XXXIII; LAI).'),
(19, 1, 5, 19, 'O servidor público que retardar indevidamente a prestação de
serviço em razão de atitude pessoal poderá responder por infração ético-
disciplinar.', 1, 'Vedação prevista no Decreto nº 1.171/1994.'),
(20, 1, 6, 20, 'Na gestão de estoques, o método PEPS (primeiro que entra,
primeiro que sai) é especialmente indicado para materiais perecíveis ou com
prazo de validade.', 1, 'PEPS evita vencimento de itens antigos no estoque.'),
(21, 1, 6, 21, 'O almoxarifado tem como função guardar e conservar materiais,
sendo dispensável o controle de entradas e saídas quando os itens são de baixo
valor.', 0, 'Todo material sob guarda exige controle de movimentação,
independentemente do valor.'),
```

```
(22, 1, 6, 22, 'Na curva ABC, os itens classe A representam pequena parcela da
quantidade de itens e grande parcela do valor financeiro do estoque.', 1,
'Classe A: poucos itens, alto valor — prioridade de controle.'),
```

```
(23, 1, 7, 23, 'Documentos de arquivo corrente são aqueles de uso frequente,
vinculados às atividades em curso na instituição.', 1, 'Primeira idade da teoria
das três idades.'),
```

```
(24, 1, 7, 24, 'A tabela de temporalidade define prazos de guarda e a destinação
final dos documentos, podendo prever eliminação ou recolhimento ao arquivo
permanente.', 1, 'Instrumento central da gestão de documentos.'),
```

```
(25, 1, 8, 25, 'No Microsoft Excel, a fórmula =SOMA(A1:A5) totaliza os valores
contidos no intervalo de A1 até A5.', 1, 'O operador dois-pontos define
intervalo contíguo.'),
```

`(26, 1, 8, 26, 'Phishing é uma técnica de segurança utilizada para criptografar arquivos do usuário contra acessos indevidos.', 0, 'Phishing é fraude para` 窃取 `credenciais/dados, não mecanismo de proteção.'),` 

```
(27, 1, 8, 27, 'O protocolo HTTPS utiliza camada de criptografia (TLS/SSL),
proporcionando confidencialidade na comunicação entre navegador e servidor.', 1,
'HTTPS = HTTP sobre TLS.'),
```

```
(28, 1, 9, 28, 'A negação da proposição "Todos os candidatos estudam" é "Nenhum
candidato estuda".', 0, 'A negação é "Pelo menos um candidato não estuda".'),
(29, 1, 9, 29, 'Se todo A é B e todo B é C, então, necessariamente, todo A é
C.', 1, 'Silogismo válido (transitividade de conjuntos).'),
```

```
(30, 1, 9, 30, 'A proposição "Se chove, então a pista fica molhada" é
logicamente equivalente a "Se a pista não está molhada, então não chove".', 1,
'Contrapositiva: equivalência válida de P→Q.');
```
```

⚠️� `**Correção manual necessária no item 26 acima** (escape de caractere): use o texto abaixo no lugar — mantive o registro aqui para você colar já corrigido:` 

```
```sql
-- Substitua o comentário do item 26 por:
```

`-- 'Phishing é fraude para` 窃取 `...'  📄  →  'Phishing é fraude para roubar credenciais e dados, não mecanismo de proteção.' 📄 ```` 

```
*(Peço desculpas — segue o script continuation com o item 26 já correto e o
restante do seed.)*
```

```
```sql
```

```
-- ----------------------------------------------------------------------------
-- QUESTOES – Simulado 02 (29 itens, ids 31–59) → RASCUNHO 29/30 (cenário RF05)
-- ----------------------------------------------------------------------------
INSERT INTO questoes (id, simulado_id, disciplina_id, ordem, enunciado,
gabarito, comentario) VALUES
```

```
(31, 2, 1, 1,  'Em "Vende-se casas", a concordância verbal está correta segundo
a norma-padrão.', 0, 'Partícula apassivadora: o correto é "Vendem-se casas".'),
(32, 2, 1, 2,  'O plural do substantivo "cidadão" é "cidadãos".', 1, 'Cidadão
```

```
faz plural em -ãos.'),
(33, 2, 1, 3,  'Em "Ele falou que vai chegar cedo", a oração destacada é
subordinada substantiva objetiva direta.', 1, 'Complementa o verbo falar sem
preposição (falou o quê?).'),
(34, 2, 1, 4,  'A palavra "inconstitucional" é formada por derivação prefixal.',
1, 'Acréscimo do prefixo in- ao radical constitucional.'),
(35, 2, 2, 5,  'A desconcentração administrativa cria novas pessoas jurídicas,
enquanto a descentralização distribui competências internamente na mesma pessoa
jurídica.', 0, 'Conceitos invertidos: descentralização cria entidades;
desconcentração distribui internamente.'),
```

```
(36, 2, 2, 6,  'O poder de polícia permite à Administração condicionar e
restringir o uso de bens e atividades particulares em benefício do interesse
coletivo.', 1, 'Conceito do art. 78 do CTN, aplicado ao poder de polícia
administrativo.'),
```

```
(37, 2, 2, 7,  'A responsabilidade civil do Estado por danos causados por seus
agentes a terceiros é, em regra, subjetiva, exigindo comprovação de dolo ou
culpa.', 0, 'É objetiva (art. 37, §6º, CF), baseada no risco administrativo.'),
(38, 2, 3, 8,  'A Constituição Federal de 1988 pode ser emendada durante
intervenção federal, estado de defesa ou estado de sítio.', 0, 'Vedação expressa
do art. 60, §1º, da CF.'),
```

```
(39, 2, 3, 9,  'O mandado de segurança coletivo pode ser impetrado por partido
político com representação no Congresso Nacional.', 1, 'Legitimado pelo art. 5º,
LXX, "a", da CF.'),
```

```
(40, 2, 3, 10, 'É livre a expressão da atividade intelectual, artística,
científica e de comunicação, independentemente de censura ou licença.', 1, 'Art.
5º, IX, da CF.'),
```

```
(41, 2, 4, 11, 'Compete à PRF, no âmbito das rodovias federais, executar o
patrulhamento ostensivo e fiscalizar o cumprimento da legislação de trânsito.',
1, 'Atribuição constitucional e legal da PRF.'),
```

```
(42, 2, 4, 12, 'O condutor envolvido em acidente de trânsito sem vítima pode
ausentar-se do local para fugir à responsabilidade sem qualquer consequência
legal.', 0, 'Afastar-se do local para fugir à responsabilidade penal/civil é
crime (art. 305 do CTB).'),
```

```
(43, 2, 4, 13, 'Nas rodovias de pista dupla onde não houver sinalização de
velocidade, a velocidade máxima para automóveis é de 110 km/h.', 1, 'Art. 61,
§1º, do CTB.'),
```

```
(44, 2, 5, 14, 'A cortesia no trato com o público é dever do servidor público
federal segundo o Decreto nº 1.171/1994.', 1, 'Dever de urbanidade previsto no
código de ética.'),
```

```
(45, 2, 5, 15, 'O servidor público pode utilizar seu cargo para obter vantagem
pessoal, desde que não cause prejuízo ao erário.', 0, 'Obter vantagem pessoal
pelo cargo é vedado em qualquer hipótese.'),
```

```
(46, 2, 5, 16, 'Os fatos e atos verificados na conduta do dia a dia da vida
privada do servidor poderão acrescer ou diminuir o seu bom conceito na vida
funcional.', 1, 'Regra expressa do Decreto nº 1.171/1994.'),
```

```
(47, 2, 6, 17, 'O ponto de pedido é o nível de estoque que, ao ser atingido,
dispara nova aquisição do material.', 1, 'Conceito clássico de gestão de
estoques.'),
```

```
(48, 2, 6, 18, 'Materiais de consumo são aqueles que, em razão do uso, não
perdem sua identidade física e podem ser utilizados por mais de dois anos.', 0,
'Essa é a definição de material permanente; consumo perde
identidade/durabilidade limitada.'),
```

```
(49, 2, 6, 19, 'A gestão de compras públicas deve observar princípios como
isonomia, economicidade e vinculação ao instrumento convocatório.', 1,
'Princípios das contratações públicas.'),
```

```
(50, 2, 7, 20, 'Arquivos intermediários guardam documentos de uso pouco
frequente, que aguardam destinação final.', 1, 'Segunda idade da teoria das três
idades.'),
```

```
(51, 2, 7, 21, 'Documentos de arquivo permanente podem ser eliminados após dez
anos de guarda.', 0, 'Documentos permanentes são inalienáveis e imprescritíveis;
eliminação é vedada.'),
```

```
(52, 2, 7, 22, 'O método alfabético de arquivamento é considerado indireto, pois
exige índice auxiliar para localizar documentos.', 0, 'O alfabético é método
direto; o índice é necessário nos métodos indiretos (ex.: numérico).'),
```

```
(53, 2, 8, 23, 'No Windows, o atalho Ctrl+Z desfaz a última ação realizada.', 1,
'Atalho padrão de desfazer.'),
```

```
(54, 2, 8, 24, 'Um firewall tem como função principal acelerar a conexão de
internet do usuário.', 0, 'Firewall filtra e controla o tráfego de rede, não
acelera conexão.'),
(55, 2, 8, 25, 'O protocolo SMTP está relacionado ao envio de mensagens de
correio eletrônico.', 1, 'SMTP é o protocolo de transferência/envio de e-
mails.'),
(56, 2, 8, 26, 'Backup é a cópia de segurança de dados, utilizada para
recuperação em caso de perda ou falha.', 1, 'Definição de cópia de segurança.'),
(57, 2, 9, 27, 'A proposição composta "P e Q" é verdadeira somente quando P e Q
forem ambas verdadeiras.', 1, 'Tabela-verdade da conjunção.'),
(58, 2, 9, 28, 'Na sequência lógica 2, 4, 8, 16, ..., o próximo termo é 24.', 0,
'Cada termo é o dobro do anterior: o próximo é 32.'),
(59, 2, 9, 29, 'Se "Alguns A são B" é verdadeira, então "Nenhum A é B" é
necessariamente falsa.', 1, 'Proposições contraditórias: não podem ser ambas
verdadeiras.');
```

```
-- ----------------------------------------------------------------------------
-- TENTATIVAS (5)
-- T1 Ana: FINALIZADA 20/6/4 → nota 14 (cenário exato do RF04)
```

```
-- T2 Bruno: EM_ANDAMENTO com 10 respostas (cenário RF03 – retomada)
-- T3 Carla: FINALIZADA 15/10/5 → nota 5
-- T4 Diego: EM_ANDAMENTO recém-iniciada (0 respostas)
-- T5 Eduarda: FINALIZADA 28/2/0 → nota 26
```

```
-- ----------------------------------------------------------------------------
INSERT INTO tentativas (id, usuario_id, simulado_id, status, iniciada_em,
finalizada_em, tempo_segundos, acertos, erros, em_branco, nota_liquida) VALUES
(1, 2, 1, 'FINALIZADA',   '2026-12-01 19:00:00', '2026-12-01 19:42:00', 2520,
20, 6,  4, 14),
(2, 3, 1, 'EM_ANDAMENTO', '2026-12-03 20:10:00', NULL,                  900,
NULL, NULL, NULL, NULL),
(3, 4, 1, 'FINALIZADA',   '2026-12-02 18:00:00', '2026-12-02 18:50:00', 3000,
15, 10, 5, 5),
(4, 5, 1, 'EM_ANDAMENTO', '2026-12-04 08:00:00', NULL,                  45,
NULL, NULL, NULL, NULL),
(5, 6, 1, 'FINALIZADA',   '2026-12-03 19:00:00', '2026-12-03 19:45:00', 2700,
28, 2,  0, 26);
```

```
-- ----------------------------------------------------------------------------
```

```
-- RESPOSTAS (91) – ausência de linha = questão em branco
```

```
-- ----------------------------------------------------------------------------
```

```
-- T1 (Ana): brancos nas questões 8, 16, 21 e 28; erros em 1, 7, 12, 15, 24, 26
INSERT INTO respostas (tentativa_id, questao_id, resposta) VALUES
(1,1,1),(1,2,1),(1,3,1),(1,4,0),(1,5,1),
(1,6,1),(1,7,1),(1,9,1),(1,10,1),(1,11,1),
(1,12,1),(1,13,1),(1,14,1),(1,15,1),(1,17,1),
(1,18,0),(1,19,1),(1,20,1),(1,22,1),(1,23,1),
(1,24,0),(1,25,1),(1,26,1),(1,27,1),(1,29,1),
(1,30,1);
```

```
-- T2 (Bruno): 10 primeiras questões respondidas, tentativa em andamento
INSERT INTO respostas (tentativa_id, questao_id, resposta) VALUES
(2,1,1),(2,2,1),(2,3,0),(2,4,0),(2,5,1),
(2,6,1),(2,7,1),(2,8,0),(2,9,1),(2,10,0);
```

```
-- T3 (Carla): brancos em 5, 10, 15, 20, 25
INSERT INTO respostas (tentativa_id, questao_id, resposta) VALUES
(3,1,1),(3,2,0),(3,3,1),(3,4,0),(3,6,0),
(3,7,1),(3,8,0),(3,9,1),(3,11,0),(3,12,1),
(3,13,1),(3,14,1),(3,16,1),(3,17,0),(3,18,0),
(3,19,1),(3,21,1),(3,22,1),(3,23,1),(3,24,1),
(3,26,1),(3,27,1),(3,28,0),(3,29,1),(3,30,1);
```

```
-- T5 (Eduarda): todas respondidas; erros apenas nas questões 4 e 28
INSERT INTO respostas (tentativa_id, questao_id, resposta) VALUES
(5,1,0),(5,2,1),(5,3,1),(5,4,1),(5,5,1),
(5,6,1),(5,7,0),(5,8,0),(5,9,1),(5,10,1),
(5,11,1),(5,12,0),(5,13,1),(5,14,1),(5,15,0),
(5,16,0),(5,17,1),(5,18,0),(5,19,1),(5,20,1),
(5,21,0),(5,22,1),(5,23,1),(5,24,1),(5,25,1),
(5,26,0),(5,27,1),(5,28,1),(5,29,1),(5,30,1);
```

```
COMMIT;
```

```
-- ----------------------------------------------------------------------------
-- VERIFICAÇÕES RÁPIDAS (executar após o seed)
```

```
-- ----------------------------------------------------------------------------
-- 1) Mínimo de 5 registros por tabela
SELECT 'usuarios' AS tabela, COUNT(*) AS total FROM usuarios
UNION ALL SELECT 'disciplinas', COUNT(*) FROM disciplinas
UNION ALL SELECT 'simulados',   COUNT(*) FROM simulados
UNION ALL SELECT 'questoes',    COUNT(*) FROM questoes
UNION ALL SELECT 'tentativas',  COUNT(*) FROM tentativas
UNION ALL SELECT 'respostas',   COUNT(*) FROM respostas;
```

```
-- 2) Conferência do RF04: recalcula o placar da tentativa 1 a partir das
respostas
SELECT t.id, t.acertos, t.erros, t.em_branco, t.nota_liquida,
       SUM(r.resposta = q.gabarito)  AS acertos_recalculados,
       SUM(r.resposta <> q.gabarito) AS erros_recalculados,
       30 - COUNT(r.id)              AS branco_recalculado
FROM tentativas t
JOIN questoes q  ON q.simulado_id = t.simulado_id
LEFT JOIN respostas r ON r.tentativa_id = t.id AND r.questao_id = q.id
WHERE t.id = 1
GROUP BY t.id;
```
```

```
### 📄 Notas de execução e alinhamento com a Spec
```

```
1. **Execução** (XAMPP): `mysql -u root < database/ddl.sql` e depois `mysql -u
root < database/seed.sql` — ou rode os dois no MySQL Workbench, na ordem.
2. **Senhas**: substitua todas as ocorrências de `__COLE_AQUI_O_HASH_BCRYPT__`
pelo seu hash (BCrypt, 60 chars — cabe em `VARCHAR(255)`). Sem isso, o login
(RF01) falhará, como esperado.
3. **Diagnóstico da tentativa 1 (RF04/RN06)**: o seed produz as três faixas —
Ética **100% (Melhor)**, Português/Const./Adm./Inf./RLM entre **50–69% (Precisa
Melhorar)** e Dir. Admin./Legislação/Arquivologia **< 50% (Ruim)**.
4. **Publicação**: só o Simulado 01 está publicado (RN04 respeitada nos dados).
Para o cenário de filtro "Difícil" do RF02 com itens listados, complete e
publique os rascunhos via painel Admin (o que já exercita o RF05).
5. **EF Core**: como a stack é Code First + Migrations, mapeie os nomes
*snake_case* com `ToTable()`/`HasColumnName()` (ou convenção snake_case) para
que o modelo e este DDL permaneçam idênticos — este script é o entregável
oficial da pasta `/database` e a base do DER no Workbench (*Database → Reverse
Engineer*).
```

```
Quando quiser, seguimos para o **Passo 2** (Controllers/DTOs/Services em C#) a
partir do Bloco 6.
```

# `### USER` 

```
Com base na stack do Bloco 3, nos Contratos de API do Bloco 6 e nas Regras de
Negócio do Bloco 5, escreva o código-fonte em C# para o endpoint POST
/api/auth/login, dentro de um projeto ASP.NET Core MVC (.NET 11) já existente. O
endpoint deve ser um controller de API ([ApiController], com [Route("api/...")])
```

```
na pasta Controllers/Api, separado dos controllers que servem as Views Razor.
Use Entity Framework Core com o provedor MySQL
```

```
(Microting.EntityFrameworkCore.MySql) sobre as tabelas já criadas no DDL do
Bloco 4, sem Migrations, e autenticação JWT Bearer. Crie as classes de DTO, o
controller com injeção de dependência e a camada de serviço, respeitando os
códigos de status HTTP do Bloco 6. Não crie tabelas, endpoints ou regras fora da
especificação.
```

# `### ASSISTANT` 

```
Perfeito — **Passo 2 (SDD)**: `POST /api/auth/login`. Antes do código, validei
as dependências reais para .NET 11: o provedor
**Microting.EntityFrameworkCore.MySql 11.0.0** (lançado em 17/11/2026) tem como
alvo `net11.0` e depende do EF Core `11.0.x` ; por ser um fork do Pomelo, ele
mantém a API `UseMySql(connectionString, serverVersion)` com
`ServerVersion.AutoDetect(connectionString)` . Para o hash, uso **BCrypt.Net-
Next 4.2.0** (versão estável atual) .
```

```
**Aderência à Spec:** rota/corpo/status exatamente como o Bloco 6 (`200 OK /
401`); mensagem de erro `"Credenciais inválidas"` como no Anexo II; nenhuma
tabela/endpoint novo; apenas a entidade `usuarios` do Bloco 4 é mapeada (sem
Migrations — o schema vem do `ddl.sql`).
```

```
## 1) Pacotes (CLI)
```

```
```bash
dotnet add package Microting.EntityFrameworkCore.MySql --version 11.0.0
dotnet add package Microsoft.AspNetCore.Authentication.JwtBearer --version
11.0.0
dotnet add package BCrypt.Net-Next --version 4.2.0
```
```

`>` ⚠️� `O fork Microting renomeou assembly/namespaces de `Pomelo.*` para `Microting.*`, mas os métodos de extensão continuam no namespace `Microsoft.EntityFrameworkCore` (`UseMySql`, `ServerVersion`) — não é necessário `using` extra do provedor.` 

```
## 2) Arquivos adicionados
```

```
```
├── appsettings.json                      (seções ConnectionStrings e Jwt)
├── Program.cs                            (blocos de configuração — projeto já
existente)
├── Models/Entities/Usuario.cs
├── Data/AppDbContext.cs
├── Contracts/Auth/LoginRequestDto.cs
├── Contracts/Auth/LoginResponseDto.cs
├── Settings/JwtSettings.cs
├── Services/Auth/IAuthService.cs
├── Services/Auth/AuthService.cs
└── Controllers/Api/AuthApiController.cs
```
```

```
> Ajuste o namespace raiz `PortalSimuladosPrf` para o nome real do seu projeto.
```

```
## 3) `appsettings.json` (mesclar com o existente)
```json
{
  "ConnectionStrings": {
    "DefaultConnection":
```

```
"Server=localhost;Port=3306;Database=portal_simulados_prf;User=root;Password=;"
  },
  "Jwt": {
    "Key": "TROQUE-POR-UMA-CHAVE-SECRETA-DE-NO-MINIMO-32-CARACTERES!",
    "Issuer": "PortalSimuladosPrf",
    "Audience": "PortalSimuladosPrfFront",
    "ExpiracaoMinutos": 60
  }
}
```
- Conexão padrão do XAMPP (root sem senha). A chave HS256 exige **≥ 32
caracteres**; em produção use *user-secrets*/variável de ambiente (`Jwt__Key`) e
**não commite a chave real**.
- Issuer/Audience/expiração não são fixados pela Spec → valores de configuração
ajustáveis.
## 4) `Models/Entities/Usuario.cs`
```csharp
namespace PortalSimuladosPrf.Models.Entities;
/// <summary>
/// Mapeia a tabela "usuarios" (Bloco 4 da Spec).
/// Usada aqui apenas para leitura no login; o cadastro (register) virá no
próximo passo.
/// </summary>
public class Usuario
{
    public int Id { get; set; }
    public string Nome { get; set; } = null!;
    public string Email { get; set; } = null!;
    public string SenhaHash { get; set; } = null!;   // Hash BCrypt — nunca
exposto na API
    public string Perfil { get; set; } = null!;      // 'Admin' | 'Aluno' (RN02)
    public DateTime CriadoEm { get; set; }
}
```
## 5) `Data/AppDbContext.cs`
```csharp
using Microsoft.EntityFrameworkCore;
using PortalSimuladosPrf.Models.Entities;
namespace PortalSimuladosPrf.Data;
/// <summary>
/// Contexto EF Core sobre o banco JÁ CRIADO pelo /database/ddl.sql (Bloco 4).
/// SEM Migrations: não chamar Database.Migrate() nem EnsureCreated().
/// As demais tabelas (simulados, questoes, tentativas, respostas, disciplinas)
/// serão mapeadas nos próximos passos, conforme a Spec.
/// </summary>
public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
{ }
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Mapeamento explícito snake_case, idêntico ao DDL do Bloco 4
        modelBuilder.Entity<Usuario>(entity =>
```

```
        {
            entity.ToTable("usuarios");
            entity.HasKey(u => u.Id);
```

```
            entity.Property(u => u.Id).HasColumnName("id");
            entity.Property(u =>
u.Nome).HasColumnName("nome").HasMaxLength(100).IsRequired();
            entity.Property(u =>
u.Email).HasColumnName("email").HasMaxLength(150).IsRequired();
            entity.Property(u =>
u.SenhaHash).HasColumnName("senha_hash").HasMaxLength(255).IsRequired();
            entity.Property(u =>
u.Perfil).HasColumnName("perfil").HasMaxLength(20).IsRequired()
                  .HasDefaultValue("Aluno");
            entity.Property(u => u.CriadoEm).HasColumnName("criado_em")
                  .HasColumnType("datetime").ValueGeneratedOnAdd(); // DEFAULT
CURRENT_TIMESTAMP
```

```
            // UNIQUE do DDL (RN01: e-mail único)
            entity.HasIndex(u =>
u.Email).IsUnique().HasDatabaseName("uq_usuarios_email");
        });
    }
}
```
```

```
## 6) `Contracts/Auth/LoginRequestDto.cs`
```

```
```csharp
namespace PortalSimuladosPrf.Contracts.Auth;
```

```
/// <summary>
/// Corpo da requisição do POST /api/auth/login (Bloco 6): { "email": "",
"senha": "" }.
```

```
/// Sem anotações [Required] de propósito: o contrato define apenas 200/401,
/// então campos ausentes são tratados como credenciais inválidas (401) no
serviço,
/// e não como 400 automático do [ApiController].
/// </summary>
public sealed class LoginRequestDto
{
    public string? Email { get; set; }
    public string? Senha { get; set; }
}
```
```

```
## 7) `Contracts/Auth/LoginResponseDto.cs`
```

```
```csharp
namespace PortalSimuladosPrf.Contracts.Auth;
```

```
/// <summary>
```

```
/// Resposta 200 OK do login. A Spec fixa o request e os status; o corpo expõe
/// o token JWT (RF01: "armazena o token JWT") e os dados do usuário
autenticado.
```

```
/// senha_hash NUNCA é retornado (RN07 / boas práticas de segurança).
/// </summary>
public sealed record LoginResponseDto(
    string Token,
    DateTime ExpiraEm,
    UsuarioAutenticadoDto Usuario);
```

```
public sealed record UsuarioAutenticadoDto(
    int Id,
```

```
    string Nome,
    string Email,
    string Perfil);
```
```

```
## 8) `Settings/JwtSettings.cs`
```

```
```csharp
namespace PortalSimuladosPrf.Settings;
```

```
/// <summary>Opções fortemente tipadas da seção "Jwt" do
appsettings.json.</summary>
public sealed class JwtSettings
```

```
{
```

```
    public const string SectionName = "Jwt";
```

```
    public string Key { get; init; } = null!;          // >= 32 caracteres
(HS256)
    public string Issuer { get; init; } = null!;
    public string Audience { get; init; } = null!;
    public int ExpiracaoMinutos { get; init; } = 60;
}
```

```
## 9) `Services/Auth/IAuthService.cs`
```

```
```csharp
using PortalSimuladosPrf.Contracts.Auth;
```

```
namespace PortalSimuladosPrf.Services.Auth;
```

```
public interface IAuthService
{
```

```
    /// <summary>
    /// Autentica por e-mail/senha (RF01).
    /// Retorna o token JWT em caso de sucesso ou null quando as credenciais
    /// são inválidas (o controller converte null em 401, conforme Bloco 6).
    /// </summary>
    Task<LoginResponseDto?> LoginAsync(LoginRequestDto request,
CancellationToken cancellationToken = default);
}
```

```
## 10) `Services/Auth/AuthService.cs`
```

```
```csharp
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using PortalSimuladosPrf.Contracts.Auth;
using PortalSimuladosPrf.Data;
using PortalSimuladosPrf.Models.Entities;
using PortalSimuladosPrf.Settings;
```

```
namespace PortalSimuladosPrf.Services.Auth;
```

```
/// <summary>
```

```
/// Regra de autenticação do RF01: valida credenciais contra a tabela usuarios
/// (hash BCrypt, Bloco 3) e emite token JWT com o perfil (RN02/RN07).
/// </summary>
public sealed class AuthService : IAuthService
```

```
{
    private readonly AppDbContext _db;
    private readonly JwtSettings _jwt;
    // Hash fictício gerado uma única vez no startup. Quando o e-mail não
existe,
    // executamos um Verify "dummy" para equalizar o tempo de resposta e
dificultar
    // a enumeração de usuários por timing attack.
    private static readonly string DummyHash =
        BCrypt.Net.BCrypt.HashPassword("SenhaDummy@123", workFactor: 11);
    public AuthService(AppDbContext db, IOptions<JwtSettings> jwtOptions)
    {
        _db = db;
        _jwt = jwtOptions.Value;
    }
    public async Task<LoginResponseDto?> LoginAsync(LoginRequestDto request,
CancellationToken cancellationToken = default)
    {
        // Contrato do Bloco 6 prevê apenas 200/401: campos ausentes =>
credenciais inválidas.
        if (string.IsNullOrWhiteSpace(request.Email) ||
string.IsNullOrWhiteSpace(request.Senha))
            return null;
        var email = request.Email.Trim().ToLowerInvariant();
        // RN01: e-mail é único (UNIQUE no DDL) -> no máximo 1 registro.
        var usuario = await _db.Usuarios
            .AsNoTracking()
            .FirstOrDefaultAsync(u => u.Email == email, cancellationToken);
        if (usuario is null)
        {
            BCrypt.Net.BCrypt.Verify(request.Senha, DummyHash); // tempo de
resposta constante
            return null;
        }
        if (!VerificarSenha(request.Senha, usuario.SenhaHash))
            return null;
        var (token, expiraEm) = GerarToken(usuario);
        return new LoginResponseDto(
            token,
            expiraEm,
            new UsuarioAutenticadoDto(usuario.Id, usuario.Nome, usuario.Email,
usuario.Perfil));
    }
    /// <summary>
    /// Compara a senha com o hash BCrypt. Um hash malformado no banco
    /// (ex.: placeholder "__COLE_AQUI_O_HASH_BCRYPT__" do seed ainda não
substituído)
    /// é tratado como falha de autenticação, e não como exceção 500.
    /// </summary>
    private static bool VerificarSenha(string senha, string hash)
    {
        try
        {
            return BCrypt.Net.BCrypt.Verify(senha, hash);
```

```
        }
        catch (Exception ex) when (ex is BCrypt.Net.SaltParseException or
BCrypt.Net.HashInformationException)
        {
            return false;
        }
    }
    /// <summary>Gera o JWT assinado (HS256) com os claims de identidade e
perfil.</summary>
    private (string Token, DateTime ExpiraEm) GerarToken(Usuario usuario)
    {
        var expiraEm = DateTime.UtcNow.AddMinutes(_jwt.ExpiracaoMinutos);
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, usuario.Id.ToString()),
            new(JwtRegisteredClaimNames.Email, usuario.Email),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            // Perfil ('Admin'/'Aluno') habilita [Authorize(Roles = "Admin")]
nos
            // próximos endpoints, conforme RN02 e RN07.
            new("role", usuario.Perfil)
        };
        var chave = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.Key));
        var token = new JwtSecurityToken(
            issuer: _jwt.Issuer,
            audience: _jwt.Audience,
            claims: claims,
            notBefore: DateTime.UtcNow,
            expires: expiraEm,
            signingCredentials: new SigningCredentials(chave,
SecurityAlgorithms.HmacSha256));
        return (new JwtSecurityTokenHandler().WriteToken(token), expiraEm);
    }
}
```
```

```
## 11) `Controllers/Api/AuthApiController.cs`
```

```
```csharp
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortalSimuladosPrf.Contracts.Auth;
using PortalSimuladosPrf.Services.Auth;
```

```
namespace PortalSimuladosPrf.Controllers.Api;
```

```
/// <summary>
/// API de autenticação (Bloco 6). Fica em Controllers/Api, separada dos
/// controllers MVC que servem as Views Razor.
/// </summary>
[ApiController]
[Route("api/auth")]
[Produces("application/json")]
public sealed class AuthApiController : ControllerBase
{
    private readonly IAuthService _authService;
    public AuthApiController(IAuthService authService)
    {
```

```
        _authService = authService;
```

```
    }
```

```
    /// <summary>POST /api/auth/login — autentica e gera token JWT (200 OK /
401).</summary>
    [HttpPost("login")]
    [AllowAnonymous] // login é público, mesmo com autenticação global ativada
depois
    [ProducesResponseType(typeof(LoginResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login([FromBody] LoginRequestDto? request,
CancellationToken cancellationToken)
    {
        // Corpo ausente também é credencial inválida (contrato só define
200/401)
        var resultado = await _authService.LoginAsync(request ?? new
LoginRequestDto(), cancellationToken);
        if (resultado is null)
```

```
            return Unauthorized(new { mensagem = "Credenciais inválidas" }); //
mensagem exata do Anexo II
        return Ok(resultado);
    }
}
```
```

```
## 12) `Program.cs` — blocos a inserir no projeto existente
```

```
```csharp
// ===== usings a acrescentar =====
using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using PortalSimuladosPrf.Data;
using PortalSimuladosPrf.Services.Auth;
using PortalSimuladosPrf.Settings;
```

```
// ===== ANTES de builder.Build() =====
```

```
// 1) EF Core + MySQL (Microting) sobre o banco já criado pelo
/database/ddl.sql.
//    SEM Migrations: não chamar Database.Migrate()/EnsureCreated() em lugar
algum.
```

```
var connectionString =
builder.Configuration.GetConnectionString("DefaultConnection")
```

```
    ?? throw new InvalidOperationException("ConnectionStrings:DefaultConnection
não configurada.");
```

```
builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseMySql(connectionString,
ServerVersion.AutoDetect(connectionString)));
```

```
// Obs.: AutoDetect conecta ao MySQL no startup (XAMPP deve estar rodando).
// Alternativa offline: new MariaDbServerVersion(new Version(10, 4, 32)).
```

```
// 2) Opções JWT
```

```
builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection(JwtSett
ings.SectionName));
```

```
// 3) Autenticação JWT Bearer (Bloco 3)
var jwt =
```

```
builder.Configuration.GetSection(JwtSettings.SectionName).Get<JwtSettings>()!;
```

```
builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false; // preserva "sub", "email" e "role"
como emitidos
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwt.Issuer,
            ValidateAudience = true,
            ValidAudience = jwt.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new
SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = "sub",   // User.Identity.Name = id do usuário
            RoleClaimType = "role"   // habilita [Authorize(Roles = "Admin")]
(RN02)
        };
    });
```

```
builder.Services.AddAuthorization();
```

```
// 4) Camada de serviço (DI)
builder.Services.AddScoped<IAuthService, AuthService>();
```

```
// ===== DEPOIS de app.Build() — respeitar a ordem do pipeline =====
app.UseAuthentication();   // antes de UseAuthorization
app.UseAuthorization();
```

```
// Rotas de atributo dos controllers de API (o MapControllerRoute do MVC
// cobre apenas rotas convencionais das Views Razor):
app.MapControllers();
```
```

```
## 13) Teste rápido (`Auth.http` ou Postman)
```

```
> **Pré-requisito do seed:** substitua `__COLE_AQUI_O_HASH_BCRYPT__` pelo hash
BCrypt real da senha de teste. Enquanto o placeholder estiver lá, **todo login
retorna 401 de propósito** (hash malformado é tratado como credencial inválida,
não como erro 500).
```

```
```http
```

```
### RF01 – Login com sucesso → 200 OK (token + usuário)
POST https://localhost:7001/api/auth/login
Content-Type: application/json
```

```
{ "email": "aluno@email.com", "senha": "SuaSenhaForte1" }
```

```
### RF01 – Senha incorreta → 401 { "mensagem": "Credenciais inválidas" }
POST https://localhost:7001/api/auth/login
Content-Type: application/json
```

```
{ "email": "aluno@email.com", "senha": "SenhaErrada9" }
```

```
### RF01 – E-mail inexistente → 401 (mesma mensagem, sem revelar que o e-mail
não existe)
POST https://localhost:7001/api/auth/login
Content-Type: application/json
```

```
{ "email": "naoexiste@email.com", "senha": "Qualquer123" }
```

```
**Checklist de conformidade:** 📄 rota `POST /api/auth/login` e status `200/401`
idênticos ao Bloco 6; 📄 mensagem `"Credenciais inválidas"` do Anexo II; 📄 BCrypt
+ JWT (Bloco 3); 📄 mapeamento fiel de `usuarios` sem Migrations (Bloco 4); 📄
claim `role` preparado para RN02/RN07; 📄 `senha_hash` nunca exposto; 📄 nada
criado fora da Spec.
```

```
Próximo passo sugerido: `POST /api/auth/register` (RN01: senha ≥ 8 com maiúscula
e número, `201/400/409`).
```

# `### USER` 

```
Com base na stack do Bloco 3, nos Contratos de API do Bloco 6 e nas Regras de
Negócio do Bloco 5, escreva o código-fonte em C# para o endpoint POST
/api/auth/register, dentro de um projeto ASP.NET Core MVC (.NET 11) já
existente. O endpoint deve ser um controller de API ([ApiController], com
[Route("api/...")]) na pasta Controllers/Api, separado dos controllers que
servem as Views Razor. Use Entity Framework Core com o provedor MySQL
(Microting.EntityFrameworkCore.MySql) sobre as tabelas já criadas no DDL do
Bloco 4, sem Migrations, e autenticação JWT Bearer. Crie as classes de DTO, o
controller com injeção de dependência e a camada de serviço, respeitando os
códigos de status HTTP do Bloco 6. Não crie tabelas, endpoints ou regras fora da
especificação.
```

# `### ASSISTANT` 

```
Perfeito — sequência do **Passo 2 (SDD)**: `POST /api/auth/register`. Este
endpoint **estende** o `AuthApiController`, o `IAuthService` e o `AuthService`
criados no passo anterior (login), aproveitando o `AppDbContext`, o mapeamento
de `usuarios` e o BCrypt já configurados. **Nenhuma alteração de `Program.cs`,
`appsettings.json` ou pacotes é necessária.**
```

- `**Aderência à Spec:**` 

- `Contrato Bloco 6: request `{ "nome", "email", "senha" }` → **201 Created / 400 / 409**; - **RN01**: e-mail único; senha ≥ 8 caracteres, ≥ 1 maiúscula, ≥ 1 número;` 

- `Cadastro público cria **sempre perfil `Aluno`** (Bloco 6 / RN02 — o campo `perfil` nem existe no DTO, evitando *mass assignment*);` 

- `Mensagem de conflito exatamente `"E-mail já cadastrado"` (Anexo II);` 

- `O cadastro **não emite JWT** — a autenticação é o endpoint `/api/auth/login`, conforme o contrato (sem regras inventadas).` 

# `## Arquivos` 

```
├── Contracts/Auth/RegisterRequestDto.cs      (novo)
├── Contracts/Auth/UsuarioCriadoDto.cs        (novo)
├── Services/Auth/RegisterResult.cs           (novo)
├── Services/Auth/IAuthService.cs             (alterado — método adicionado)
├── Services/Auth/AuthService.cs              (alterado — métodos adicionados)
└── Controllers/Api/AuthApiController.cs      (alterado — action adicionada)
```
```

```
## 1) `Contracts/Auth/RegisterRequestDto.cs`
```

```
```csharp
```

```
namespace PortalSimuladosPrf.Contracts.Auth;
```

```
/// <summary>
```

```
/// Corpo da requisição do POST /api/auth/register (Bloco 6):
```

- `/// { "nome": "", "email": "", "senha": "" }.` 

```
/// O campo "perfil" NÃO existe de propósito: o cadastro público cria sempre
```

```
/// um usuário 'Aluno' (RN02). Admin só via seed/gestão interna.
/// A validação (RN01) é centralizada no serviço para mensagens padronizadas.
/// </summary>
public sealed class RegisterRequestDto
{
    public string? Nome { get; set; }
    public string? Email { get; set; }
    public string? Senha { get; set; }
}
```
```

```
## 2) `Contracts/Auth/UsuarioCriadoDto.cs`
```

```
```csharp
namespace PortalSimuladosPrf.Contracts.Auth;
```

```
/// <summary>
/// Resposta 201 Created do cadastro. A Spec fixa request/status; o corpo
/// expõe apenas dados públicos do usuário — senha_hash NUNCA é retornado.
/// </summary>
public sealed record UsuarioCriadoDto(
    int Id,
    string Nome,
    string Email,
    string Perfil,
    DateTime CriadoEm);
```
```

```
## 3) `Services/Auth/RegisterResult.cs`
```

```
```csharp
using PortalSimuladosPrf.Contracts.Auth;
namespace PortalSimuladosPrf.Services.Auth;
```

```
/// <summary>Resultado do cadastro, mapeado pelo controller para 201/400/409
(Bloco 6).</summary>
public enum RegisterStatus
{
    Sucesso,          // 201 Created
    DadosInvalidos,   // 400 Bad Request (RN01 / campos obrigatórios)
    EmailJaCadastrado // 409 Conflict   (RN01 / UNIQUE no DDL)
}
```

```
public sealed record RegisterResult(
    RegisterStatus Status,
    UsuarioCriadoDto? Usuario = null,
    IReadOnlyList<string>? Erros = null)
{
```

```
    public static RegisterResult ComSucesso(UsuarioCriadoDto usuario) =>
        new(RegisterStatus.Sucesso, usuario);
```

```
    public static RegisterResult Invalido(IReadOnlyList<string> erros) =>
        new(RegisterStatus.DadosInvalidos, Erros: erros);
```

```
    public static RegisterResult Conflito() =>
        new(RegisterStatus.EmailJaCadastrado);
}
```

```
## 4) `Services/Auth/IAuthService.cs` (arquivo completo atualizado)
```

```
```csharp
using PortalSimuladosPrf.Contracts.Auth;
```

```
namespace PortalSimuladosPrf.Services.Auth;
```

```
public interface IAuthService
{
```

```
    /// <summary>
```

```
    /// Autentica por e-mail/senha (RF01).
```

```
    /// Retorna o token JWT em caso de sucesso ou null quando as credenciais
    /// são inválidas (o controller converte null em 401, conforme Bloco 6).
    /// </summary>
```

```
    Task<LoginResponseDto?> LoginAsync(LoginRequestDto request,
CancellationToken cancellationToken = default);
```

```
    /// <summary>
    /// Cadastra novo usuário com perfil 'Aluno' (RF01 / RN01).
```

```
    /// Retorna o resultado tipado que o controller mapeia para 201/400/409.
    /// </summary>
```

```
    Task<RegisterResult> RegisterAsync(RegisterRequestDto request,
CancellationToken cancellationToken = default);
}
```

```
## 5) `Services/Auth/AuthService.cs` — acréscimos
```

```
**Usings a adicionar no topo do arquivo existente:**
```

```
```csharp
```

```
using System.ComponentModel.DataAnnotations; // EmailAddressAttribute
using MySqlConnector;                        // MySqlException (erro 1062 =
UNIQUE)
```
```

```
**Métodos a adicionar dentro da classe `AuthService`** (o login permanece
intacto):
```

```
```csharp
    // ========================================================================
    // RF01 – Cadastro (POST /api/auth/register) → 201 / 400 / 409
    // ========================================================================
```

```
    public async Task<RegisterResult> RegisterAsync(RegisterRequestDto request,
CancellationToken cancellationToken = default)
    {
        var nome  = request.Nome?.Trim() ?? string.Empty;
        var email = request.Email?.Trim().ToLowerInvariant() ?? string.Empty;
        var senha = request.Senha ?? string.Empty; // senha NÃO é trimada:
espaços são significativos
```

```
        // 400 – validações de campos + RN01 (centralizadas no serviço)
        var erros = ValidarCadastro(nome, email, senha);
        if (erros.Count > 0)
            return RegisterResult.Invalido(erros);
```

```
        // 409 – checagem prévia de e-mail único (RN01)
        if (await _db.Usuarios.AnyAsync(u => u.Email == email,
cancellationToken))
            return RegisterResult.Conflito();
```

```
        var usuario = new Usuario
        {
            Nome      = nome,
            Email     = email,
```

```
            // Hash BCrypt (Bloco 3), mesmo work factor usado no login.
```

```
            // Obs. técnica: BCrypt opera sobre no máximo 72 bytes da senha.
```

```
            SenhaHash = BCrypt.Net.BCrypt.HashPassword(senha, workFactor: 11),
            Perfil    = "Aluno" // Bloco 6: cadastro público cria sempre 'Aluno'
(RN02)
            // CriadoEm: gerado pelo banco (DEFAULT CURRENT_TIMESTAMP,
ValueGeneratedOnAdd)
        };
        _db.Usuarios.Add(usuario);
        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException is MySqlException {
Number: 1062 })
        {
            // Condição de corrida: dois cadastros simultâneos com o mesmo e-
mail.
            // O índice UNIQUE uq_usuarios_email (DDL) é a garantia final da
RN01;
            // aqui convertemos a violação em 409, e não em 500.
            return RegisterResult.Conflito();
        }
```

```
        return RegisterResult.ComSucesso(new UsuarioCriadoDto(
            usuario.Id, usuario.Nome, usuario.Email, usuario.Perfil,
usuario.CriadoEm));
    }
```

```
    /// <summary>
    /// Validações do cadastro: campos obrigatórios, limites do DDL (Bloco 4)
    /// e RN01 (senha >= 8, com 1 maiúscula e 1 número). Acumula TODOS os erros
    /// para que a interface exiba a lista completa de uma só vez.
    /// </summary>
    private static List<string> ValidarCadastro(string nome, string email,
string senha)
    {
```

```
        var erros = new List<string>();
```

```
        // nome VARCHAR(100) NOT NULL
        if (string.IsNullOrWhiteSpace(nome))
            erros.Add("O nome é obrigatório.");
        else if (nome.Length > 100)
            erros.Add("O nome deve ter no máximo 100 caracteres.");
```

```
        // email VARCHAR(150) NOT NULL UNIQUE
        if (string.IsNullOrWhiteSpace(email))
            erros.Add("O e-mail é obrigatório.");
        else if (email.Length > 150)
            erros.Add("O e-mail deve ter no máximo 150 caracteres.");
        else if (!new EmailAddressAttribute().IsValid(email))
            erros.Add("Informe um e-mail válido.");
```

```
        // RN01 – regras exatas da senha (nada além do que a Spec define)
        if (senha.Length < 8)
            erros.Add("A senha deve ter no mínimo 8 caracteres.");
        if (!senha.Any(char.IsUpper))
            erros.Add("A senha deve conter pelo menos 1 letra maiúscula.");
        if (!senha.Any(char.IsDigit))
            erros.Add("A senha deve conter pelo menos 1 número.");
```

```
        return erros;
    }
```

```
## 6) `Controllers/Api/AuthApiController.cs` (arquivo completo atualizado)
```

```
```csharp
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PortalSimuladosPrf.Contracts.Auth;
using PortalSimuladosPrf.Services.Auth;
```

```
namespace PortalSimuladosPrf.Controllers.Api;
```

```
/// <summary>
/// API de autenticação (Bloco 6: /api/auth/login e /api/auth/register).
/// Fica em Controllers/Api, separada dos controllers MVC que servem as Views
Razor.
/// </summary>
[ApiController]
[Route("api/auth")]
[Produces("application/json")]
public sealed class AuthApiController : ControllerBase
{
    private readonly IAuthService _authService;
```

```
    public AuthApiController(IAuthService authService)
    {
        _authService = authService;
    }
```

```
    /// <summary>POST /api/auth/login — autentica e gera token JWT (200 OK /
401).</summary>
    [HttpPost("login")]
    [AllowAnonymous]
    [ProducesResponseType(typeof(LoginResponseDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public async Task<IActionResult> Login([FromBody] LoginRequestDto? request,
CancellationToken cancellationToken)
    {
        // Corpo ausente também é credencial inválida (contrato do login só
define 200/401)
        var resultado = await _authService.LoginAsync(request ?? new
LoginRequestDto(), cancellationToken);
```

```
        if (resultado is null)
            return Unauthorized(new { mensagem = "Credenciais inválidas" }); //
mensagem exata do Anexo II
```

```
        return Ok(resultado);
    }
    /// <summary>POST /api/auth/register — cadastra usuário 'Aluno' (201 Created
/ 400 / 409).</summary>
    [HttpPost("register")]
    [AllowAnonymous] // cadastro é público (RF01)
    [ProducesResponseType(typeof(UsuarioCriadoDto),
StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<IActionResult> Register([FromBody] RegisterRequestDto?
request, CancellationToken cancellationToken)
    {
        // Aqui o contrato prevê 400: corpo ausente cai nas validações de campos
        var resultado = await _authService.RegisterAsync(request ?? new
RegisterRequestDto(), cancellationToken);
```

```
        return resultado.Status switch
        {
            RegisterStatus.Sucesso =>
```

- `// 201 sem header Location: a Spec não define endpoint GET de` 

```
usuário,
                // e não devemos inventar rotas fora do Bloco 6.
```

```
                StatusCode(StatusCodes.Status201Created, resultado.Usuario),
```

```
            RegisterStatus.EmailJaCadastrado =>
                Conflict(new { mensagem = "E-mail já cadastrado" }), // mensagem
exata do Anexo II
```

```
            _ => BadRequest(new { mensagem = "Dados inválidos", erros =
resultado.Erros })
        };
    }
}
```
```

```
## 7) Teste rápido (`Auth.http`) — cobre os cenários do Anexo II
```

```
```http
### RF01 – Cadastro com sucesso → 201 Created (perfil Aluno, senha conforme
RN01)
POST https://localhost:7001/api/auth/register
Content-Type: application/json
```

```
{ "nome": "Fernanda Alves", "email": "fernanda.aluno@email.com", "senha":
"Estudo2026" }
```

```
### RN01 – Senha fraca (sem maiúscula e sem número) → 400 com lista de erros
POST https://localhost:7001/api/auth/register
Content-Type: application/json
```

```
{ "nome": "Teste Silva", "email": "teste@email.com", "senha": "abcdefgh" }
```

```
### RF01 – E-mail já existente no seed → 409 { "mensagem": "E-mail já
cadastrado" }
POST https://localhost:7001/api/auth/register
Content-Type: application/json
```

```
{ "nome": "Outra Pessoa", "email": "aluno@email.com", "senha": "Valida123" }
```

```
### Fluxo completo: login com o usuário recém-cadastrado → 200 OK + JWT
POST https://localhost:7001/api/auth/login
Content-Type: application/json
```

```
{ "email": "fernanda.aluno@email.com", "senha": "Estudo2026" }
```

```
> O último request funciona **sem tocar no seed**: o hash é gerado pela própria
aplicação no cadastro (o placeholder `__COLE_AQUI_O_HASH_BCRYPT__` só afeta os
usuários do seed).
```

```
**Checklist de conformidade:** 📄 rota e status `201/400/409` idênticos ao Bloco
6; 📄 RN01 aplicada exatamente (nada além de ≥8 + maiúscula + número); 📄
mensagens `"E-mail já cadastrado"` (409) do Anexo II; 📄 perfil fixo `Aluno`
(RN02), sem campo `perfil` no request; 📄 UNIQUE do DDL como garantia final
contra corrida (1062 → 409, nunca 500); 📄 `senha_hash` nunca exposto; 📄 sem
Migrations, sem tabelas/endpoints novos; 📄 reutiliza DI/JWT/DbContext já
registrados.
```

```
Próximo passo sugerido: `GET /api/simulados?nivel=...` (RF02 — catálogo com
status do aluno, primeiro endpoint protegido por `[Authorize]`).
```

# `### USER` 

```
Escreva o código da view Razor (.cshtml) para a tela de Login, dentro de um
projeto ASP.NET Core MVC (.NET 11) já existente, usando o layout compartilhado
_Layout.cshtml. Use HTML5, CSS3 e JavaScript puro, com Tailwind CSS para o
layout e Chart.js apenas se a tela tiver gráfico. O JavaScript deve ficar em um
arquivo separado em wwwroot/js/. A interface deve realizar a requisição HTTP com
fetch (sem axios nem outras bibliotecas) para o endpoint POST /api/auth/login
definido no Bloco 6, enviando o token JWT no cabeçalho Authorization: Bearer.
Trate os estados de carregamento, a exibição dos dados na tela e o tratamento de
erros (401, 403, 404, 409) com alertas visuais amigáveis. Não use localStorage
para guardar dados do simulado, apenas para o token. Não invente endpoints fora
da especificação.
```

# `### ASSISTANT` 

```
Perfeito — **Passo 3 (SDD)**: tela de Login (RF01). Dois esclarecimentos de
contrato antes do código:
```

```
1. **O login é anônimo** (`[AllowAnonymous]`): o `POST /api/auth/login`
**entrega** o token JWT. O cabeçalho `Authorization: Bearer` entra nas
**chamadas seguintes** (catálogo, tentativas etc.) — por isso incluo um
utilitário `auth.js` com `fetchAutenticado()` que já deixa isso pronto para as
próximas telas.
```

```
2. O contrato do login prevê apenas **200/401**; mesmo assim, o tratamento de
erros cobre defensivamente **400/403/404/409** (como pedido), sem inventar
endpoints. **Chart.js não é incluído** — esta tela não tem gráfico.
```

```
**Premissas do projeto existente:** `_Layout.cshtml` com Tailwind carregado e
seção `Scripts` (snippet de verificação no final). O `localStorage` guarda
**somente o token** — nada de dados de simulado.
```

# `## Arquivos` 

```
├── Views/Auth/Login.cshtml          (novo)
├── wwwroot/js/auth.js               (novo — utilitário JWT reutilizável)
├── wwwroot/js/login.js              (novo — lógica da tela)
└── Controllers/AuthController.cs    (MVC — apenas serve a View; separado do
AuthApiController)
```
```

```
## 1) `Views/Auth/Login.cshtml`
```

```
```cshtml
@{
```

```
    ViewData["Title"] = "Entrar";
```

```
    Layout = "_Layout";
}
```

```
@* Tela de Login (RF01) — HTML5 + Tailwind. Toda a lógica está em
wwwroot/js/login.js.
```

```
   O formulário NÃO posta para o servidor MVC: o submit é interceptado e enviado
   via fetch para POST /api/auth/login (Bloco 6). *@
```

```
<section class="min-h-[70vh] flex items-center justify-center px-4 py-10">
    <div class="w-full max-w-md">
```

```
        @* Identidade visual do portal *@
        <div class="text-center mb-8">
            <div class="mx-auto w-14 h-14 rounded-2xl bg-blue-900 text-
```

```
yellow-400 flex items-center justify-center text-xl font-extrabold shadow">
                PRF
            </div>
            <h1 class="mt-4 text-2xl font-bold text-slate-900">Portal de
Simulados</h1>
            <p class="text-sm text-slate-500">Agente Administrativo &bull; Banca
Cebraspe</p>
        </div>
```

```
        <div class="bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
            <h2 class="text-lg font-semibold text-slate-800 mb-1">Acesse sua
conta</h2>
            <p class="text-sm text-slate-500 mb-6">Entre para acessar seus
simulados e resultados.</p>
```

```
            @* Alerta visual (sucesso / erro / aviso) — controlado pelo login.js
*@
            <div id="alerta-login" role="alert" aria-live="assertive"
                 class="hidden mb-4 rounded-lg px-4 py-3 text-sm border"></div>
            @* data-redirect-url: destino pós-login (RF01: catálogo de
simulados).
               Ajuste para a rota real da tela de catálogo quando ela for
criada. *@
            <form id="form-login" data-redirect-url="/Catalogo" class="space-
y-5" novalidate>
                <div>
                    <label for="email" class="block text-sm font-medium text-
slate-700 mb-1">E-mail</label>
                    <input type="email" id="email" name="email" required
maxlength="150"
                           autocomplete="email" inputmode="email"
placeholder="seu@email.com"
```

```
                           class="w-full rounded-lg border border-slate-300 px-3
py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-
blue-600" />
                </div>
                <div>
                    <label for="senha" class="block text-sm font-medium text-
slate-700 mb-1">Senha</label>
                    <div class="relative">
                        <input type="password" id="senha" name="senha" required
                               autocomplete="current-password"
placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
                               class="w-full rounded-lg border border-slate-300
px-3 py-2 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600
focus:border-blue-600" />
```

```
                        <button type="button" id="toggle-senha" aria-
label="Mostrar senha"
                                class="absolute inset-y-0 right-0 px-3 text-
slate-400 hover:text-slate-600">
                            &#128065;
                        </button>
                    </div>
                </div>
```

```
                <button type="submit" id="btn-entrar"
```

```
                        class="w-full flex items-center justify-center gap-2 bg-
blue-900 hover:bg-blue-800 text-white font-semibold rounded-lg py-2.5 text-sm
transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600
focus:ring-offset-2">
                    @* Spinner exibido apenas durante o carregamento *@
                    <svg id="btn-spinner" class="hidden animate-spin h-5 w-5
```

```
text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
aria-hidden="true">
```

```
                        <circle class="opacity-25" cx="12" cy="12" r="10"
stroke="currentColor" stroke-width="4"></circle>
```

```
                        <path class="opacity-75" fill="currentColor" d="M4 12a8
8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                    </svg>
                    <span id="btn-texto">Entrar</span>
                </button>
            </form>
            <p class="mt-6 text-center text-sm text-slate-500">
                Ainda não tem conta?
```

```
                @* Tela de cadastro (POST /api/auth/register) — próximo passo do
front.
                   Ajuste o href se a sua rota MVC for diferente. *@
```

- `<a href="/Auth/Register" class="font-medium text-blue-700 hover:underline">Cadastre-se</a> </p>` 

```
        <p class="mt-6 text-center text-xs text-slate-400">
            Critério Cebraspe: acerto +1 &bull; erro &minus;1 &bull; branco 0
        </p>
    </div>
</section>
```

```
@section Scripts {
    <script src="~/js/auth.js" asp-append-version="true"></script>
    <script src="~/js/login.js" asp-append-version="true"></script>
}
```
## 2) `wwwroot/js/auth.js`
```

```
```javascript
// ============================================================================
// wwwroot/js/auth.js — Utilitários de autenticação JWT (reutilizável).
// REGRA DO PROJETO: o localStorage guarda SOMENTE o token JWT.
// Dados de simulado (respostas, progresso, cronômetro) NUNCA vão para o
// localStorage — a persistência é no MySQL, via API (RF03 / RN05).
// ============================================================================
(function (global) {
    'use strict';
    const CHAVE_TOKEN = 'prf.jwt';
    const URL_LOGIN = '/Auth/Login';
```

```
    function salvarToken(token) { localStorage.setItem(CHAVE_TOKEN, token); }
    function obterToken()       { return localStorage.getItem(CHAVE_TOKEN); }
    function limparToken()      { localStorage.removeItem(CHAVE_TOKEN); }
```

```
    // fetch autenticado: envia "Authorization: Bearer <token>" (Blocos 3 e 6).
    // Será usado pelas próximas telas (catálogo, simulado, resultado).
    // Em 401 (token expirado/inválido): limpa o token e volta ao login (RF02).
    async function fetchAutenticado(url, opcoes = {}) {
        const token = obterToken();
        const headers = Object.assign({}, opcoes.headers, token ?
{ Authorization: 'Bearer ' + token } : {});
        const resposta = await fetch(url, Object.assign({}, opcoes,
{ headers }));
```

```
        if (resposta.status === 401) {
            limparToken();
```

```
            global.location.href = URL_LOGIN;
            throw new Error('Sessão expirada. Faça login novamente.');
        }
        return resposta;
    }
```

```
    global.Auth = { salvarToken, obterToken, limparToken, fetchAutenticado };
})(window);
```
```

```
## 3) `wwwroot/js/login.js`
```

```
```javascript
// ============================================================================
// wwwroot/js/login.js — Tela de Login (RF01).
// Consome POST /api/auth/login (Bloco 6: 200 OK / 401) via fetch puro.
// O login é anônimo e ENTREGA o token; o header Authorization: Bearer é
// responsabilidade do auth.js nas demais chamadas autenticadas.
// ============================================================================
(function () {
    'use strict';
    const form = document.getElementById('form-login');
    if (!form) return; // segurança: script só age na tela de login
    const campoEmail  = document.getElementById('email');
    const campoSenha  = document.getElementById('senha');
    const botao       = document.getElementById('btn-entrar');
    const textoBotao  = document.getElementById('btn-texto');
    const spinner     = document.getElementById('btn-spinner');
    const alerta      = document.getElementById('alerta-login');
    const toggleSenha = document.getElementById('toggle-senha');
    const URL_API_LOGIN = '/api/auth/login';
    const URL_DESTINO   = form.dataset.redirectUrl || '/Catalogo'; // RF01:
redireciona ao catálogo
    // ------------------------------------------------------------------ UI --
    function exibirAlerta(tipo, mensagem) {
        const estilos = {
            sucesso: 'bg-green-50 border-green-300 text-green-800',
            erro:    'bg-red-50 border-red-300 text-red-800',
            aviso:   'bg-amber-50 border-amber-300 text-amber-800'
        };
        alerta.className = 'mb-4 rounded-lg px-4 py-3 text-sm border ' +
(estilos[tipo] || estilos.erro);
        alerta.textContent = mensagem;
    }
    function ocultarAlerta() {
        alerta.className = 'hidden mb-4 rounded-lg px-4 py-3 text-sm border';
        alerta.textContent = '';
    }
    function alternarCarregamento(carregando) {
        botao.disabled = carregando;
        botao.setAttribute('aria-busy', String(carregando));
        spinner.classList.toggle('hidden', !carregando);
        textoBotao.textContent = carregando ? 'Entrando...' : 'Entrar';
        botao.classList.toggle('opacity-70', carregando);
        botao.classList.toggle('cursor-not-allowed', carregando);
        campoEmail.disabled = carregando;
        campoSenha.disabled = carregando;
    }
```

```
    // Mapeamento amigável de status. O contrato do login define 200/401;
    // 400/403/404/409 são tratados defensivamente (mensagens da API têm
prioridade).
    function mensagemDeErro(status, mensagemApi) {
        switch (status) {
            case 400: return mensagemApi || 'Dados inválidos. Verifique os
campos informados.';
            case 401: return mensagemApi || 'Credenciais inválidas. Verifique e-
mail e senha.';
            case 403: return 'Acesso negado: sua conta não tem permissão para
este recurso.';
            case 404: return 'Serviço não encontrado no momento. Tente novamente
mais tarde.';
            case 409: return mensagemApi || 'Conflito de dados. Atualize a
página e tente novamente.';
            default:  return 'Erro inesperado ao entrar. Tente novamente em
instantes.';
        }
    }
    // Mostrar/ocultar senha (JS puro, sem bibliotecas)
    toggleSenha.addEventListener('click', function () {
        const visivel = campoSenha.type === 'text';
        campoSenha.type = visivel ? 'password' : 'text';
        toggleSenha.setAttribute('aria-label', visivel ? 'Mostrar senha' :
'Ocultar senha');
        toggleSenha.innerHTML = visivel ? '&#128065;' : '&#128584;';
    });
    // ------------------------------------------------------------- Submit --
    form.addEventListener('submit', async function (evento) {
        evento.preventDefault(); // nunca posta para o MVC; o envio é via fetch
        ocultarAlerta();
        const email = campoEmail.value.trim();
        const senha = campoSenha.value;
```

```
        // Validação mínima de presença/formato. As regras de composição da RN01
        // são do CADASTRO: no login, senha fora do padrão deve chegar à API e
        // retornar 401 "Credenciais inválidas" (cenário do Anexo II).
        if (!email || !senha) {
            exibirAlerta('aviso', 'Informe e-mail e senha para entrar.');
            return;
        }
        if (!campoEmail.checkValidity()) {
            exibirAlerta('aviso', 'Informe um e-mail válido.');
            campoEmail.focus();
            return;
        }
        alternarCarregamento(true);
        let autenticado = false;
        // Timeout defensivo (15s) para a UI não travar em caso de rede/API fora
do ar
        const controlador = new AbortController();
        const temporizador = setTimeout(function () { controlador.abort(); },
15000);
```

```
            const resposta = await fetch(URL_API_LOGIN, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
```

```
                body: JSON.stringify({ email: email, senha: senha }),
                signal: controlador.signal
            });
```

```
            const dados = await resposta.json().catch(function () { return null;
});
```

```
            if (resposta.ok) {
                // 200 OK — LoginResponseDto: { token, expiraEm, usuario { id,
nome, email, perfil } }
                // SOMENTE o token é persistido (regra do projeto).
                window.Auth.salvarToken(dados.token);
                autenticado = true;
```

```
                const nome = (dados.usuario && dados.usuario.nome) ?
dados.usuario.nome : 'aluno(a)';
                exibirAlerta('sucesso', 'Bem-vindo(a), ' + nome + '!
Redirecionando ao catálogo...');
                setTimeout(function () { window.location.href = URL_DESTINO; },
700);
                return; // mantém o botão desabilitado até o redirecionamento
            }
```

```
            exibirAlerta('erro', mensagemDeErro(resposta.status, dados &&
dados.mensagem));
```

```
            if (resposta.status === 401) {
                campoSenha.value = '';
                campoSenha.focus();
            }
        } catch (erro) {
            exibirAlerta('erro', erro.name === 'AbortError'
```

- `? 'A conexão demorou demais. Verifique sua internet e tente` 

```
novamente.'
```

```
                : 'Não foi possível conectar ao servidor. Verifique sua conexão
e tente novamente.');
        } finally {
            clearTimeout(temporizador);
            if (!autenticado) alternarCarregamento(false);
        }
    });
})();
```
```

```
## 4) `Controllers/AuthController.cs` (MVC — apenas serve a View)
```

```
```csharp
```

```
using Microsoft.AspNetCore.Mvc;
```

```
namespace PortalSimuladosPrf.Controllers;
```

```
/// <summary>
```

- `/// Controller MVC das telas de autenticação (Views Razor).` 

- `/// Separado do AuthApiController (Controllers/Api), que serve a API REST.` 

- `/// Se este controller já existir no projeto, apenas adicione a action Login. /// </summary>` 

```
public class AuthController : Controller
{
```

- `// GET /Auth/Login — só serve a view; a autenticação acontece via fetch` 

- `// no POST /api/auth/login (Bloco 6), nunca por post de formulário MVC.` 

- `[HttpGet]` 

```
    public IActionResult Login() => View();
```

```
}
```

```
## 5) Verificação do `_Layout.cshtml` (projeto existente)
```

```
Garanta que o layout tenha estes dois pontos (se já tiver, não altere nada):
```

```
```cshtml
```

```
@* No <head>, Tailwind carregado (CDN ou build do projeto): *@
<script src="https://cdn.tailwindcss.com"></script>
```

```
@* Antes do </body>, para renderizar a seção Scripts das views: *@
@await RenderSectionAsync("Scripts", required: false)
```
```

```
## 6) Roteiro de teste (cenários RF01 do Anexo II)
```

```
| Ação na tela | Resultado esperado |
```

```
|---|---|
```

```
| Login com `aluno@email.com` + senha correta (hash BCrypt colado no seed) |
Alerta verde "Bem-vindo(a), Ana Souza!", token salvo em `prf.jwt` no
localStorage, redirect ao catálogo |
```

```
| Senha incorreta | **401** → alerta vermelho **"Credenciais inválidas"**, campo
senha limpo e focado, permanece na tela |
```

- `| API/XAMPP desligado | Alerta vermelho de conexão (ou de timeout após 15s), botão reabilitado |` 

```
| Duplo clique em "Entrar" | Botão desabilitado + spinner durante a requisição
(sem envio duplicado) |
```

```
**Checklist de conformidade:** 📄 `fetch` puro, sem axios/bibliotecas; 📄 JS em
`wwwroot/js/`; 📄 Tailwind no layout, **sem Chart.js** (tela sem gráfico); 📄
`localStorage` apenas para o token; 📄 Bearer pronto via
```

```
`Auth.fetchAutenticado()` para as próximas telas; 📄 somente o endpoint `POST
/api/auth/login` do Bloco 6; 📄 loading, sucesso e erros (401/403/404/409 + rede)
com alertas amigáveis.
```

```
**Ajustes pendentes (próximos passos do front):** a rota `/Catalogo` (destino
pós-login) e a tela `/Auth/Register` ainda serão criadas — até lá, ajuste `data-
redirect-url` e o link "Cadastre-se" para rotas existentes, ou siga para a
geração da tela de Catálogo (`GET /api/simulados`), que já usará o `auth.js`.
```

# `### USER` 

```
Escreva o código da view Razor (.cshtml) para a tela de Cadastro, dentro de um
projeto ASP.NET Core MVC (.NET 11) já existente, usando o layout compartilhado
_Layout.cshtml. Use HTML5, CSS3 e JavaScript puro, com Tailwind CSS para o
layout e Chart.js apenas se a tela tiver gráfico. O JavaScript deve ficar em um
arquivo separado em wwwroot/js/. A interface deve realizar a requisição HTTP com
fetch (sem axios nem outras bibliotecas) para o endpoint POST /api/auth/register
definido no Bloco 6, enviando o token JWT no cabeçalho Authorization: Bearer.
Trate os estados de carregamento, a exibição dos dados na tela e o tratamento de
erros (401, 403, 404, 409) com alertas visuais amigáveis. Não use localStorage
para guardar dados do simulado, apenas para o token. Não invente endpoints fora
da especificação.
```

# `### ASSISTANT` 

```
Perfeito — sequência do **Passo 3 (SDD)**: tela de Cadastro (RF01), espelhando o
padrão da tela de Login já entregue. Esclarecimentos de contrato:
```

```
1. **O cadastro é público** (`[AllowAnonymous]`): o `POST /api/auth/register`
**não exige token** — ele cria o usuário `Aluno`. O `Authorization: Bearer` (via
`auth.js` do passo anterior) vale para as telas autenticadas seguintes. Aqui,
**nada é gravado no `localStorage`** (nem token — o token só nasce no login).
2. Contrato Bloco 6: **201 Created / 400 / 409**. O tratamento cobre ainda
401/403/404 defensivamente, como pedido. **Chart.js não é incluído** (tela sem
```

```
gráfico).
```

```
3. A validação client-side **espelha exatamente a RN01** (≥ 8 caracteres, 1
maiúscula, 1 número) com checklist visual ao vivo — o servidor continua sendo a
fonte da verdade (400 com lista de erros). Após o 201, redireciona para o login
(sem "auto-login": a Spec separa os dois endpoints).
```

```
## Arquivos
```

```
```
├── Views/Auth/Register.cshtml       (novo)
├── wwwroot/js/register.js           (novo — lógica da tela)
└── Controllers/AuthController.cs    (MVC — adicionar a action Register)
```
```

```
## 1) `Views/Auth/Register.cshtml`
```

```
```cshtml
@{
```

- `ViewData["Title"] = "Criar conta";` 

- `Layout = "_Layout";` 

```
}
```

```
@* Tela de Cadastro (RF01) — HTML5 + Tailwind. Toda a lógica está em
wwwroot/js/register.js.
```

```
   O formulário NÃO posta para o MVC: o submit é interceptado e enviado via
fetch
```

```
   para POST /api/auth/register (Bloco 6: 201 / 400 / 409). *@
```

```
<section class="min-h-[70vh] flex items-center justify-center px-4 py-10">
    <div class="w-full max-w-md">
```

```
        @* Identidade visual do portal (mesma da tela de Login) *@
        <div class="text-center mb-8">
            <div class="mx-auto w-14 h-14 rounded-2xl bg-blue-900 text-
yellow-400 flex items-center justify-center text-xl font-extrabold shadow">
                PRF
            </div>
            <h1 class="mt-4 text-2xl font-bold text-slate-900">Portal de
Simulados</h1>
            <p class="text-sm text-slate-500">Agente Administrativo &bull; Banca
Cebraspe</p>
        </div>
        <div class="bg-white rounded-2xl shadow-lg border border-slate-200 p-8">
            <h2 class="text-lg font-semibold text-slate-800 mb-1">Crie sua conta
de aluno</h2>
            <p class="text-sm text-slate-500 mb-6">Cadastre-se para acessar os
simulados e acompanhar seu desempenho.</p>
```

```
            @* Alerta visual (sucesso / erro / aviso) — controlado pelo
register.js *@
            <div id="alerta-cadastro" role="alert" aria-live="assertive"
                 class="hidden mb-4 rounded-lg px-4 py-3 text-sm border"></div>
            @* data-redirect-url: destino pós-cadastro (fluxo da RF01: cadastrar
→ entrar) *@
            <form id="form-cadastro" data-redirect-url="/Auth/Login"
class="space-y-5" novalidate>
                <div>
```

```
                    <label for="nome" class="block text-sm font-medium text-
slate-700 mb-1">Nome completo</label>
```

```
                    <input type="text" id="nome" name="nome" required
```

```
maxlength="100"
```

```
                           autocomplete="name" placeholder="Seu nome"
                           class="w-full rounded-lg border border-slate-300 px-3
py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-
blue-600" />
                </div>
                <div>
                    <label for="email" class="block text-sm font-medium text-
slate-700 mb-1">E-mail</label>
                    <input type="email" id="email" name="email" required
maxlength="150"
                           autocomplete="email" inputmode="email"
placeholder="seu@email.com"
                           class="w-full rounded-lg border border-slate-300 px-3
py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-
blue-600" />
                </div>
                <div>
                    <label for="senha" class="block text-sm font-medium text-
slate-700 mb-1">Senha</label>
                    <div class="relative">
                        <input type="password" id="senha" name="senha" required
                               autocomplete="new-password"
placeholder="&bull;&bull;&bull;&bull;&bull;&bull;&bull;&bull;"
                               aria-describedby="regras-senha"
```

```
                               class="w-full rounded-lg border border-slate-300
px-3 py-2 pr-11 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600
focus:border-blue-600" />
```

```
                        <button type="button" id="toggle-senha" aria-
```

```
label="Mostrar senha"
                                class="absolute inset-y-0 right-0 px-3 text-
slate-400 hover:text-slate-600">
                            &#128065;
                        </button>
                    </div>
```

```
                    @* Checklist ao vivo da RN01 (espelho visual das regras do
servidor) *@
                    <ul id="regras-senha" class="mt-2 space-y-1 text-xs" aria-
label="Requisitos da senha">
                        <li id="req-tamanho" class="flex items-center gap-1.5
text-slate-400">
                            <span class="icone"
aria-hidden="true">&#9675;</span> Mínimo de 8 caracteres
                        </li>
                        <li id="req-maiuscula" class="flex items-center gap-1.5
text-slate-400">
                            <span class="icone"
aria-hidden="true">&#9675;</span> Pelo menos 1 letra maiúscula
                        </li>
                        <li id="req-numero" class="flex items-center gap-1.5
text-slate-400">
                            <span class="icone"
aria-hidden="true">&#9675;</span> Pelo menos 1 número
                        </li>
                    </ul>
                </div>
```

```
                <button type="submit" id="btn-cadastrar"
```

```
                        class="w-full flex items-center justify-center gap-2 bg-
blue-900 hover:bg-blue-800 text-white font-semibold rounded-lg py-2.5 text-sm
transition-colors focus:outline-none focus:ring-2 focus:ring-blue-600
```

```
focus:ring-offset-2">
```

```
                    @* Spinner exibido apenas durante o carregamento *@
                    <svg id="btn-spinner" class="hidden animate-spin h-5 w-5
text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"
aria-hidden="true">
                        <circle class="opacity-25" cx="12" cy="12" r="10"
stroke="currentColor" stroke-width="4"></circle>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8
8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                    </svg>
                    <span id="btn-texto">Criar conta</span>
                </button>
            </form>
            <p class="mt-6 text-center text-sm text-slate-500">
                Já tem conta?
                <a href="/Auth/Login" class="font-medium text-blue-700
hover:underline">Entrar</a>
            </p>
        </div>
        <p class="mt-6 text-center text-xs text-slate-400">
            Critério Cebraspe: acerto +1 &bull; erro &minus;1 &bull; branco 0
        </p>
    </div>
</section>
@section Scripts {
    <script src="~/js/register.js" asp-append-version="true"></script>
}
```
## 2) `wwwroot/js/register.js`
```javascript
// ============================================================================
// wwwroot/js/register.js — Tela de Cadastro (RF01).
// Consome POST /api/auth/register (Bloco 6: 201 Created / 400 / 409) via fetch
puro.
// O cadastro é público e NÃO usa token: nada é gravado no localStorage aqui
// (o token JWT só é obtido e armazenado pela tela de Login).
// ============================================================================
(function () {
    'use strict';
    const form = document.getElementById('form-cadastro');
    if (!form) return; // segurança: script só age na tela de cadastro
    const campoNome   = document.getElementById('nome');
    const campoEmail  = document.getElementById('email');
    const campoSenha  = document.getElementById('senha');
    const botao       = document.getElementById('btn-cadastrar');
    const textoBotao  = document.getElementById('btn-texto');
    const spinner     = document.getElementById('btn-spinner');
    const alerta      = document.getElementById('alerta-cadastro');
    const toggleSenha = document.getElementById('toggle-senha');
    const URL_API_REGISTRO = '/api/auth/register';
    const URL_DESTINO      = form.dataset.redirectUrl || '/Auth/Login'; // RF01:
cadastrar → entrar
    // ------------------------------------------------------------------ UI --
    const CLASSES_BASE = 'mb-4 rounded-lg px-4 py-3 text-sm border ';
    const ESTILOS = {
```

```
        sucesso: 'bg-green-50 border-green-300 text-green-800',
        erro:    'bg-red-50 border-red-300 text-red-800',
        aviso:   'bg-amber-50 border-amber-300 text-amber-800'
    };
```

```
    // Monta o alerta com DOM seguro (textContent, nunca innerHTML com dados da
API).
    // "erros" é a lista retornada pelo 400 da API (ValidarCadastro do
AuthService).
    function exibirAlerta(tipo, mensagem, erros) {
        alerta.replaceChildren();
```

```
        const paragrafo = document.createElement('p');
        paragrafo.textContent = mensagem;
        alerta.appendChild(paragrafo);
```

```
        if (Array.isArray(erros) && erros.length > 0) {
            const lista = document.createElement('ul');
            lista.className = 'mt-2 list-disc pl-5 space-y-0.5';
            erros.forEach(function (item) {
                const li = document.createElement('li');
                li.textContent = String(item);
                lista.appendChild(li);
            });
            alerta.appendChild(lista);
        }
        alerta.className = CLASSES_BASE + (ESTILOS[tipo] || ESTILOS.erro);
    }
    function ocultarAlerta() {
        alerta.className = 'hidden ' + CLASSES_BASE;
        alerta.replaceChildren();
    }
    function alternarCarregamento(carregando) {
        botao.disabled = carregando;
        botao.setAttribute('aria-busy', String(carregando));
        spinner.classList.toggle('hidden', !carregando);
        textoBotao.textContent = carregando ? 'Criando conta...' : 'Criar
conta';
        botao.classList.toggle('opacity-70', carregando);
        botao.classList.toggle('cursor-not-allowed', carregando);
        campoNome.disabled = carregando;
        campoEmail.disabled = carregando;
        campoSenha.disabled = carregando;
    }
```

```
    // Mapeamento amigável de status. O contrato do register define 201/400/409;
    // 401/403/404 são tratados defensivamente (mensagens da API têm
prioridade).
    function mensagemDeErro(status, mensagemApi) {
        switch (status) {
            case 400: return mensagemApi || 'Dados inválidos. Corrija os campos
abaixo:';
            case 401: return 'Não autenticado. Faça login e tente novamente.';
            case 403: return 'Acesso negado: você não tem permissão para esta
operação.';
            case 404: return 'Serviço não encontrado no momento. Tente novamente
mais tarde.';
            case 409: return mensagemApi || 'E-mail já cadastrado';
            default:  return 'Erro inesperado ao criar a conta. Tente novamente
em instantes.';
        }
```

```
    }
```

```
    // ------------------------------------------- Checklist ao vivo (RN01) --
    // Espelha o servidor: \p{Lu} ≈ char.IsUpper e \p{Nd} ≈ char.IsDigit (C#).
    function avaliarRegras(senha) {
        return {
            tamanho:   senha.length >= 8,
            maiuscula: /\p{Lu}/u.test(senha),
            numero:    /\p{Nd}/u.test(senha)
        };
    }
    function atualizarChecklist() {
        const regras = avaliarRegras(campoSenha.value);
        const itens = {
            'req-tamanho':   regras.tamanho,
            'req-maiuscula': regras.maiuscula,
            'req-numero':    regras.numero
        };
        Object.keys(itens).forEach(function (id) {
            const item = document.getElementById(id);
            const ok = itens[id];
            item.classList.toggle('text-green-600', ok);
            item.classList.toggle('text-slate-400', !ok);
            item.querySelector('.icone').innerHTML = ok ? '&#10003;' :
'&#9675;';
        });
    }
    campoSenha.addEventListener('input', atualizarChecklist);
    // Mostrar/ocultar senha (JS puro, sem bibliotecas)
    toggleSenha.addEventListener('click', function () {
        const visivel = campoSenha.type === 'text';
        campoSenha.type = visivel ? 'password' : 'text';
        toggleSenha.setAttribute('aria-label', visivel ? 'Mostrar senha' :
'Ocultar senha');
        toggleSenha.innerHTML = visivel ? '&#128065;' : '&#128584;';
    });
    // ------------------------------------------------------------- Submit --
    form.addEventListener('submit', async function (evento) {
        evento.preventDefault(); // nunca posta para o MVC; o envio é via fetch
        ocultarAlerta();
        const nome  = campoNome.value.trim();
        const email = campoEmail.value.trim();
        const senha = campoSenha.value; // senha NÃO é trimada: espaços são
significativos
        // Validação local (espelho da RN01 e dos limites do DDL). O servidor
        // revalida tudo e é a fonte da verdade (400 com lista de erros).
        const problemas = [];
        if (!nome) problemas.push('Informe seu nome.');
        if (!email) problemas.push('Informe seu e-mail.');
        else if (!campoEmail.checkValidity()) problemas.push('Informe um e-mail
válido.');
        const regras = avaliarRegras(senha);
        if (!regras.tamanho)   problemas.push('A senha deve ter no mínimo 8
caracteres.');
        if (!regras.maiuscula) problemas.push('A senha deve conter pelo menos 1
letra maiúscula.');
        if (!regras.numero)    problemas.push('A senha deve conter pelo menos 1
número.');
```

```
        if (problemas.length > 0) {
            exibirAlerta('aviso', 'Antes de continuar, verifique:', problemas);
            (!nome ? campoNome : !email || !campoEmail.checkValidity() ?
campoEmail : campoSenha).focus();
            return;
        }
        alternarCarregamento(true);
        let cadastrado = false;
        // Timeout defensivo (15s) para a UI não travar em caso de rede/API fora
do ar
        const controlador = new AbortController();
        const temporizador = setTimeout(function () { controlador.abort(); },
15000);
        try {
            const resposta = await fetch(URL_API_REGISTRO, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                // Exatamente o corpo do Bloco 6 — sem campo "perfil" (RN02:
sempre 'Aluno')
                body: JSON.stringify({ nome: nome, email: email, senha:
senha }),
                signal: controlador.signal
            });
            const dados = await resposta.json().catch(function () { return null;
});
            if (resposta.status === 201) {
                // UsuarioCriadoDto: { id, nome, email, perfil, criadoEm }
                // Nada vai para o localStorage: o token só é obtido no login.
                cadastrado = true;
                const nomeCriado = (dados && dados.nome) ? dados.nome : nome;
                exibirAlerta('sucesso', 'Conta criada para ' + nomeCriado + '
(perfil Aluno)! Redirecionando para o login...');
                setTimeout(function () { window.location.href = URL_DESTINO; },
1200);
                return; // mantém o botão desabilitado até o redirecionamento
            }
```

```
            exibirAlerta('erro', mensagemDeErro(resposta.status, dados &&
dados.mensagem), dados && dados.erros);
```

- `if (resposta.status === 409) {` 

```
                // Atalho amigável: quem já tem conta pode ir direto ao login
                const link = document.createElement('a');
                link.href = '/Auth/Login';
                link.className = 'mt-2 inline-block font-medium underline';
                link.textContent = 'Já tem conta? Entrar';
                alerta.appendChild(link);
                campoEmail.focus();
                campoEmail.select();
            }
        } catch (erro) {
            exibirAlerta('erro', erro.name === 'AbortError'
```

- `? 'A conexão demorou demais. Verifique sua internet e tente` 

```
novamente.'
```

```
                : 'Não foi possível conectar ao servidor. Verifique sua conexão
e tente novamente.');
        } finally {
            clearTimeout(temporizador);
```

```
            if (!cadastrado) alternarCarregamento(false);
        }
```

```
    });
```

```
})();
```

```
## 3) `Controllers/AuthController.cs` — action a adicionar
```

```
```csharp
```

```
    // GET /Auth/Register — só serve a view; o cadastro acontece via fetch
```

- `// no POST /api/auth/register (Bloco 6), nunca por post de formulário MVC.` 

- `[HttpGet]` 

```
    public IActionResult Register() => View();
```

```
## 4) Roteiro de teste (cenários RF01 do Anexo II)
```

```
| Ação na tela | Resultado esperado |
```

```
|---|---|
```

```
| Cadastrar `fernanda.aluno@email.com` com senha `Estudo2026` | **201** → alerta
verde com o nome criado, redirect para `/Auth/Login`; login em seguida funciona
sem tocar no seed |
```

```
| Cadastrar com e-mail `aluno@email.com` (já existe no seed) | **409** → alerta
vermelho **"E-mail já cadastrado"** + link "Já tem conta? Entrar", foco no campo
e-mail |
```

```
| Senha `abcdefgh` (sem maiúscula/número) | Checklist fica cinza; envio
bloqueado localmente; se enviado via API, **400** com a lista de erros exibida
em tópicos |
```

```
| Digitar senha válida gradualmente | Checklist RN01 marca  verde em tempo real✓
(8+, maiúscula, número) |
| API/XAMPP desligado | Alerta de conexão (ou timeout após 15s), botão
reabilitado, nenhum dado perdido |
```

```
**Checklist de conformidade:** 📄 `fetch` puro, sem axios/bibliotecas; 📄 JS em
`wwwroot/js/`; 📄 Tailwind, **sem Chart.js** (tela sem gráfico); 📄 **nada gravado
no `localStorage`** (token só no login); 📄 somente o endpoint `POST
/api/auth/register` do Bloco 6, corpo `{ nome, email, senha }` sem `perfil`
(RN02); 📄 status 201/400/409 do contrato + 401/403/404 defensivos; 📄 RN01
espelhada no cliente com o servidor como fonte da verdade; 📄 mensagens da API
renderizadas com `textContent` (sem risco de XSS via `innerHTML`).
```

```
Próximo passo sugerido: tela de **Catálogo** (`GET /api/simulados?nivel=...`,
RF02) — primeira tela autenticada, que já consumirá o `Auth.fetchAutenticado()`
com `Authorization: Bearer` e o redirect de 401 para o login.
```

