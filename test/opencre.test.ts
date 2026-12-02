import { afterEach, describe, expect, it, vi } from "vitest";
import { chamarFonte } from "../src/fontes/ferramentas";
import { agruparPorPadrao } from "../src/fontes/opencre";
import { migracoes } from "./escopo.test";
import { bancoTeste } from "./sqlite";

const T = new Date("2026-12-02T12:00:00.000Z");
const std = (name: string, sectionID: string) => ({ document: { doctype: "Standard", name, sectionID, section: `req ${sectionID}`, hyperlink: "https://example.org/x" } });
const CRE = { data: { doctype: "CRE", id: "616-305", name: "Development processes for security", links: [std("ASVS", "V1.1.1"), std("ASVS", "V1.1.2"), std("ASVS", "V1.1.3"), std("ASVS", "V1.1.4"), std("ASVS", "V1.1.5"), std("ISO 27001", "8.25"), { document: { doctype: "CRE", id: "111-111", name: "Outro" } }] } };

const oc = async (DB: D1Database, args: Record<string, unknown>) => {
  const r = await chamarFonte({ DB } as never, "opencre_consultar", args, T);
  return { erro: !!r?.isError, j: r && !r.isError ? JSON.parse(r.content[0].text) : r?.content[0].text };
};
afterEach(() => vi.unstubAllGlobals());

describe("opencre_consultar", () => {
  it("agrupa por padrão, limita a 4 seções e separa CREs relacionados", () => {
    const g = agruparPorPadrao(CRE.data.links);
    expect(g.padroes.map((p) => [p.padrao, p.secoes.length])).toEqual([["ASVS", 4], ["ISO 27001", 1]]);
    expect(g.relacionados).toEqual([{ id: "111-111", nome: "Outro" }]);
  });
  it("valida a entrada e não chama a rede", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    const DB = await bancoTeste(...migracoes());
    expect((await oc(DB, {})).erro).toBe(true);
    expect((await oc(DB, { cre: "abc" })).erro).toBe(true);
    expect(f).not.toHaveBeenCalled();
  });
  it("busca um CRE pelo id e cita a fonte", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (u: string) => (urls.push(u), new Response(JSON.stringify(CRE))));
    const DB = await bancoTeste(...migracoes());
    const { erro, j } = await oc(DB, { cre: "616-305" });
    expect(erro).toBe(false);
    expect(urls).toEqual(["https://www.opencre.org/rest/v1/id/616-305"]);
    expect(j.nome).toBe("Development processes for security");
    expect(j.fontes[0]).toMatchObject({ fonte: "OpenCRE (OWASP)", frescor: "consulta ao vivo" });
  });
  it("busca por termo, descarta ferramentas e codifica o texto", async () => {
    const urls: string[] = [];
    const corpo = [{ doctype: "Tool", name: "ZAP Rule" }, { doctype: "Standard", name: "ASVS", sectionID: "V5.3.5", section: "parameterized", links: [{ document: { doctype: "CRE", id: "999-999", name: "Injection" } }] }];
    vi.stubGlobal("fetch", async (u: string) => (urls.push(u), new Response(JSON.stringify(corpo))));
    const DB = await bancoTeste(...migracoes());
    const { j } = await oc(DB, { termo: "sql injection&x=1" });
    expect(urls[0]).toBe("https://www.opencre.org/rest/v1/text_search?text=sql%20injection%26x%3D1");
    expect(j.resultados).toHaveLength(1);
    expect(j.resultados[0].cres[0].id).toBe("999-999");
  });
  it("falha de rede devolve aviso, não erro", async () => {
    vi.stubGlobal("fetch", async () => new Response("x", { status: 503 }));
    const DB = await bancoTeste(...migracoes());
    const { j } = await oc(DB, { cre: "616-305" });
    expect(j.indisponivel).toBe(true);
  });
});
