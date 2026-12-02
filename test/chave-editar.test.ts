import { describe, expect, it } from "vitest";
import { admin } from "../src/admin";
import type { EnvConhecimento } from "../src/busca";
import { migracoes } from "./escopo.test";
import { bancoTeste } from "./sqlite";

async function cenario() {
  const DB = bancoTeste(...migracoes());
  await DB.prepare("INSERT INTO pacotes (slug, nome) VALUES ('iso', 'ISO'), ('fda', 'FDA')").bind().run();
  const env = { DB } as unknown as EnvConhecimento;
  const chamar = (metodo: string, caminho: string, corpo?: unknown) => admin(new Request(`https://x${caminho}`, { method: metodo, ...(corpo ? { body: JSON.stringify(corpo) } : {}) }), env, "a@b.c", caminho);
  const c = (await (await chamar("POST", "/api/chaves", { nome: "t", pacotes: ["iso"] })).json()) as { id: string };
  return { DB, chamar, id: c.id };
}

describe("PATCH /api/chaves/:id", () => {
  it("troca os pacotes de uma chave e audita", async () => {
    const { DB, chamar, id } = await cenario();
    expect((await chamar("PATCH", `/api/chaves/${id}`, { pacotes: ["iso", "fda"] })).status).toBe(200);
    const lista = (await (await chamar("GET", "/api/chaves")).json()) as { pacotes: string }[];
    expect(JSON.parse(lista[0].pacotes)).toEqual(["iso", "fda"]);
    const log = await DB.prepare("SELECT acao FROM auditoria").all<{ acao: string }>();
    expect(log.results.map((x) => x.acao)).toContain("chave.editar");
  });
  it("recusa pacote que não existe, lista vazia, chave inexistente e chave revogada", async () => {
    const { chamar, id } = await cenario();
    expect((await chamar("PATCH", `/api/chaves/${id}`, { pacotes: ["nao-existe"] })).status).toBe(404);
    expect((await chamar("PATCH", `/api/chaves/${id}`, { pacotes: [] })).status).toBe(400);
    expect((await chamar("PATCH", "/api/chaves/00000000-0000-0000-0000-000000000000", { pacotes: ["iso"] })).status).toBe(404);
    await chamar("DELETE", `/api/chaves/${id}`);
    expect((await chamar("PATCH", `/api/chaves/${id}`, { pacotes: ["iso"] })).status).toBe(404);
  });
});
