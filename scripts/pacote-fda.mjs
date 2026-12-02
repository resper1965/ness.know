#!/usr/bin/env node
// Monta a pasta do pacote "FDA: cibersegurança de dispositivos médicos" a partir das fontes oficiais, pronta para carregar-pacote.mjs.
//
// Uso: node scripts/pacote-fda.mjs <pasta-do-pacote>
//   ex.: node scripts/pacote-fda.mjs C:\dev\pacotes\fda-ciberseguranca-dm
//        node scripts/carregar-pacote.mjs C:\dev\pacotes\fda-ciberseguranca-dm https://know.ness.com.br
//
// Baixa: cinco orientações (quatro da FDA e uma da CISA com parceiros, em PDF), a seção 524B da lei (govinfo) e o 21 CFR Partes 807 e 820 (eCFR, na data mais recente).
// Licença: conteúdo do site da FDA é domínio público, salvo aviso (fda.gov/about-fda/about-website/website-policies); a lei e o CFR são obras do
// governo federal dos EUA. A ISO 13485, incorporada pela Parte 820, é protegida e não é baixada. Rodar de novo atualiza os textos do eCFR.
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

const UA = "Mozilla/5.0 (compatible; ness.know pacote-fda)";
const MIN_BYTES = 2000;

/** XML do eCFR (uma parte do CFR) em texto: títulos viram "##" e cada parágrafo ocupa um bloco. */
export function ecfrParaTexto(xml) {
  const ent = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  const decodificar = (s) =>
    s
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
      .replace(/&([a-z]+);/gi, (m, n) => ent[n.toLowerCase()] ?? m);
  const t = xml
    .replace(/<\?xml[^>]*\?>/g, "")
    .replace(/<HEAD>([\s\S]*?)<\/HEAD>/g, (_, h) => `\n\n## ${h.replace(/<[^>]+>/g, "")}\n\n`)
    .replace(/<\/(P|FP|FP-1|FP-2|AUTH|SOURCE|CITA|EDNOTE|EFFNOTE|NOTE|APPRO|HD1|HD2)>/g, "\n\n")
    .replace(/<[^>]+>/g, "");
  return decodificar(t).replace(/[ \t]+\n/g, "\n").replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

export async function baixar(url, { texto = false } = {}) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "*/*" }, redirect: "follow", signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`${url} respondeu ${r.status}`);
  const corpo = texto ? await r.text() : Buffer.from(await r.arrayBuffer());
  if ((texto ? Buffer.byteLength(corpo) : corpo.length) < MIN_BYTES) throw new Error(`${url} devolveu muito pouco (${texto ? corpo.length : corpo.length} bytes)`);
  return corpo;
}


/** Referências cujo texto não está na base (norma paga ou licença não confirmada): só metadados e o endereço da fonte. */
export const REFERENCIAS_SEM_TEXTO = [
  { titulo: "ISO 14971: Medical devices: Application of risk management to medical devices", emissor: "ISO", edicao: "2019 (confira a vigente)", escopo: "Gestão de riscos de dispositivos médicos, ao longo de todo o ciclo de vida.", motivo: "norma paga (ISO)" },
  { titulo: "IEC 81001-5-1: Health software and health IT systems safety, effectiveness and security: Part 5-1: Security: Activities in the product life cycle", emissor: "IEC", edicao: "2021 (confira a vigente)", escopo: "Atividades de segurança no ciclo de vida de software de saúde.", motivo: "norma paga (IEC)" },
  { titulo: "AAMI TIR57: Principles for medical device security: Risk management", emissor: "AAMI", edicao: "confira a vigente", escopo: "Gestão de riscos de segurança da informação de dispositivos médicos, em complemento à ISO 14971.", motivo: "norma paga (AAMI)" },
  { titulo: "AAMI SW96: Standard for medical device security: Security risk management for device manufacturers", emissor: "AAMI", edicao: "confira a vigente", escopo: "Gestão de riscos de segurança para fabricantes de dispositivos médicos.", motivo: "norma paga (AAMI)" },
  { titulo: "IEC 62304: Medical device software: Software life cycle processes", emissor: "IEC", edicao: "confira a vigente", escopo: "Processos do ciclo de vida de software de dispositivo médico.", motivo: "norma paga (IEC)" },
  { titulo: "ISO 13485: Medical devices: Quality management systems: Requirements for regulatory purposes", emissor: "ISO", edicao: "2016 (confira a vigente)", escopo: "Sistema de gestão da qualidade de dispositivos médicos; a Parte 820 do 21 CFR (QMSR) a incorpora por referência.", motivo: "norma paga (ISO)" },
  { titulo: "MITRE: Rubric for Applying CVSS to Medical Devices", emissor: "MITRE", edicao: "confira a vigente", escopo: "Como aplicar o CVSS a dispositivos médicos, para classificar vulnerabilidades.", motivo: "licença de reutilização não confirmada" },
];

export function verbetes() {
  const itens = REFERENCIAS_SEM_TEXTO.map(
    (r) => `## ${r.titulo}\n\n- Emissor: ${r.emissor}\n- Edição: ${r.edicao}\n- Escopo: ${r.escopo}\n- Reconhecimento pela FDA: não verificado aqui; consulte o banco de padrões reconhecidos da FDA (https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfStandards/search.cfm)\n- Texto: **não está na base** (${r.motivo}). Diga isso ao usuário e indique a fonte oficial; não responda de memória sobre o conteúdo.\n`,
  ).join("\n");
  return `# Referências citadas pela FDA que não estão na base\n\nEste documento lista referências importantes para a cibersegurança de dispositivos médicos cujo texto a ness. não pode ou não confirmou que pode reproduzir. Há só metadados.\n\n${itens}`;
}

/** Confere na página da FDA se a orientação ainda é a que o script espera; avisa, nunca interrompe. */
async function conferirVersaoFda(slug, esperada, nome) {
  try {
    const r = await fetch(`https://www.fda.gov/regulatory-information/search-fda-guidance-documents/${slug}`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) });
    const m = (await r.text()).match(/Content current as of:?\s*(?:<[^>]+>\s*)*(\d{2}\/\d{2}\/\d{4})/i);
    if (!m) return console.log(`AVISO: não consegui ler a data da página da FDA de "${nome}".`);
    if (m[1] !== esperada) console.log(`AVISO: a página da FDA de "${nome}" mostra conteúdo de ${m[1]} e o script espera ${esperada}: pode haver versão mais nova; confira e atualize o título e a data no script.`);
  } catch {
    console.log(`AVISO: não consegui conferir a versão de "${nome}" na página da FDA.`);
  }
}

const PACOTE = {
  slug: "fda-ciberseguranca-dm",
  nome: "FDA: cibersegurança de dispositivos médicos",
  descricao: "Orientações da FDA, a seção 524B da lei e o 21 CFR 807 e 820 sobre cibersegurança de dispositivos médicos, antes e depois da venda (510(k), De Novo e PMA).",
  versao: "2026-12",
};

const INSTRUCOES = `# FDA: cibersegurança de dispositivos médicos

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
3. Para saber se um produto ou fabricante tem submissão 510(k) e qual foi a decisão, use \`fda_510k_consultar\` (consulta ao vivo). "Substantially Equivalent" não é prova de segurança.
4. Para vulnerabilidade específica, use \`cve_consultar\`; para a técnica do atacante, \`mitre_tecnica\`.

## Limites
- As normas pagas (ISO 13485, ISO 14971, IEC 62304, IEC 81001-5-1, AAMI TIR57 e SW96) são protegidas por direito autoral e não estão aqui; só há metadados em \`referencias-sem-texto\`. Sobre o conteúdo delas, diga que não está na base.
- Os textos do eCFR não são a edição oficial do CFR: confira a edição oficial antes de citar em documento formal. As orientações são de 2016 e de 02/2026 e a lei é a edição 2023 do US Code: confirme se houve revisão antes de afirmar vigência.
- Não é aconselhamento regulatório. Quem decide o que submeter é o fabricante, com assessoria especializada.
`;

export async function montar(pasta) {
  await mkdir(pasta, { recursive: true });
  let data = new Date().toISOString().slice(0, 10);
  try {
    const titulos = await (await fetch("https://www.ecfr.gov/api/versioner/v1/titles.json", { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) })).json();
    data = titulos.titles?.find((t) => t.number === 21)?.up_to_date_as_of ?? data;
  } catch (e) {
    console.log(`AVISO: não consegui ler a data mais recente do eCFR (${e.message}); uso a de hoje, ${data}.`);
  }
  const dmy = data.split("-").reverse().join("/");
  await Promise.all([
    conferirVersaoFda("cybersecurity-medical-devices-quality-management-system-considerations-and-content-premarket", "02/03/2026", "cibersegurança pré-mercado"),
    conferirVersaoFda("content-premarket-submissions-device-software-functions", "06/14/2023", "software"),
    conferirVersaoFda("510k-program-evaluating-substantial-equivalence-premarket-notifications-510k", "02/05/2018", "510(k) equivalência substancial"),
    conferirVersaoFda("postmarket-management-cybersecurity-medical-devices", "10/01/2018", "cibersegurança pós-mercado"),
  ]);
  const documentos = [];
  const pdf = async (arquivo, url, meta) => {
    const b = await baixar(url);
    if (b.subarray(0, 5).toString() !== "%PDF-") throw new Error(`${url} não devolveu um PDF`);
    await writeFile(join(pasta, arquivo), b);
    documentos.push({ arquivo, ...meta, fonte: url });
  };
  await pdf("fda-premarket-cybersecurity-2026-02.pdf", "https://www.fda.gov/media/119933/download", { titulo: "FDA: Cybersecurity in Medical Devices: Quality Management System Considerations and Content of Premarket Submissions (03/02/2026)", tipo: "orientação", versao: "2026-02-03", vigencia: "vigente; substitui a versão de 27/06/2025" });
  await pdf("fda-postmarket-cybersecurity-2016-12.pdf", "https://www.fda.gov/media/95862/download", { titulo: "FDA: Postmarket Management of Cybersecurity in Medical Devices (28/12/2016)", tipo: "orientação", versao: "2016-12-28", vigencia: "vigente; o texto da FDA remete ao 21 CFR 820 (QMSR, em vigor desde 02/02/2026)" });
  await pdf("fda-software-functions-2023-06.pdf", "https://www.fda.gov/media/153781/download", { titulo: "FDA: Content of Premarket Submissions for Device Software Functions (14/06/2023)", tipo: "orientação", versao: "2023-06-14", vigencia: "vigente; o texto da FDA remete ao 21 CFR 820 (QMSR, em vigor desde 02/02/2026)" });
  await pdf("fda-510k-substantial-equivalence-2014-07.pdf", "https://www.fda.gov/media/82395/download", { titulo: "FDA: The 510(k) Program: Evaluating Substantial Equivalence in Premarket Notifications [510(k)] (28/07/2014)", tipo: "orientação", versao: "2014-07-28", vigencia: "vigente na data da carga; confirme se houve revisão" });
  await pdf("cisa-sbom-minimum-elements-2026-07.pdf", "https://www.ic3.gov/CSA/2026/260729.pdf", { titulo: "CISA, NSA, FBI e parceiros: 2026 Minimum Elements for a Software Bill of Materials (SBOM) (29/07/2026)", tipo: "orientação", versao: "2026-07-29", vigencia: "vigente; substitui os elementos mínimos da NTIA de 2021. O documento é TLP:CLEAR, \"sujeito às regras comuns de direitos autorais\"" });
  // O site do MITRE pode recusar o download (403): nesse caso o pacote sai sem ele, com aviso.
  try {
    await pdf("mitre-mdic-threat-modeling-playbook-2021-11.pdf", "https://www.mitre.org/sites/default/files/2021-11/Playbook-for-Threat-Modeling-Medical-Devices.pdf", { titulo: "MITRE e MDIC: Playbook for Threat Modeling Medical Devices (11/2021)", tipo: "guia", versao: "2021-11", vigencia: "vigente na data da carga" });
  } catch (e) {
    console.log(`AVISO: playbook do MITRE não baixado (${e.message}). Baixe o PDF à mão, salve como mitre-mdic-threat-modeling-playbook-2021-11.pdf na pasta e acrescente-o ao documentos.json.`);
  }
  const u524 = "https://www.govinfo.gov/content/pkg/USCODE-2023-title21/html/USCODE-2023-title21-chap9-subchapV-partA-sec360n-2.htm";
  await writeFile(join(pasta, "fdca-524b-21usc360n-2.html"), await baixar(u524, { texto: true }));
  documentos.push({ arquivo: "fdca-524b-21usc360n-2.html", titulo: "FD&C Act, seção 524B (21 U.S.C. 360n-2): Ensuring cybersecurity of devices", tipo: "lei", versao: "US Code, edição 2023", vigencia: "vigente na edição 2023 do US Code; confirme se houve alteração depois", fonte: u524 });
  for (const [parte, arquivo, titulo, vigencia] of [
    ["807", "cfr-807-estabelecimento-e-510k.md", `21 CFR Parte 807: registro de estabelecimento, listagem de dispositivos e notificação pré-mercado 510(k) (Subpart E) (eCFR, ${dmy})`, `vigente em ${dmy}; o eCFR não é a edição oficial do CFR`],
    ["820", "cfr-820-qmsr.md", `21 CFR Parte 820: Regulamento do Sistema de Gestão da Qualidade, QMSR (eCFR, ${dmy})`, `em vigor desde 02/02/2026; incorpora a ISO 13485:2016 por referência; o eCFR não é a edição oficial do CFR`],
  ]) {
    let xml;
    for (let i = 1; ; i++) {
      try {
        xml = await baixar(`https://www.ecfr.gov/api/versioner/v1/full/${data}/title-21.xml?part=${parte}`, { texto: true });
        break;
      } catch (e) {
        if (i === 4) throw e; // o eCFR às vezes responde 503 para o título 21
        console.log(`eCFR parte ${parte}: ${e.message}; nova tentativa em 20 s`);
        await new Promise((r) => setTimeout(r, 20_000));
      }
    }
    const texto = `Fonte: eCFR (ecfr.gov), 21 CFR Parte ${parte}, texto vigente em ${dmy}. Obra do governo federal dos EUA.\n\n${ecfrParaTexto(xml)}`;
    await writeFile(join(pasta, arquivo), texto);
    documentos.push({ arquivo, titulo, tipo: "regulamento", versao: `eCFR ${data}`, vigencia, fonte: `https://www.ecfr.gov/current/title-21/chapter-I/subchapter-H/part-${parte}` });
  }
  await writeFile(join(pasta, "referencias-sem-texto.md"), verbetes());
  documentos.push({ arquivo: "referencias-sem-texto.md", titulo: "Referências citadas pela FDA que não estão na base (só metadados)", tipo: "referência", versao: "2026-12", vigencia: "lista de 02/12/2026", fonte: "https://open.fda.gov" });
  await writeFile(join(pasta, "pacote.json"), JSON.stringify(PACOTE, null, 2));
  await writeFile(join(pasta, "instrucoes.md"), INSTRUCOES);
  await writeFile(join(pasta, "documentos.json"), JSON.stringify(documentos, null, 2));
  return documentos.length;
}

if (process.argv[1]?.endsWith("pacote-fda.mjs")) {
  const pasta = process.argv[2];
  if (!pasta) {
    console.error("uso: node scripts/pacote-fda.mjs <pasta-do-pacote>");
    process.exit(1);
  }
  const n = await montar(pasta);
  console.log(`${n} documentos em ${pasta}. Agora: node scripts/carregar-pacote.mjs ${pasta} <url-do-app> --sincronizar`);
}
