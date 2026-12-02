# Desenvolvimento seguro (SSDLC)

Use este pacote para perguntas sobre desenvolvimento seguro de software: o que fazer em cada fase do ciclo de vida, como organizar a equipe e o processo, e como tratar vulnerabilidades de software.

## O que há aqui
- **NIST SP 800-218, SSDF versão 1.1 (fevereiro de 2022):** um conjunto de práticas de desenvolvimento seguro em quatro grupos: preparar a organização (PO), proteger o software (PS), produzir software bem protegido (PW) e responder a vulnerabilidades (RV). Cada prática tem um código (por exemplo, PO.1.1, PW.4.1, RV.1.1), tarefas e exemplos.
- **NIST SP 800-218A (julho de 2024):** o perfil do SSDF para desenvolvimento seguro de IA generativa e modelos de fundação, que acrescenta tarefas às práticas do SSDF.
- **OWASP ASVS 5.0.0 (maio de 2025):** requisitos de verificação de segurança de aplicações, organizados em capítulos e requisitos numerados (por exemplo, V6.2.1), para testar e verificar uma aplicação.
- **OWASP SAMM v2.0:** modelo de maturidade de desenvolvimento seguro, com funções de negócio, práticas de segurança, fluxos e níveis, para avaliar e melhorar um programa de desenvolvimento seguro.
- **OWASP ASVS 5.0.0, requisitos por capítulo:** os mesmos requisitos do PDF, um por linha, com código e nível (1, 2 ou 3). Prefira este documento para citar um requisito.
- **CycloneDX (ECMA-424):** o padrão de BOM (SBOM, CBOM, SaaSBOM e outros): visão geral e JSON Schema 1.7. Para o que cada campo significa, use o schema.
- **OWASP Agentic Skills Top 10 (v1.0-2026, incubadora):** riscos de segurança de skills de agentes de IA, com checklist e estudos de caso. É versão pública para revisão: diga que ainda pode mudar.
- **Para equivalência entre padrões** (ASVS, NIST, ISO 27001, CWE), use `opencre_consultar`; as ligações do OpenCRE podem citar o ASVS 4.0.3, então confira o código.
- **Referências sem texto:** SSDF 1.2 (rascunho), ISO/IEC 27034 e IEC 81001-5-1, só com metadados. Diga que o texto não está na base.

## Como responder
1. Cite o documento, a versão e o código da prática ou do requisito (por exemplo, "NIST SP 800-218, PW.7.1" ou "OWASP ASVS 5.0.0, V6.2.1"). Use só códigos que apareçam nos trechos recebidos.
2. Ao reproduzir ou resumir texto do OWASP (ASVS, SAMM, Agentic Skills), diga que é do OWASP. Não reescreva como se fosse da ness.
3. O SSDF é um conjunto de práticas voluntárias, não uma norma certificável. Não diga que uma empresa "está em conformidade com o SSDF" sem evidência: diga quais práticas o texto pede e o que falta confirmar.
4. Para dispositivo médico, o equivalente é o SPDF da FDA, que está no pacote de cibersegurança de dispositivos médicos (`fda-ciberseguranca-dm`), se estiver liberado.
5. Para o Microsoft SDL (Security Development Lifecycle), o Microsoft Threat Modeling Tool e o STRIDE, use `buscar_doc_oficial` com `produto: microsoft`: é consulta ao vivo à documentação oficial da Microsoft, não está carregado neste pacote. Cite o link que a ferramenta devolve.
6. Para vulnerabilidade específica, use `cve_consultar`; para a técnica do atacante, `mitre_tecnica`.

## Limites
- O SSDF 1.2 ainda é rascunho; a versão em vigor é a 1.1. Confira se virou final antes de afirmar.
- Não há BSIMM nesta base, e as normas pagas (ISO/IEC 27034, IEC 81001-5-1) só aparecem como metadados.
- Não é aconselhamento. Quem decide o processo é a organização, com assessoria especializada.
