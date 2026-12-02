import { afterEach, describe, expect, it, vi } from "vitest";
import { admin } from "../src/admin";
import { migracoes } from "./escopo.test";
import { bancoTeste } from "./sqlite";

const ver = (DB: D1Database, metodo = "GET") => admin(new Request("https://know/api/fontes", { method: metodo }), { DB } as never, "adm@ness.com.br", "/api/fontes");

describe("GET /api/fontes (página Fontes do admin)", () => {
  it("lista todas as fontes do catálogo e as bases embutidas, com licença e estado", async () => {
    const DB = bancoTeste(...migracoes());
    const r = await ver(DB);
    expect(r.status).toBe(200);
    const fontes = (await r.json()) as { id: string; modo: string; licenca: string; fonte: string }[];
    const ids = fontes.map((f) => f.id);
    for (const id of ["kev", "feodo", "ransomware-live", "rfc", "mitre", "wazuh"]) expect(ids).toContain(id);
    expect(fontes.find((f) => f.id === "wazuh")).toMatchObject({ modo: "embutido", licenca: expect.stringContaining("GPLv2") });
    expect(fontes.every((f) => f.licenca && f.fonte)).toBe(true);
    const cat = (id: string) => (fontes.find((f) => f.id === id) as unknown as { categoria: string }).categoria;
    expect([cat("rfc"), cat("mitre"), cat("wazuh"), cat("learn")]).toEqual(["conhecimento", "conhecimento", "conhecimento", "conhecimento"]);
    expect([cat("kev"), cat("feodo"), cat("radar"), cat("metasploit")]).toEqual(["dado", "dado", "dado", "dado"]);
  });
  it("é só leitura: outros métodos não mudam nada e a rota não existe para POST", async () => {
    const DB = bancoTeste(...migracoes());
    const antes = (await DB.prepare("SELECT count(*) AS n FROM fontes").first<{ n: number }>())!.n;
    expect((await ver(DB, "POST")).status).toBe(404);
    expect((await DB.prepare("SELECT count(*) AS n FROM fontes").first<{ n: number }>())!.n).toBe(antes);
  });
});

const chamar = (DB: D1Database, corpo: unknown, env: Record<string, unknown> = {}) =>
  admin(new Request("https://know/api/fontes/consultar", { method: "POST", body: JSON.stringify(corpo) }), { DB, ...env } as never, "adm@ness.com.br", "/api/fontes/consultar");
afterEach(() => vi.unstubAllGlobals());

describe("página Consultar fontes do admin", () => {
  it("lista as ferramentas consultáveis com os campos, na ordem da tela", async () => {
    const DB = bancoTeste(...migracoes());
    const r = await admin(new Request("https://know/api/fontes/ferramentas"), { DB } as never, "adm@ness.com.br", "/api/fontes/ferramentas");
    const l = (await r.json()) as { nome: string; rotulo: string; campos: { nome: string; tipo: string; obrigatorio: boolean }[] }[];
    expect(l.slice(0, 2).map((x) => x.nome)).toEqual(["fda_510k_consultar", "rfc_consultar"]);
    expect(l.find((x) => x.nome === "rfc_consultar")!.campos).toEqual([
      expect.objectContaining({ nome: "numero", tipo: "integer", obrigatorio: true }),
      expect.objectContaining({ nome: "termo", tipo: "string", obrigatorio: false }),
    ]);
    expect(l.some((x) => x.nome === "cve_consultar")).toBe(false); // campo de lista: fora desta tela
  });
  it("recusa ferramenta fora da lista", async () => {
    const DB = bancoTeste(...migracoes());
    expect((await chamar(DB, { ferramenta: "exportar_lista", args: {} })).status).toBe(400);
    expect((await chamar(DB, { args: {} })).status).toBe(400);
  });
  it("consulta a fonte, devolve a resposta com selo, só repassa campos declarados e audita sem o que foi digitado", async () => {
    const DB = bancoTeste(...migracoes());
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      urls.push(url);
      return Response.json({ meta: { results: { total: 1 } }, results: [{ k_number: "K260224", device_name: "X", applicant: "Y", decision_description: "Substantially Equivalent" }] });
    });
    const r = await chamar(DB, { ferramenta: "fda_510k_consultar", args: { k_numero: "K260224", campo_estranho: "x", limite: "3" } });
    expect(r.status).toBe(200);
    const j = (await r.json()) as { resultados: { k_numero: string }[]; fontes: { frescor: string }[] };
    expect(j.resultados[0].k_numero).toBe("K260224");
    expect(j.fontes[0].frescor).toBe("consulta ao vivo");
    expect(urls[0]).toContain("limit=3");
    expect(urls[0]).not.toContain("campo_estranho");
    const log = await DB.prepare("SELECT acao, detalhe FROM auditoria WHERE acao = 'fonte.consultar'").all<{ acao: string; detalhe: string }>();
    expect(log.results).toEqual([{ acao: "fonte.consultar", detalhe: "fda_510k_consultar" }]);
  });
  it("erro de argumento volta como 400 com a mensagem da ferramenta", async () => {
    const DB = bancoTeste(...migracoes());
    const r = await chamar(DB, { ferramenta: "fda_510k_consultar", args: {} });
    expect(r.status).toBe(400);
    expect(((await r.json()) as { erro: string }).erro).toContain("informe ao menos um filtro");
  });
});
