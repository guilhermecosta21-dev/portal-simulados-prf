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
-- ============================================================================

CREATE DATABASE IF NOT EXISTS portal_simulados_prf
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE portal_simulados_prf;

-- Reexecução limpa: ordem inversa das dependências (cuidado em produção!)
DROP TABLE IF EXISTS respostas;
DROP TABLE IF EXISTS tentativas;
DROP TABLE IF EXISTS questoes;
DROP TABLE IF EXISTS simulados;
DROP TABLE IF EXISTS disciplinas;
DROP TABLE IF EXISTS usuarios;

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

-- ----------------------------------------------------------------------------
-- 3) SIMULADOS – níveis com quantidade fixa de questões (RN04)
-- ----------------------------------------------------------------------------
CREATE TABLE simulados (
  id           INT          NOT NULL AUTO_INCREMENT,
  titulo       VARCHAR(100) NOT NULL,
  descricao    VARCHAR(300) NULL,
  nivel        VARCHAR(10)  NOT NULL,
  qtd_questoes INT          NOT NULL,
  publicado    TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '0 = rascunho, 1 = publicado',
  PRIMARY KEY (id),
  CONSTRAINT ck_simulados_nivel CHECK (nivel IN ('FACIL', 'MEDIO', 'DIFICIL', 'EXTREMO')),
  -- Amarra a quantidade de questões ao nível, conforme a Spec
  CONSTRAINT ck_simulados_nivel_qtd CHECK (
    (nivel = 'FACIL'   AND qtd_questoes = 30)  OR
    (nivel = 'MEDIO'   AND qtd_questoes = 50)  OR
    (nivel = 'DIFICIL' AND qtd_questoes = 80)  OR
    (nivel = 'EXTREMO' AND qtd_questoes = 120)
  )
) ENGINE = InnoDB;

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
  ativo         TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Exclusão lógica (RN04)',
  PRIMARY KEY (id),
  UNIQUE KEY uq_questoes_simulado_ordem (simulado_id, ordem),
  KEY idx_questoes_disciplina (disciplina_id),
  CONSTRAINT ck_questoes_gabarito CHECK (gabarito IN (0, 1)),
  CONSTRAINT fk_questoes_simulado
    FOREIGN KEY (simulado_id) REFERENCES simulados (id) ON DELETE RESTRICT,
  CONSTRAINT fk_questoes_disciplina
    FOREIGN KEY (disciplina_id) REFERENCES disciplinas (id) ON DELETE RESTRICT
) ENGINE = InnoDB;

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
  CONSTRAINT ck_tentativas_status CHECK (status IN ('EM_ANDAMENTO', 'FINALIZADA')),
  -- Critério Cebraspe: nota líquida = acertos − erros
  CONSTRAINT ck_tentativas_nota CHECK (nota_liquida IS NULL OR nota_liquida = acertos - erros),
  CONSTRAINT fk_tentativas_usuario
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE RESTRICT,
  CONSTRAINT fk_tentativas_simulado
    FOREIGN KEY (simulado_id) REFERENCES simulados (id) ON DELETE RESTRICT
) ENGINE = InnoDB;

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