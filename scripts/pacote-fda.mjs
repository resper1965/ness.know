#!/usr/bin/env node
// Monta a pasta do pacote "FDA: cibersegurança de dispositivos médicos" a partir das fontes oficiais, pronta para carregar-pacote.mjs.
//
// Uso: node scripts/pacote-fda.mjs <pasta-do-pacote>
//   ex.: node scripts/pacote-fda.mjs C:\dev\pacotes\fda-ciberseguranca-dm
//        node scripts/carregar-pacote.mjs C:\dev\pacotes\fda-ciberseguranca-dm https://know.ness.com.br
//
// Baixa: cinco orientações (quatro da FDA e uma da NTIA, em PDF), a seção 524B da lei (govinfo) e o 21 CFR Partes 807 e 820 (eCFR, na data mais recente).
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

async function baixar(url, { texto = false } = {}) {
  const r = await fetch(url, { headers: { "user-agent": UA, accept: "*/*" }, redirect: "follow", signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`${url} respondeu ${r.status}`);
  const corpo = texto ? await r.text() : Buffer.from(await r.arrayBuffer());
  if ((texto ? Buffer.byteLength(corpo) : corpo.length) < MIN_BYTES) throw new Error(`${url} devolveu muito pouco (${texto ? corpo.length : corpo.length} bytes)`);
  return corpo;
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
- **SBOM, elementos mínimos (NTIA, 12/07/2021):** o que uma lista de componentes de software deve conter.
- **Seção 524B da lei (21 U.S.C. 360n-2):** a obrigação legal para "dispositivo cibernético": plano de monitoramento, processos de atualização e SBOM.
- **21 CFR Parte 807 (eCFR):** a Subparte E (§ 807.81 a 807.97) diz quando o 510(k) é exigido, o que ele deve conter e como é o resumo; o restante trata de registro de estabelecimento e listagem.
- **21 CFR Parte 820, QMSR (eCFR):** o regulamento do sistema de gestão da qualidade, em vigor desde 02/02/2026. Ele é curto porque incorpora a ISO 13485:2016 por referência.

## Como responder
1. Cite o documento, a data e a seção. Distinga o que é **lei ou regulamento** (524B, 21 CFR: obrigatório) do que é **orientação** (recomendação não vinculante da FDA, que também diz que pode ser seguida de outra forma).
2. Não afirme que um produto "está conforme", "foi aprovado" ou "pode ser vendido". Diga o que o documento pede e o que falta confirmar.
3. Para saber se um produto ou fabricante tem submissão 510(k) e qual foi a decisão, use \`fda_510k_consultar\` (consulta ao vivo). "Substantially Equivalent" não é prova de segurança.
4. Para vulnerabilidade específica, use \`cve_consultar\`; para a técnica do atacante, \`mitre_tecnica\`.

## Limites
- A norma ISO 13485:2016, que a Parte 820 incorpora por referência, é protegida por direito autoral e não está aqui. Sobre o conteúdo da ISO 13485, diga que não está na base.
- Os textos do eCFR não são a edição oficial do CFR: confira a edição oficial antes de citar em documento formal. As orientações são de 2016 e de 02/2026 e a lei é a edição 2023 do US Code: confirme se houve revisão antes de afirmar vigência.
- Não é aconselhamento regulatório. Quem decide o que submeter é o fabricante, com assessoria especializada.
`;

export async function montar(pasta) {
  await mkdir(pasta, { recursive: true });
  const titulos = await (await fetch("https://www.ecfr.gov/api/versioner/v1/titles.json", { headers: { "user-agent": UA } })).json();
  const data = titulos.titles?.find((t) => t.number === 21)?.up_to_date_as_of ?? new Date().toISOString().slice(0, 10);
  const dmy = data.split("-").reverse().join("/");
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
  await pdf("ntia-sbom-minimum-elements-2021-07.pdf", "https://www.ntia.doc.gov/files/ntia/publications/sbom_minimum_elements_report.pdf", { titulo: "NTIA (Departamento de Comércio dos EUA): The Minimum Elements for a Software Bill of Materials (SBOM) (12/07/2021)", tipo: "orientação", versao: "2021-07-12", vigencia: "vigente na data da carga; a CISA pode ter publicado versão mais nova" });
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
  console.log(`${n} documentos em ${pasta}. Agora: node scripts/carregar-pacote.mjs ${pasta} <url-do-app>`);
}
