import { afterEach, describe, expect, it, vi } from "vitest";
import { chamarFonte } from "../src/fontes/ferramentas";
import { montarBusca } from "../src/fontes/fda510k";
import { migracoes } from "./escopo.test";
import { bancoTeste } from "./sqlite";

const T = new Date("2026-12-01T12:00:00.000Z");
const REG = { k_number: "K260224", device_name: "MySOZO Software version 6.1.0.1", applicant: "ImpediMed Limited", decision_date: "2026-08-17", decision_code: "SESE", decision_description: "Substantially Equivalent", date_received: "2026-01-26", product_code: "DSB", clearance_type: "Traditional", country_code: "AU", advisory_committee_description: "Cardiovascular", statement_or_summary: "Summary", openfda: { device_class: "2", regulation_number: "870.2770" } };

function rede(resposta: () => Response) {
  const urls: string[] = [];
  vi.stubGlobal("fetch", async (url: string) => {
    urls.push(url);
    return resposta();
  });
  return urls;
}
const fda = async (DB: D1Database, args: Record<string, unknown>, extra: Record<string, unknown> = {}) => {
  const r = await chamarFonte({ DB, ...extra } as never, "fda_510k_consultar", args, T);
  return { erro: !!r?.isError, j: r && !r.isError ? JSON.parse(r.content[0].text) : r?.content[0].text };
};
afterEach(() => vi.unstubAllGlobals());

describe("montarBusca", () => {
  it("exige um filtro e valida o formato do número K e do código do produto", () => {
    expect(montarBusca({})).toHaveProperty("erro");
    expect(montarBusca({ k_numero: "260224" })).toHaveProperty("erro");
    expect(montarBusca({ codigo_produto: "ab" })).toHaveProperty("erro");
    expect(montarBusca({ desde: "01/12/2026" })).toHaveProperty("erro");
  });
  it("monta a expressão e o limite (1 a 10)", () => {
    expect(montarBusca({ k_numero: "k260224", limite: 99 })).toEqual({ busca: 'k_number:"K260224"', limite: 10 });
    expect(montarBusca({ fabricante: "Philips", desde: "2026-01-01" })).toEqual({ busca: 'applicant:"Philips"+AND+decision_date:[20260101+TO+99991231]', limite: 5 });
  });
  it("aspas e operadores no texto não escapam da expressão", () => {
    const r = montarBusca({ produto: 'pump" OR device_name:"x' }) as { busca: string };
    expect(r.busca).toBe('device_name:"pump+OR+device_name+x"');
    expect(r.busca.match(/"/g)?.length).toBe(2);
  });
});

describe("fda_510k_consultar", () => {
  it("devolve o registro, o link da FDA, o selo ao vivo e a nota; a segunda consulta vem do cache", async () => {
    const DB = bancoTeste(...migracoes());
    const urls = rede(() => Response.json({ meta: { results: { total: 1 } }, results: [REG] }));
    const a = await fda(DB, { k_numero: "K260224" });
    expect(a.j.resultados[0]).toMatchObject({ k_numero: "K260224", fabricante: "ImpediMed Limited", decisao: "Substantially Equivalent", classe: "2", regulamento: "870.2770", url: "https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfpmn/pmn.cfm?ID=K260224" });
    expect(a.j.fontes[0]).toMatchObject({ fonte: "FDA 510(k) (openFDA)", frescor: "consulta ao vivo" });
    expect(a.j.nota).toContain("não prova que o produto é seguro");
    await fda(DB, { k_numero: "K260224" });
    expect(urls.length).toBe(1);
    expect(urls[0]).toContain('search=k_number:"K260224"&limit=5&sort=decision_date:desc');
  });
  it("a chave vai na URL só quando existe e não entra no cache nem na resposta", async () => {
    const DB = bancoTeste(...migracoes());
    const urls = rede(() => Response.json({ meta: { results: { total: 1 } }, results: [REG] }));
    const r = await fda(DB, { k_numero: "K260224" }, { OPENFDA_API_KEY: "segredo-de-teste" });
    expect(urls[0].startsWith("https://api.fda.gov/device/510k.json?api_key=segredo-de-teste&search=")).toBe(true);
    expect(JSON.stringify(r.j)).not.toContain("segredo-de-teste");
    const cache = await DB.prepare("SELECT chave FROM cache").all();
    expect(JSON.stringify(cache.results)).not.toContain("segredo-de-teste");
  });
  it("404 do openFDA é 'nada encontrado' e avisa que pode haver outra via (PMA ou De Novo)", async () => {
    const DB = bancoTeste(...migracoes());
    rede(() => Response.json({ error: { code: "NOT_FOUND" } }, { status: 404 }));
    const r = await fda(DB, { fabricante: "Inexistente" });
    expect(r.j.retornados).toBe(0);
    expect(r.j.aviso).toContain("PMA ou De Novo");
  });
  it("falha da FDA não é cacheada, não vaza a chave e manda o agente dizer que falhou", async () => {
    const DB = bancoTeste(...migracoes());
    const urls = rede(() => new Response("erro", { status: 500 }));
    const a = await fda(DB, { k_numero: "K260224" }, { OPENFDA_API_KEY: "segredo-de-teste" });
    expect(a.j.indisponivel).toBe(true);
    expect(JSON.stringify(a.j)).not.toContain("segredo-de-teste");
    await fda(DB, { k_numero: "K260224" });
    expect(urls.length).toBe(2);
  });
  it("mais resultados que o limite avisa quantos há", async () => {
    const DB = bancoTeste(...migracoes());
    rede(() => Response.json({ meta: { results: { total: 40 } }, results: [REG, { ...REG, k_number: "K260225" }] }));
    const r = await fda(DB, { fabricante: "ImpediMed", limite: 2 });
    expect(r.j.aviso).toContain("2 de 40");
  });
  it("sem filtro devolve erro claro", async () => {
    const DB = bancoTeste(...migracoes());
    expect((await fda(DB, {})).erro).toBe(true);
  });
});
