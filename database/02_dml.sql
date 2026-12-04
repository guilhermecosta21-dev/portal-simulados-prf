-- ============================================================================
-- Projeto : Portal de Simulados PRF – Arquivo: database/seed.sql
-- Executar APÓS o ddl.sql. IDs explícitos para referências determinísticas.
-- ============================================================================
USE portal_simulados_prf;
SET NAMES utf8mb4;

START TRANSACTION;

-- ----------------------------------------------------------------------------
-- USUARIOS (6) – 1 Admin + 5 Alunos. "aluno@email.com" habilita o teste RF01-dup
-- ----------------------------------------------------------------------------
INSERT INTO usuarios (id, nome, email, senha_hash, perfil, criado_em) VALUES
(1, 'Administrador PRF', 'admin@prf.com',        '$2a$12$43kdI0kxluH2C3EqZfYUMuoUewVPC4/aA2JjIEbnnNCYk//Yh30Wm', 'Admin', '2026-11-01 09:00:00'),
(2, 'Ana Souza',         'aluno@email.com',      '$2a$12$n/Gr17d/GMM9Ph1N1xMcQObne0/bTf45OfkOsxB9NPnT.EbvaIeaW', 'Aluno', '2026-11-05 10:30:00'),
(3, 'Bruno Lima',        'bruno.aluno@email.com','$2a$12$cyjs7HBjZHv6j6HGKb4CUewg9CClbjJ1TujSIz8BluoASUfXZRoG2', 'Aluno', '2026-11-10 14:15:00'),
(4, 'Carla Mendes',      'carla.aluno@email.com','$2a$12$8UzKSbGKNK2iiRCJu7Hzg.qcG4LUdF2DWOvXLGg8lc/bANpB7ko2u', 'Aluno', '2026-11-15 08:45:00'),
(5, 'Diego Santos',      'diego.aluno@email.com','$2a$12$AU.yY7QglrUFiCtpZOISButZA3SsATrDpneZAmp956gUu9QqTYuF.', 'Aluno', '2026-11-20 19:20:00'),
(6, 'Eduarda Rocha',     'eduarda.aluno@email.com','$2a$12$A6LmBf4ZQ5mMONamZyL5vu6RPSNeLwWlLs1JJWIyWLMrGO4UAUN3S','Aluno', '2026-11-25 11:00:00');

-- ----------------------------------------------------------------------------
-- DISCIPLINAS (9) – mesmas matérias do protótipo front-end
-- ----------------------------------------------------------------------------
INSERT INTO disciplinas (id, codigo, nome) VALUES
(1, 'PORT',      'Língua Portuguesa'),
(2, 'DIR_ADM',   'Direito Administrativo'),
(3, 'DIR_CONST', 'Direito Constitucional'),
(4, 'LEG_PRF',   'Legislação PRF & CTB'),
(5, 'ETICA',     'Ética no Serviço Público'),
(6, 'ADM_MAT',   'Administração & Materiais'),
(7, 'ARQ',       'Arquivologia'),
(8, 'INF',       'Noções de Informática'),
(9, 'RLM',       'Raciocínio Lógico');

-- ----------------------------------------------------------------------------
-- SIMULADOS (5) – Apenas o Simulado 01 está publicado (RN04: 30/30 questões).
-- Simulado 02: rascunho com 29/30 → cenário RF05 "cadastrar a 30ª questão".
-- 03/04/05: rascunhos vazios para testar publicação/regras de nível.
-- ----------------------------------------------------------------------------
INSERT INTO simulados (id, titulo, descricao, nivel, qtd_questoes, publicado) VALUES
(1, 'Simulado 01', 'Nível Fácil: 30 itens Cebraspe cobrindo todas as disciplinas do edital.', 'FACIL',   30,  1),
(2, 'Simulado 02', 'Nível Fácil: rascunho com 29 de 30 questões (aguardando publicação).',    'FACIL',   30,  0),
(3, 'Simulado 03', 'Nível Médio: 50 itens (em construção pelo Admin).',                       'MEDIO',   50,  0),
(4, 'Simulado 04', 'Nível Difícil: 80 itens (em construção pelo Admin).',                     'DIFICIL', 80,  0),
(5, 'Simulado 05', 'Nível Extremo: 120 itens (em construção pelo Admin).',                    'EXTREMO', 120, 0);

-- ----------------------------------------------------------------------------
-- QUESTOES – Simulado 01 (30 itens, ids 1–30, ordem 1–30) → PUBLICADO (30/30)
-- Distribuição: PORT 5 | DIR_ADM 4 | DIR_CONST 4 | LEG_PRF 3 | ETICA 3
--               ADM_MAT 3 | ARQ 2 | INF 3 | RLM 3
-- ----------------------------------------------------------------------------
INSERT INTO questoes (id, simulado_id, disciplina_id, ordem, enunciado, gabarito, comentario) VALUES
(1,  1, 1, 1,  'Na frase "Fazem dois anos que não estudo", a forma verbal está de acordo com a norma-padrão.', 0, 'O verbo fazer, indicando tempo decorrido, é impessoal: "Faz dois anos".'),
(2,  1, 1, 2,  'Em "Os candidatos que estudaram foram aprovados", a oração "que estudaram" é adjetiva restritiva e não deve ser isolada por vírgulas.', 1, 'Oração adjetiva restritiva dispensa vírgulas.'),
(3,  1, 1, 3,  'Em "Entregou o documento à servidora", o acento grave indica a fusão da preposição "a" com o artigo definido feminino "a".', 1, 'Crase = preposição a + artigo a.'),
(4,  1, 1, 4,  'Na frase "Assisti o filme sobre a PRF", a regência verbal está de acordo com a norma-padrão.', 0, 'Assistir, no sentido de ver, exige preposição: "Assisti ao filme".'),
(5,  1, 1, 5,  'A substituição de "embora" por "conquanto" preserva o sentido concessivo do período.', 1, 'Ambas são conjunções concessivas.'),
(6,  1, 2, 6,  'A administração pública direta e indireta obedecerá aos princípios de legalidade, impessoalidade, moralidade, publicidade e eficiência.', 1, 'Princípios expressos do art. 37, caput, da CF (LIMPE).'),
(7,  1, 2, 7,  'O ato administrativo vinculado confere ao agente ampla liberdade de escolha quanto ao conteúdo e à conveniência da prática do ato.', 0, 'Liberdade de conveniência/oportunidade é característica do ato discricionário.'),
(8,  1, 2, 8,  'A revogação de ato administrativo recai sobre atos ilegais e produz efeitos retroativos (ex tunc).', 0, 'Revogação: mérito, efeitos ex nunc. Ilegalidade gera anulação (ex tunc).'),
(9,  1, 2, 9,  'Servidor público estável só perderá o cargo mediante sentença judicial transitada em julgado, processo administrativo com ampla defesa ou avaliação periódica de desempenho, na forma de lei complementar.', 1, 'Hipóteses do art. 41, §1º, da CF.'),
(10, 1, 3, 10, 'São fundamentos da República a soberania, a cidadania, a dignidade da pessoa humana, os valores sociais do trabalho e da livre iniciativa e o pluralismo político.', 1, 'Fundamentos do art. 1º da CF/1988.'),
(11, 1, 3, 11, 'A casa é asilo inviolável do indivíduo, ninguém nela podendo penetrar sem consentimento do morador, salvo em flagrante delito ou desastre, ou para prestar socorro, ou, durante o dia, por determinação judicial.', 1, 'Texto do art. 5º, XI, da CF.'),
(12, 1, 3, 12, 'Os direitos e garantias fundamentais previstos na Constituição possuem caráter absoluto, não admitindo qualquer restrição.', 0, 'Vigora a relatividade dos direitos fundamentais; não há caráter absoluto.'),
(13, 1, 3, 13, 'Compete privativamente à União legislar sobre trânsito e transporte.', 1, 'Art. 22, XI, da CF.'),
(14, 1, 4, 14, 'A Polícia Rodoviária Federal, órgão permanente, organizado e mantido pela União e estruturado em carreira, destina-se, na forma da lei, ao patrulhamento ostensivo das rodovias federais.', 1, 'Art. 144, §2º, da CF.'),
(15, 1, 4, 15, 'Conduzir veículo com capacidade psicomotora alterada por influência de álcool é conduta admitida pelo CTB quando o condutor se recusa a realizar o teste do etilômetro.', 0, 'Infração gravíssima (art. 165); a recusa também é infração (art. 165-A).'),
(16, 1, 4, 16, 'A apreensão da CNH é uma das penalidades previstas no CTB para infrações de trânsito.', 0, 'Apreensão é medida administrativa (art. 269); penalidades estão no art. 256.'),
(17, 1, 5, 17, 'A moralidade administrativa é princípio expresso no art. 37 da CF e seu desrespeito pode configurar ato de improbidade administrativa.', 1, 'Moralidade é princípio constitucional; violação pode gerar improbidade.'),
(18, 1, 5, 18, 'No serviço público, o sigilo é a regra geral e a publicidade constitui exceção.', 0, 'A publicidade é a regra; o sigilo é exceção (CF, art. 5º, XXXIII; LAI).'),
(19, 1, 5, 19, 'O servidor público que retardar indevidamente a prestação de serviço em razão de atitude pessoal poderá responder por infração ético-disciplinar.', 1, 'Vedação prevista no Decreto nº 1.171/1994.'),
(20, 1, 6, 20, 'Na gestão de estoques, o método PEPS (primeiro que entra, primeiro que sai) é especialmente indicado para materiais perecíveis ou com prazo de validade.', 1, 'PEPS evita vencimento de itens antigos no estoque.'),
(21, 1, 6, 21, 'O almoxarifado tem como função guardar e conservar materiais, sendo dispensável o controle de entradas e saídas quando os itens são de baixo valor.', 0, 'Todo material sob guarda exige controle de movimentação, independentemente do valor.'),
(22, 1, 6, 22, 'Na curva ABC, os itens classe A representam pequena parcela da quantidade de itens e grande parcela do valor financeiro do estoque.', 1, 'Classe A: poucos itens, alto valor — prioridade de controle.'),
(23, 1, 7, 23, 'Documentos de arquivo corrente são aqueles de uso frequente, vinculados às atividades em curso na instituição.', 1, 'Primeira idade da teoria das três idades.'),
(24, 1, 7, 24, 'A tabela de temporalidade define prazos de guarda e a destinação final dos documentos, podendo prever eliminação ou recolhimento ao arquivo permanente.', 1, 'Instrumento central da gestão de documentos.'),
(25, 1, 8, 25, 'No Microsoft Excel, a fórmula =SOMA(A1:A5) totaliza os valores contidos no intervalo de A1 até A5.', 1, 'O operador dois-pontos define intervalo contíguo.'),
(26, 1, 8, 26, 'Phishing é uma técnica de segurança utilizada para criptografar arquivos do usuário contra acessos indevidos.', 0, 'Phishing é fraude para窃取 credenciais/dados, não mecanismo de proteção.'),
(27, 1, 8, 27, 'O protocolo HTTPS utiliza camada de criptografia (TLS/SSL), proporcionando confidencialidade na comunicação entre navegador e servidor.', 1, 'HTTPS = HTTP sobre TLS.'),
(28, 1, 9, 28, 'A negação da proposição "Todos os candidatos estudam" é "Nenhum candidato estuda".', 0, 'A negação é "Pelo menos um candidato não estuda".'),
(29, 1, 9, 29, 'Se todo A é B e todo B é C, então, necessariamente, todo A é C.', 1, 'Silogismo válido (transitividade de conjuntos).'),
(30, 1, 9, 30, 'A proposição "Se chove, então a pista fica molhada" é logicamente equivalente a "Se a pista não está molhada, então não chove".', 1, 'Contrapositiva: equivalência válida de P→Q.');

-- ----------------------------------------------------------------------------
-- QUESTOES – Simulado 02 (29 itens, ids 31–59) → RASCUNHO 29/30 (cenário RF05)
-- ----------------------------------------------------------------------------
INSERT INTO questoes (id, simulado_id, disciplina_id, ordem, enunciado, gabarito, comentario) VALUES
(31, 2, 1, 1,  'Em "Vende-se casas", a concordância verbal está correta segundo a norma-padrão.', 0, 'Partícula apassivadora: o correto é "Vendem-se casas".'),
(32, 2, 1, 2,  'O plural do substantivo "cidadão" é "cidadãos".', 1, 'Cidadão faz plural em -ãos.'),
(33, 2, 1, 3,  'Em "Ele falou que vai chegar cedo", a oração destacada é subordinada substantiva objetiva direta.', 1, 'Complementa o verbo falar sem preposição (falou o quê?).'),
(34, 2, 1, 4,  'A palavra "inconstitucional" é formada por derivação prefixal.', 1, 'Acréscimo do prefixo in- ao radical constitucional.'),
(35, 2, 2, 5,  'A desconcentração administrativa cria novas pessoas jurídicas, enquanto a descentralização distribui competências internamente na mesma pessoa jurídica.', 0, 'Conceitos invertidos: descentralização cria entidades; desconcentração distribui internamente.'),
(36, 2, 2, 6,  'O poder de polícia permite à Administração condicionar e restringir o uso de bens e atividades particulares em benefício do interesse coletivo.', 1, 'Conceito do art. 78 do CTN, aplicado ao poder de polícia administrativo.'),
(37, 2, 2, 7,  'A responsabilidade civil do Estado por danos causados por seus agentes a terceiros é, em regra, subjetiva, exigindo comprovação de dolo ou culpa.', 0, 'É objetiva (art. 37, §6º, CF), baseada no risco administrativo.'),
(38, 2, 3, 8,  'A Constituição Federal de 1988 pode ser emendada durante intervenção federal, estado de defesa ou estado de sítio.', 0, 'Vedação expressa do art. 60, §1º, da CF.'),
(39, 2, 3, 9,  'O mandado de segurança coletivo pode ser impetrado por partido político com representação no Congresso Nacional.', 1, 'Legitimado pelo art. 5º, LXX, "a", da CF.'),
(40, 2, 3, 10, 'É livre a expressão da atividade intelectual, artística, científica e de comunicação, independentemente de censura ou licença.', 1, 'Art. 5º, IX, da CF.'),
(41, 2, 4, 11, 'Compete à PRF, no âmbito das rodovias federais, executar o patrulhamento ostensivo e fiscalizar o cumprimento da legislação de trânsito.', 1, 'Atribuição constitucional e legal da PRF.'),
(42, 2, 4, 12, 'O condutor envolvido em acidente de trânsito sem vítima pode ausentar-se do local para fugir à responsabilidade sem qualquer consequência legal.', 0, 'Afastar-se do local para fugir à responsabilidade penal/civil é crime (art. 305 do CTB).'),
(43, 2, 4, 13, 'Nas rodovias de pista dupla onde não houver sinalização de velocidade, a velocidade máxima para automóveis é de 110 km/h.', 1, 'Art. 61, §1º, do CTB.'),
(44, 2, 5, 14, 'A cortesia no trato com o público é dever do servidor público federal segundo o Decreto nº 1.171/1994.', 1, 'Dever de urbanidade previsto no código de ética.'),
(45, 2, 5, 15, 'O servidor público pode utilizar seu cargo para obter vantagem pessoal, desde que não cause prejuízo ao erário.', 0, 'Obter vantagem pessoal pelo cargo é vedado em qualquer hipótese.'),
(46, 2, 5, 16, 'Os fatos e atos verificados na conduta do dia a dia da vida privada do servidor poderão acrescer ou diminuir o seu bom conceito na vida funcional.', 1, 'Regra expressa do Decreto nº 1.171/1994.'),
(47, 2, 6, 17, 'O ponto de pedido é o nível de estoque que, ao ser atingido, dispara nova aquisição do material.', 1, 'Conceito clássico de gestão de estoques.'),
(48, 2, 6, 18, 'Materiais de consumo são aqueles que, em razão do uso, não perdem sua identidade física e podem ser utilizados por mais de dois anos.', 0, 'Essa é a definição de material permanente; consumo perde identidade/durabilidade limitada.'),
(49, 2, 6, 19, 'A gestão de compras públicas deve observar princípios como isonomia, economicidade e vinculação ao instrumento convocatório.', 1, 'Princípios das contratações públicas.'),
(50, 2, 7, 20, 'Arquivos intermediários guardam documentos de uso pouco frequente, que aguardam destinação final.', 1, 'Segunda idade da teoria das três idades.'),
(51, 2, 7, 21, 'Documentos de arquivo permanente podem ser eliminados após dez anos de guarda.', 0, 'Documentos permanentes são inalienáveis e imprescritíveis; eliminação é vedada.'),
(52, 2, 7, 22, 'O método alfabético de arquivamento é considerado indireto, pois exige índice auxiliar para localizar documentos.', 0, 'O alfabético é método direto; o índice é necessário nos métodos indiretos (ex.: numérico).'),
(53, 2, 8, 23, 'No Windows, o atalho Ctrl+Z desfaz a última ação realizada.', 1, 'Atalho padrão de desfazer.'),
(54, 2, 8, 24, 'Um firewall tem como função principal acelerar a conexão de internet do usuário.', 0, 'Firewall filtra e controla o tráfego de rede, não acelera conexão.'),
(55, 2, 8, 25, 'O protocolo SMTP está relacionado ao envio de mensagens de correio eletrônico.', 1, 'SMTP é o protocolo de transferência/envio de e-mails.'),
(56, 2, 8, 26, 'Backup é a cópia de segurança de dados, utilizada para recuperação em caso de perda ou falha.', 1, 'Definição de cópia de segurança.'),
(57, 2, 9, 27, 'A proposição composta "P e Q" é verdadeira somente quando P e Q forem ambas verdadeiras.', 1, 'Tabela-verdade da conjunção.'),
(58, 2, 9, 28, 'Na sequência lógica 2, 4, 8, 16, ..., o próximo termo é 24.', 0, 'Cada termo é o dobro do anterior: o próximo é 32.'),
(59, 2, 9, 29, 'Se "Alguns A são B" é verdadeira, então "Nenhum A é B" é necessariamente falsa.', 1, 'Proposições contraditórias: não podem ser ambas verdadeiras.');

-- ----------------------------------------------------------------------------
-- TENTATIVAS (5)
-- T1 Ana: FINALIZADA 20/6/4 → nota 14 (cenário exato do RF04)
-- T2 Bruno: EM_ANDAMENTO com 10 respostas (cenário RF03 – retomada)
-- T3 Carla: FINALIZADA 15/10/5 → nota 5
-- T4 Diego: EM_ANDAMENTO recém-iniciada (0 respostas)
-- T5 Eduarda: FINALIZADA 28/2/0 → nota 26
-- ----------------------------------------------------------------------------
INSERT INTO tentativas (id, usuario_id, simulado_id, status, iniciada_em, finalizada_em, tempo_segundos, acertos, erros, em_branco, nota_liquida) VALUES
(1, 2, 1, 'FINALIZADA',   '2026-12-01 19:00:00', '2026-12-01 19:42:00', 2520, 20, 6,  4, 14),
(2, 3, 1, 'EM_ANDAMENTO', '2026-12-03 20:10:00', NULL,                  900,  NULL, NULL, NULL, NULL),
(3, 4, 1, 'FINALIZADA',   '2026-12-02 18:00:00', '2026-12-02 18:50:00', 3000, 15, 10, 5, 5),
(4, 5, 1, 'EM_ANDAMENTO', '2026-12-04 08:00:00', NULL,                  45,   NULL, NULL, NULL, NULL),
(5, 6, 1, 'FINALIZADA',   '2026-12-03 19:00:00', '2026-12-03 19:45:00', 2700, 28, 2,  0, 26);

-- ----------------------------------------------------------------------------
-- RESPOSTAS (91) – ausência de linha = questão em branco
-- ----------------------------------------------------------------------------
-- T1 (Ana): brancos nas questões 8, 16, 21 e 28; erros em 1, 7, 12, 15, 24, 26
INSERT INTO respostas (tentativa_id, questao_id, resposta) VALUES
(1,1,1),(1,2,1),(1,3,1),(1,4,0),(1,5,1),
(1,6,1),(1,7,1),(1,9,1),(1,10,1),(1,11,1),
(1,12,1),(1,13,1),(1,14,1),(1,15,1),(1,17,1),
(1,18,0),(1,19,1),(1,20,1),(1,22,1),(1,23,1),
(1,24,0),(1,25,1),(1,26,1),(1,27,1),(1,29,1),
(1,30,1);

-- T2 (Bruno): 10 primeiras questões respondidas, tentativa em andamento
INSERT INTO respostas (tentativa_id, questao_id, resposta) VALUES
(2,1,1),(2,2,1),(2,3,0),(2,4,0),(2,5,1),
(2,6,1),(2,7,1),(2,8,0),(2,9,1),(2,10,0);

-- T3 (Carla): brancos em 5, 10, 15, 20, 25
INSERT INTO respostas (tentativa_id, questao_id, resposta) VALUES
(3,1,1),(3,2,0),(3,3,1),(3,4,0),(3,6,0),
(3,7,1),(3,8,0),(3,9,1),(3,11,0),(3,12,1),
(3,13,1),(3,14,1),(3,16,1),(3,17,0),(3,18,0),
(3,19,1),(3,21,1),(3,22,1),(3,23,1),(3,24,1),
(3,26,1),(3,27,1),(3,28,0),(3,29,1),(3,30,1);

-- T5 (Eduarda): todas respondidas; erros apenas nas questões 4 e 28
INSERT INTO respostas (tentativa_id, questao_id, resposta) VALUES
(5,1,0),(5,2,1),(5,3,1),(5,4,1),(5,5,1),
(5,6,1),(5,7,0),(5,8,0),(5,9,1),(5,10,1),
(5,11,1),(5,12,0),(5,13,1),(5,14,1),(5,15,0),
(5,16,0),(5,17,1),(5,18,0),(5,19,1),(5,20,1),
(5,21,0),(5,22,1),(5,23,1),(5,24,1),(5,25,1),
(5,26,0),(5,27,1),(5,28,1),(5,29,1),(5,30,1);

COMMIT;

-- ----------------------------------------------------------------------------
-- VERIFICAÇÕES RÁPIDAS (executar após o seed)
-- ----------------------------------------------------------------------------
-- 1) Mínimo de 5 registros por tabela
SELECT 'usuarios' AS tabela, COUNT(*) AS total FROM usuarios
UNION ALL SELECT 'disciplinas', COUNT(*) FROM disciplinas
UNION ALL SELECT 'simulados',   COUNT(*) FROM simulados
UNION ALL SELECT 'questoes',    COUNT(*) FROM questoes
UNION ALL SELECT 'tentativas',  COUNT(*) FROM tentativas
UNION ALL SELECT 'respostas',   COUNT(*) FROM respostas;

-- 2) Conferência do RF04: recalcula o placar da tentativa 1 a partir das respostas
SELECT t.id, t.acertos, t.erros, t.em_branco, t.nota_liquida,
       SUM(r.resposta = q.gabarito)  AS acertos_recalculados,
       SUM(r.resposta <> q.gabarito) AS erros_recalculados,
       30 - COUNT(r.id)              AS branco_recalculado
FROM tentativas t
JOIN questoes q  ON q.simulado_id = t.simulado_id
LEFT JOIN respostas r ON r.tentativa_id = t.id AND r.questao_id = q.id
WHERE t.id = 1
GROUP BY t.id;