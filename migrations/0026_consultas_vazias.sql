-- Consultas de buscar_conhecimento sem resultado, por dia: mostra onde falta conteúdo. Só o texto da pergunta (até 120 caracteres), sem chave nem pessoa.
CREATE TABLE consultas_vazias (
  dia TEXT NOT NULL,
  consulta TEXT NOT NULL,
  pacotes TEXT NOT NULL,
  chamadas INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (dia, consulta, pacotes)
);
