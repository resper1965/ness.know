#!/usr/bin/env node
// Monta a pasta do pacote "Desenvolvimento seguro (SSDLC)" a partir das fontes oficiais do NIST, pronta para carregar-pacote.mjs.
//
// Uso: node scripts/pacote-desenvolvimento-seguro.mjs <pasta-do-pacote>
//   ex.: node scripts/pacote-desenvolvimento-seguro.mjs C:\dev\pacotes\desenvolvimento-seguro
//        node scripts/carregar-pacote.mjs C:\dev\pacotes\desenvolvimento-seguro https://know.ness.com.br --sincronizar
//
// Baixa o NIST SP 800-218 (SSDF 1.1), o SP 800-218A (perfil para IA generativa), o OWASP ASVS 5.0.0 e o OWASP SAMM v2.0. Licença do NIST: o próprio PDF diz que a publicação "is not subject to
// copyright in the United States" e que a atribuição ao NIST é apreciada (lido em 02/12/2026). Não entram: o SSDF 1.2 (ainda rascunho, vira
// verbete) e o BSIMM (licença não lida). OWASP ASVS e SAMM são CC BY-SA 4.0 (o PDF do ASVS e o site do SAMM dizem isso; lido em 02/12/2026): entram sem alteração, com a licença no título de cada documento, porque a licença exige comunicar os termos a quem reutiliza.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { gravarDocumentos, instrucoesDe } from "./lib/pacote.mjs";
import { baixar } from "./pacote-fda.mjs";

const ASVS_JSON = "https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.json";

const PACOTE = {
  slug: "desenvolvimento-seguro",
  nome: "Desenvolvimento seguro (SSDLC)",
  descricao: "Práticas de desenvolvimento seguro de software: o SSDF do NIST (SP 800-218) e o seu perfil para IA generativa (SP 800-218A).",
  versao: "2026-12",
};

export const REFERENCIAS_SEM_TEXTO = [
  { titulo: "NIST SP 800-218 Rev. 1: Secure Software Development Framework (SSDF) Version 1.2", emissor: "NIST", edicao: "rascunho público inicial de 17/12/2025; comentários encerrados em 30/01/2026", escopo: "Revisão do SSDF 1.1. Ainda é rascunho: a versão final em vigor é a 1.1.", motivo: "rascunho, ainda não é a versão final", fonte: "https://csrc.nist.gov/pubs/sp/800/218/r1/ipd" },
  { titulo: "Microsoft SDL: Threat Modeling (página do site de engenharia de segurança da Microsoft)", emissor: "Microsoft", edicao: "página viva", escopo: "Ponto de entrada da Microsoft para modelagem de ameaças no SDL: o Threat Modeling Tool e o método STRIDE. A documentação equivalente está no Microsoft Learn, que a base consulta ao vivo com buscar_doc_oficial.", motivo: "conteúdo do site da Microsoft, termos de uso não lidos; a página não pôde ser lida por consulta automática", fonte: "https://www.microsoft.com/en-us/securityengineering/sdl/threatmodeling" },
  { titulo: "ISO/IEC 27034: Application security", emissor: "ISO e IEC", edicao: "confira a vigente", escopo: "Segurança de aplicações ao longo do ciclo de vida.", motivo: "norma paga (ISO e IEC)", fonte: "https://www.iso.org" },
  { titulo: "IEC 81001-5-1: Health software and health IT systems safety, effectiveness and security: Part 5-1: Security: Activities in the product life cycle", emissor: "IEC", edicao: "2021 (confira a vigente)", escopo: "Atividades de segurança no ciclo de vida de software de saúde; é a referência de SSDLC para dispositivo médico.", motivo: "norma paga (IEC)", fonte: "https://www.iec.ch" },
];

/** ASVS 5.0.0 (JSON oficial) em Markdown: um bloco por capítulo, um requisito por linha com código e nível. */
export function asvsParaMarkdown(j) {
  const capitulos = (j.Requirements ?? []).map((c) => {
    const secoes = (c.Items ?? []).map((s) => `### ${s.Shortcode} ${s.Name}\n\n${(s.Items ?? []).map((r) => `- **${r.Shortcode}** (nível ${r.L}): ${r.Description}`).join("\n")}`).join("\n\n");
    const indice = (c.Items ?? []).map((s) => `${s.Shortcode} ${s.Name}`).join("; ");
    return `## ${c.Shortcode} ${c.Name}\n\nCapítulo ${c.Shortcode} do ASVS (${c.Name}). Seções: ${indice}.\n\n${secoes}`;
  });
  return `# OWASP ASVS ${j.Version}: requisitos por capítulo\n\nCada requisito traz o código e o nível de verificação (1, 2 ou 3). Fonte: JSON oficial do OWASP ASVS ${j.Version}.\n\n${capitulos.join("\n\n")}\n`;
}

const texto = async (url) => (await baixar(url)).toString("utf8");

export function verbetes() {
  const itens = REFERENCIAS_SEM_TEXTO.map(
    (r) => `## ${r.titulo}\\n\\n- Emissor: ${r.emissor}\\n- Edição: ${r.edicao}\\n- Escopo: ${r.escopo}\\n- Fonte oficial: ${r.fonte}\\n- Texto: **não está na base** (${r.motivo}). Diga isso ao usuário e indique a fonte oficial; não responda de memória sobre o conteúdo.\\n`,
  ).join("\\n");
  return `# Referências de desenvolvimento seguro que não estão na base\\n\\nEste documento lista referências importantes cujo texto a ness. não incluiu. Há só metadados.\\n\\n${itens}`;
}

const INSTRUCOES = instrucoesDe("desenvolvimento-seguro");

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
  await pdf("owasp-asvs-5.0.0-en.pdf", "https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/OWASP_Application_Security_Verification_Standard_5.0.0_en.pdf", { titulo: "OWASP ASVS: Application Security Verification Standard 5.0.0 (05/2025), CC BY-SA 4.0, © The OWASP Foundation", tipo: "padrão", versao: "5.0.0 (2025-05)", vigencia: "vigente na data da carga; licença CC BY-SA 4.0: cite o OWASP e a licença ao reproduzir" });
  // O PDF do SAMM fica numa pasta do Google Drive indicada pelo site do projeto: se o download falhar, o pacote sai sem ele, com aviso.
  try {
    await pdf("owasp-samm-2.0.pdf", "https://drive.google.com/uc?export=download&id=1cI3Qzfrly_X89z7StLWI5p_Jfqs0-OZv", { titulo: "OWASP SAMM v2.0: Software Assurance Maturity Model, CC BY-SA 4.0, © The OWASP Foundation", tipo: "framework", versao: "2.0", vigencia: "vigente na data da carga; licença CC BY-SA 4.0: cite o OWASP e a licença ao reproduzir" });
  } catch (e) {
    console.log(`AVISO: PDF do OWASP SAMM não baixado (${e.message}). Baixe-o em https://owaspsamm.org/model/ , salve como owasp-samm-2.0.pdf na pasta e acrescente-o ao documentos.json.`);
  }
  const md = async (arquivo, url, meta, converter = (t) => t) => {
    try {
      await writeFile(join(pasta, arquivo), converter(await texto(url)));
      documentos.push({ arquivo, ...meta, fonte: url, lido_em: new Date().toISOString().slice(0, 10) });
    } catch (e) {
      console.log(`AVISO: ${meta.titulo} não baixado (${e.message}).`);
    }
  };
  await md("owasp-asvs-5.0.0-requisitos.md", ASVS_JSON, { titulo: "OWASP ASVS 5.0.0: requisitos por capítulo e nível (JSON oficial)", tipo: "padrão", versao: "5.0.0 (2025-05)", vigencia: "vigente na data da carga" }, (t) => asvsParaMarkdown(JSON.parse(t)));
  const cdx = "https://raw.githubusercontent.com/CycloneDX/specification/master";
  await md("cyclonedx-readme.md", `${cdx}/README.md`, { titulo: "CycloneDX: especificação de BOM (ECMA-424), visão geral", tipo: "padrão", versao: "branch master", vigencia: "vigente na data da carga" });
  await md("cyclonedx-bom-1.7-schema.md", `${cdx}/schema/bom-1.7.schema.json`, { titulo: "CycloneDX 1.7: JSON Schema do BOM (SBOM, CBOM, SaaSBOM, HBOM...)", tipo: "padrão", versao: "1.7", vigencia: "vigente na data da carga" }, (t) => `# CycloneDX 1.7: JSON Schema\n\n\`\`\`json\n${t}\n\`\`\`\n`);
  const ast = "https://raw.githubusercontent.com/OWASP/www-project-agentic-skills-top-10/main";
  for (const [f, t] of [["README.md", "visão geral e os dez riscos"], ["checklist.md", "checklist de segurança"], ["case-studies.md", "estudos de caso"]])
    await md(`owasp-agentic-skills-top10-${f}`, `${ast}/${f}`, { titulo: `OWASP Agentic Skills Top 10 (v1.0-2026, incubadora): ${t}`, tipo: "guia", versao: "1.0-2026", vigencia: "projeto em incubadora; versão pública para revisão" });
  await writeFile(join(pasta, "referencias-sem-texto.md"), verbetes());
  documentos.push({ arquivo: "referencias-sem-texto.md", titulo: "Referências de desenvolvimento seguro que não estão na base (só metadados)", tipo: "referência", versao: "2026-12", vigencia: "lista de 02/12/2026", fonte: "https://csrc.nist.gov/pubs/sp/800/218/final" });
  await writeFile(join(pasta, "pacote.json"), JSON.stringify(PACOTE, null, 2));
  await writeFile(join(pasta, "instrucoes.md"), INSTRUCOES);
  await gravarDocumentos(pasta, documentos);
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
