import { describe, expect, it } from "vitest";
import { admin } from "../src/admin";
import type { EnvConhecimento } from "../src/busca";
import { hashToken, mcp } from "../src/mcp";
import { migracoes } from "./escopo.test";
import { bancoTeste } from "./sqlite";

describe("consultas sem resultado", () => {
  it("conta a consulta vazia por dia e mostra no GET /api/consultas-vazias", async () => {
    const DB = bancoTeste(...migracoes());
    await DB.prepare("INSERT INTO chaves (id, nome, token_hash, pacotes) VALUES ('c1', 'k', ?, '[]')").bind(await hashToken("nesskb_x")).run();
    const chamar = () =>
      mcp(new Request("https://x/mcp", { method: "POST", headers: { authorization: "Bearer nesskb_x" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "buscar_conhecimento", arguments: { consulta: "xyzzy inexistente" } } }) }), { DB, AI: {} } as never);
    await chamar();
    await chamar();
    const env = { DB } as unknown as EnvConhecimento;
    const l = (await (await admin(new Request("https://x/api/consultas-vazias"), env, "a@b.c", "/api/consultas-vazias")).json()) as { consulta: string; chamadas: number }[];
    expect(l).toHaveLength(1);
    expect(l[0]).toMatchObject({ consulta: "xyzzy inexistente", chamadas: 2 });
  });
});
