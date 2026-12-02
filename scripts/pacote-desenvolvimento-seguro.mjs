#!/usr/bin/env node
// Monta a pasta do pacote "Desenvolvimento seguro (SSDLC)" a partir das fontes oficiais do NIST, pronta para carregar-pacote.mjs.
//
// Uso: node scripts/pacote-desenvolvimento-seguro.mjs <pasta-do-pacote>
//   ex.: node scripts/pacote-desenvolvimento-seguro.mjs C:\dev\pacotes\desenvolvimento-seguro
//        node scripts/carregar-pacote.mjs C:\dev\pacotes\desenvolvimento-seguro https://know.ness.com.br --sincronizar
//
// Baixa o NIST SP 800-218 (SSDF 1.1) e o SP 800-218A (perfil para IA generativa). Licença: o próprio PDF diz que a publicação "is not subject to
// copyright in the United States" e que a atribuição ao NIST é apreciada (lido em 02/12/2026). Não entram: o SSDF 1.2 (ainda rascunho, vira
// verbete) e OWASP SAMM/ASVS e BSIMM (CC BY-SA: pendente de decisão do dono sobre a obrigação de manter a mesma licença).
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { baixar } from "./pacote-fda.mjs";

const PACOTE = {
  slug: "desenvolvimento-seguro",
  nome: "Desenvolvimento seguro (SSDLC)",
  descricao: "Práticas de desenvolvimento seguro de software: o SSDF do NIST (SP 800-218) e o seu perfil para IA generativa (SP 800-218A).",
  versao: "2026-12",
};

export const REFERENCIAS_SEM_TEXTO = [
  { titulo: "NIST SP 800-218 Rev. 1: Secure Software Development Framework (SSDF) Version 1.2", emissor: "NIST", edicao: "rascunho público inicial de 17/12/2025; comentários encerrados em 30/01/2026", escopo: "Revisão do SSDF 1.1. Ainda é rascunho: a versão final em vigor é a 1.1.", motivo: "rascunho, ainda não é a versão final", fonte: "https://csrc.nist.gov/pubs/sp/800/218/r1/ipd" },
  { titulo: "OWASP SAMM e OWASP ASVS", emissor: "OWASP", edicao: "confira a vigente", escopo: "Modelo de maturidade de desenvolvimento seguro (SAMM) e requisitos de verificação de segurança de aplicações (ASVS).", motivo: "licença Creative Commons de compartilhamento pela mesma licença: a decisão de incluir o texto está pendente", fonte: "https://owaspsamm.org" },
  { titulo: "ISO/IEC 27034: Application security", emissor: "ISO e IEC", edicao: "confira a vigente", escopo: "Segurança de aplicações ao longo do ciclo de vida.", motivo: "norma paga (ISO e IEC)", fonte: "https://www.iso.org" },
  { titulo: "IEC 81001-5-1: Health software and health IT systems safety, effectiveness and security: Part 5-1: Security: Activities in the product life cycle", emissor: "IEC", edicao: "2021 (confira a vigente)", escopo: "Atividades de segurança no ciclo de vida de software de saúde; é a referência de SSDLC para dispositivo médico.", motivo: "norma paga (IEC)", fonte: "https://www.iec.ch" },
];

export function verbetes() {
  const itens = REFERENCIAS_SEM_TEXTO.map(
    (r) => `## ${r.titulo}\\n\\n- Emissor: ${r.emissor}\\n- Edição: ${r.edicao}\\n- Escopo: ${r.escopo}\\n- Fonte oficial: ${r.fonte}\\n- Texto: **não está na base** (${r.motivo}). Diga isso ao usuário e indique a fonte oficial; não responda de memória sobre o conteúdo.\\n`,
  ).join("\\n");
  return `# Referências de desenvolvimento seguro que não estão na base\\n\\nEste documento lista referências importantes cujo texto a ness. não incluiu. Há só metadados.\\n\\n${itens}`;
}

const INSTRUCOES = `# Desenvolvimento seguro (SSDLC)

Use este pacote para perguntas sobre desenvolvimento seguro de software: o que fazer em cada fase do ciclo de vida, como organizar a equipe e o processo, e como tratar vulnerabilidades de software.

## O que há aqui
- **NIST SP 800-218, SSDF versão 1.1 (fevereiro de 2022):** um conjunto de práticas de desenvolvimento seguro em quatro grupos: preparar a organização (PO), proteger o software (PS), produzir software bem protegido (PW) e responder a vulnerabilidades (RV). Cada prática tem um código (por exemplo, PO.1.1, PW.4.1, RV.1.1), tarefas e exemplos.
- **NIST SP 800-218A (julho de 2024):** o perfil do SSDF para desenvolvimento seguro de IA generativa e modelos de fundação, que acrescenta tarefas às práticas do SSDF.
- **Referências sem texto:** SSDF 1.2 (rascunho), OWASP SAMM e ASVS, ISO/IEC 27034 e IEC 81001-5-1, só com metadados. Diga que o texto não está na base.

## Como responder
1. Cite o documento, a versão e o código da prática (por exemplo, "NIST SP 800-218, PW.7.1"). Use só códigos que apareçam nos trechos recebidos.
2. O SSDF é um conjunto de práticas voluntárias, não uma norma certificável. Não diga que uma empresa "está em conformidade com o SSDF" sem evidência: diga quais práticas o texto pede e o que falta confirmar.
3. Para dispositivo médico, o equivalente é o SPDF da FDA, que está no pacote de cibersegurança de dispositivos médicos (\`fda-ciberseguranca-dm\`), se estiver liberado.
4. Para vulnerabilidade específica, use \`cve_consultar\`; para a técnica do atacante, \`mitre_tecnica\`.

## Limites
- O SSDF 1.2 ainda é rascunho; a versão em vigor é a 1.1. Confira se virou final antes de afirmar.
- Não há OWASP SAMM, ASVS nem BSIMM nesta base, e as normas pagas (ISO/IEC 27034, IEC 81001-5-1) só aparecem como metadados.
- Não é aconselhamento. Quem decide o processo é a organização, com assessoria especializada.
`;

export async function montar(pasta) {
  await mkdir(pasta, { recursive: true });
  const documentos = [];
  const pdf = async (arquivo, url, meta) => {
    const b = await baixar(url);
    if (b.subarray(0, 5).toString() !== "%PDF-") throw new Error(`${url} não devolveu um PDF`);
    await writeFile(join(pasta, arquivo), b);
    documentos.push({ arquivo, ...meta, fonte: url });
  };
  await pdf("nist-sp-800-218-ssdf-1.1.pdf", "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-218.pdf", { titulo: "NIST SP 800-218: Secure Software Development Framework (SSDF) Version 1.1 (02/2022)", tipo: "framework", versao: "1.1 (2022-02)", vigencia: "vigente; a revisão 1.2 ainda é rascunho (17/12/2025)" });
  await pdf("nist-sp-800-218a-ia-generativa.pdf", "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-218A.pdf", { titulo: "NIST SP 800-218A: Secure Software Development Practices for Generative AI and Dual-Use Foundation Models: An SSDF Community Profile (07/2024)", tipo: "framework", versao: "2024-07", vigencia: "vigente na data da carga; confirme se houve revisão" });
  await writeFile(join(pasta, "referencias-sem-texto.md"), verbetes());
  documentos.push({ arquivo: "referencias-sem-texto.md", titulo: "Referências de desenvolvimento seguro que não estão na base (só metadados)", tipo: "referência", versao: "2026-12", vigencia: "lista de 02/12/2026", fonte: "https://csrc.nist.gov/pubs/sp/800/218/final" });
  await writeFile(join(pasta, "pacote.json"), JSON.stringify(PACOTE, null, 2));
  await writeFile(join(pasta, "instrucoes.md"), INSTRUCOES);
  await writeFile(join(pasta, "documentos.json"), JSON.stringify(documentos, null, 2));
  return documentos.length;
}

if (process.argv[1]?.endsWith("pacote-desenvolvimento-seguro.mjs")) {
  const pasta = process.argv[2];
  if (!pasta) {
    console.error("uso: node scripts/pacote-desenvolvimento-seguro.mjs <pasta-do-pacote>");
    process.exit(1);
  }
  const n = await montar(pasta);
  console.log(`${n} documentos em ${pasta}. Agora: node scripts/carregar-pacote.mjs ${pasta} <url-do-app> --sincronizar`);
}
