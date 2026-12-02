# FDA: cibersegurança de dispositivos médicos

Use este pacote para perguntas sobre o que a FDA espera, em cibersegurança, de quem pede autorização para vender um dispositivo médico nos EUA (510(k), De Novo ou PMA) e de quem o mantém no mercado.

## O que há aqui
- **Orientação pré-mercado (03/02/2026):** o que entregar na submissão (plano de segurança, SBOM, modelagem de ameaças, testes) e as considerações do sistema de gestão da qualidade. Substitui a versão de 27/06/2025.
- **Orientação pós-mercado (28/12/2016):** como monitorar e tratar vulnerabilidades depois da venda, divulgação coordenada e quando uma correção precisa ser comunicada à FDA.
- **Orientação de software (14/06/2023):** o que a FDA espera da documentação de software de um dispositivo em qualquer submissão, inclusive o 510(k).
- **Orientação do 510(k) (28/07/2014):** como a FDA avalia a equivalência substancial.
- **SBOM, elementos mínimos (CISA e parceiros, 29/07/2026):** o que uma lista de componentes de software deve conter. Substitui a versão da NTIA de 2021.
- **Referências sem texto:** uma lista de normas e guias (ISO 14971, IEC 81001-5-1, AAMI TIR57 e SW96, IEC 62304, ISO 13485 e a rubrica de CVSS do MITRE) que a FDA cita, só com metadados. Diga que o texto não está na base.
- **Playbook de modelagem de ameaças (MITRE e MDIC, 2021):** como montar o modelo de ameaças de um dispositivo médico.
- **Seção 524B da lei (21 U.S.C. 360n-2):** a obrigação legal para "dispositivo cibernético": plano de monitoramento, processos de atualização e SBOM.
- **21 CFR Parte 807 (eCFR):** a Subparte E (§ 807.81 a 807.97) diz quando o 510(k) é exigido, o que ele deve conter e como é o resumo; o restante trata de registro de estabelecimento e listagem.
- **21 CFR Parte 820, QMSR (eCFR):** o regulamento do sistema de gestão da qualidade, em vigor desde 02/02/2026. Ele é curto porque incorpora a ISO 13485:2016 por referência.

## Como responder
1. Cite o documento, a data e a seção. Distinga o que é **lei ou regulamento** (524B, 21 CFR: obrigatório) do que é **orientação** (recomendação não vinculante da FDA, que também diz que pode ser seguida de outra forma).
2. Não afirme que um produto "está conforme", "foi aprovado" ou "pode ser vendido". Diga o que o documento pede e o que falta confirmar.
3. Para saber se um produto ou fabricante tem submissão 510(k) e qual foi a decisão, use `fda_510k_consultar` (consulta ao vivo). "Substantially Equivalent" não é prova de segurança.
4. Para vulnerabilidade específica, use `cve_consultar`; para a técnica do atacante, `mitre_tecnica`.

## Limites
- As normas pagas (ISO 13485, ISO 14971, IEC 62304, IEC 81001-5-1, AAMI TIR57 e SW96) são protegidas por direito autoral e não estão aqui; só há metadados em `referencias-sem-texto`. Sobre o conteúdo delas, diga que não está na base.
- Os textos do eCFR não são a edição oficial do CFR: confira a edição oficial antes de citar em documento formal. As orientações são de 2016 e de 02/2026 e a lei é a edição 2023 do US Code: confirme se houve revisão antes de afirmar vigência.
- Não é aconselhamento regulatório. Quem decide o que submeter é o fabricante, com assessoria especializada.
