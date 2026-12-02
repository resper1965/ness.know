-- OpenCRE (OWASP), ao vivo em www.opencre.org/rest/v1: liga o mesmo requisito entre padrões (ASVS, NIST, ISO 27001, CWE, CCM...). Só leitura, sem chave.
INSERT INTO fontes (id, nome, url, licenca, termos_url, atribuicao, exige_chave, modo, ordem, frequencia_min, ttl_horas) VALUES
  ('opencre', 'OpenCRE (OWASP)', 'https://www.opencre.org/', 'Projeto OWASP; dados abertos pela API pública. Ligações mantidas pela comunidade, podem citar versão antiga do padrão', 'https://www.opencre.org/docs', 'Open Common Requirement Enumeration (OpenCRE), OWASP: opencre.org.', 0, 'ao_vivo', 70, 1440, 24);
