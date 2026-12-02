import { describe, expect, it } from "vitest";
import { hashToken, mcp, novoToken } from "../src/mcp";

const TOKEN = "nesskb_teste";

async function ambiente(pacotes = ["iso"], documentos: Record<string, string[]> = {}) {
  const hash = await hashToken(TOKEN);
  const consultas: { sql: string; binds: unknown[] }[] = [];
  const DB = {
    prepare: (sql: string) => ({
      // consultas sem parâmetros (lista de frameworks do STRM)
      all: async () => ({ results: sql.includes("FROM strm_frameworks") ? [{ id: "iso", nome: "ISO 27002:2022", itens: 93 }] : [] }),
      bind: (...binds: unknown[]) => {
        consultas.push({ sql, binds });
        return {
          first: async () => (sql.includes("FROM scf_controles") ? { scf: "AST-01", nome: "Inventário" } : sql.includes("FROM chaves") && binds[0] === hash ? { id: "c1", nome: "n.posture", pacotes: JSON.stringify(pacotes), documentos: JSON.stringify(documentos) } : null),
          run: async () => ({ meta: { changes: 1 } }),
          all: async () => ({
            results: sql.includes("trechos_fts MATCH")
              ? [{ documento_id: "d1", escopo: "pacote", titulo: "ISO 27001", versao: "2022", vigencia: null, fonte: null, trecho: "A.8.16 Atividades de monitoramento", rank: -3 }]
              : sql.includes("FROM pacotes")
                ? binds.map((slug) => ({ slug, nome: "Segurança e conformidade", descricao: null, versao: "2026-10", instrucoes: "Cite a cláusula." }))
                : sql.includes("FROM strm_frameworks")
                  ? [{ id: "iso", nome: "ISO 27002:2022", itens: 93 }]
                  : sql.includes("FROM documentos")
                  ? [{ dono: "iso", titulo: "ISO 27001", versao: "2022" }, { dono: "iso", titulo: "NIST CSF", versao: "2.0" }]
                  : [],
          }),
        };
      },
    }),
    batch: async (stmts: { run(): Promise<unknown> }[]) => Promise.all(stmts.map((s) => s.run())),
  } as unknown as D1Database;
  return { env: { DB, AI: {} as Ai }, consultas };
}

const chamar = (env: Awaited<ReturnType<typeof ambiente>>["env"], corpo: unknown, token = TOKEN) =>
  mcp(new Request("https://x/mcp", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(corpo) }), env);

describe("mcp", () => {
  it("sem token válido não entra; GET não é aceito; notificação devolve 202", async () => {
    const { env } = await ambiente();
    expect((await chamar(env, { jsonrpc: "2.0", id: 1, method: "ping" }, "errado")).status).toBe(401);
    expect((await mcp(new Request("https://x/mcp", { method: "POST", body: "{}" }), env)).status).toBe(401);
    expect((await mcp(new Request("https://x/mcp"), env)).status).toBe(405);
    expect((await chamar(env, { jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202);
  });

  it("inicializa e lista as ferramentas", async () => {
    const { env } = await ambiente();
    const ini = (await (await chamar(env, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } })).json()) as { result: { protocolVersion: string; serverInfo: { name: string } } };
    expect(ini.result.protocolVersion).toBe("2025-03-26");
    expect(ini.result.serverInfo.name).toBe("ness.KNOW");
    const futura = (await (await chamar(env, { jsonrpc: "2.0", id: 9, method: "initialize", params: { protocolVersion: "2099-01-01" } })).json()) as { result: { protocolVersion: string } };
    expect(futura.result.protocolVersion).toBe("2025-06-18");
    const l = (await (await chamar(env, { jsonrpc: "2.0", id: 2, method: "tools/list" })).json()) as { result: { tools: { name: string }[] } };
    expect(l.result.tools.map((t) => t.name)).toEqual(["listar_pacotes", "buscar_conhecimento", "correlacionar", "cobertura", "detalhar_controle", "obter_skill", "cve_consultar", "kev_buscar", "kev_novidades", "avisos_fabricante", "novidades", "saude_fontes", "buscar_doc_oficial", "status_provedor", "internet_estado", "ioc_consultar", "ioc_novidades", "exportar_lista", "mitre_tecnica", "wazuh_regra", "wazuh_decoder", "ator_ameaca", "yara_regra", "sigma_regra", "fda_510k_consultar", "opencre_consultar", "rfc_consultar", "listar_skills_fabricante", "ler_skill_fabricante", "ransomware_atividade"]);
  });

  it("busca só nos pacotes liberados, mesmo se pedir outro", async () => {
    const { env, consultas } = await ambiente(["iso"]);
    const r = (await (
      await chamar(env, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "buscar_conhecimento", arguments: { consulta: "monitoramento", pacotes: ["iso", "segredo"], limite: 5.5 } } })
    ).json()) as { result: { content: { text: string }[] } };
    const { trechos } = JSON.parse(r.result.content[0].text) as { trechos: { ref: string; documento: string; versao: string; fonte: Record<string, string> }[] };
    expect(trechos[0]).toMatchObject({ documento: "ISO 27001", versao: "2022" });
    expect(trechos[0].ref).toMatch(/^know-[0-9a-f]{12}$/);
    expect(trechos[0].fonte).toMatchObject({ sistema: "ness.KNOW", consulta: "monitoramento", ref: trechos[0].ref });
    const fts = consultas.find((c) => c.sql.includes("trechos_fts MATCH"))!;
    expect(fts.binds).toContain("iso");
    expect(fts.binds).not.toContain("segredo");
    expect(fts.binds.at(-1)).toBe(20); // candidatos: inteiro, mesmo com limite fracionado
  });

  it("cliente sem pacote pedido não busca nada; lista pacotes com documentos", async () => {
    const { env, consultas } = await ambiente(["iso"]);
    const vazio = (await (await chamar(env, { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "buscar_conhecimento", arguments: { consulta: "x y z w", pacotes: ["segredo"] } } })).json()) as {
      result: { content: { text: string }[] };
    };
    expect(JSON.parse(vazio.result.content[0].text)).toEqual({ trechos: [], aviso: "Nada encontrado nos pacotes liberados." });
    expect(consultas.some((c) => c.sql.includes("trechos_fts MATCH"))).toBe(false);
    const p = (await (await chamar(env, { jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "listar_pacotes" } })).json()) as { result: { content: { text: string }[] } };
    expect(JSON.parse(p.result.content[0].text)).toEqual({
      pacotes: [{ slug: "iso", nome: "Segurança e conformidade", descricao: null, versao: "2026-10", instrucoes: "Cite a cláusula.", documentos: [{ titulo: "ISO 27001", versao: "2022" }, { titulo: "NIST CSF", versao: "2.0" }] }],
      skills: [],
    });
  });

  it("token novo é longo, prefixado e o hash é estável", async () => {
    const t = novoToken();
    expect(t).toMatch(/^nesskb_[A-Za-z0-9_-]{43}$/);
    expect(await hashToken(t)).toBe(await hashToken(t));
    expect(await hashToken(t)).not.toBe(await hashToken(novoToken()));
  });

  it("chave restrita: busca e lista só as normas escolhidas", async () => {
    const { env, consultas } = await ambiente(["iso"], { iso: ["NIST CSF"] });
    await chamar(env, { jsonrpc: "2.0", id: 6, method: "tools/call", params: { name: "buscar_conhecimento", arguments: { consulta: "monitoramento" } } });
    const fts = consultas.find((c) => c.sql.includes("trechos_fts MATCH"))!;
    expect(fts.sql).toContain("d.titulo IN (?)");
    expect(fts.binds).toContain("NIST CSF");
    const p = (await (await chamar(env, { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "listar_pacotes" } })).json()) as { result: { content: { text: string }[] } };
    const { pacotes } = JSON.parse(p.result.content[0].text) as { pacotes: { restrito?: boolean; documentos: { titulo: string }[] }[] };
    expect(pacotes[0].restrito).toBe(true);
    expect(pacotes[0].documentos.map((d) => d.titulo)).toEqual(["NIST CSF"]);
  });
  it("correlacionar exige o pacote scf-strm e valida os argumentos", async () => {
    const { env } = await ambiente(["iso"]);
    const sem = (await (await chamar(env, { jsonrpc: "2.0", id: 8, method: "tools/call", params: { name: "correlacionar", arguments: { item: "8.16", de: "iso", para: ["cis"] } } })).json()) as {
      result: { isError?: boolean; content: { text: string }[] };
    };
    expect(sem.result.isError).toBe(true);
    expect(sem.result.content[0].text).toContain("scf-strm");
    const { env: env2 } = await ambiente(["scf-strm"]);
    const faltando = (await (await chamar(env2, { jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "correlacionar", arguments: { item: "8.16" } } })).json()) as { result: { isError?: boolean } };
    expect(faltando.result.isError).toBe(true);
  });
  it("detalhar_controle exige o pacote scf-strm e o id", async () => {
    const chamada = (args: Record<string, unknown>) => ({ jsonrpc: "2.0", id: 11, method: "tools/call", params: { name: "detalhar_controle", arguments: args } });
    const { env } = await ambiente(["iso"]);
    const sem = (await (await chamar(env, chamada({ scf: "MON-02" }))).json()) as { result: { isError?: boolean; content: { text: string }[] } };
    expect(sem.result.isError).toBe(true);
    expect(sem.result.content[0].text).toContain("scf-strm");
    const { env: env2 } = await ambiente(["scf-strm"]);
    expect(((await (await chamar(env2, chamada({}))).json()) as { result: { isError?: boolean } }).result.isError).toBe(true);
  });
  it("cobertura exige o pacote scf-strm e valida os argumentos", async () => {
    const chamada = (args: Record<string, unknown>) => ({ jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "cobertura", arguments: args } });
    const { env } = await ambiente(["iso"]);
    const sem = (await (await chamar(env, chamada({ de: "iso", implementados: ["8.16"], alvo: "cis" }))).json()) as { result: { isError?: boolean; content: { text: string }[] } };
    expect(sem.result.isError).toBe(true);
    expect(sem.result.content[0].text).toContain("scf-strm");
    const { env: env2 } = await ambiente(["scf-strm"]);
    const faltando = (await (await chamar(env2, chamada({ de: "iso", alvo: "cis" }))).json()) as { result: { isError?: boolean } };
    expect(faltando.result.isError).toBe(true);
  });
  it("correlacionar tira repetidos de para antes de limitar a 10 destinos", async () => {
    const { env, consultas } = await ambiente(["scf-strm"]);
    const para = ["a", "a", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k"]; // 13 entradas, 11 distintas
    await chamar(env, { jsonrpc: "2.0", id: 11, method: "tools/call", params: { name: "correlacionar", arguments: { item: "AST-01", de: "scf", para } } });
    const q = consultas.find((c) => c.sql.includes("FROM strm_frameworks WHERE id IN"));
    expect(q?.binds).toEqual(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]);
  });
  it("listar_pacotes traz frameworks só no pacote scf-strm", async () => {
    const ler = async (pacotes: string[]) => {
      const { env } = await ambiente(pacotes);
      const r = (await (await chamar(env, { jsonrpc: "2.0", id: 10, method: "tools/call", params: { name: "listar_pacotes" } })).json()) as { result: { content: { text: string }[] } };
      return (JSON.parse(r.result.content[0].text) as { pacotes: { slug: string; frameworks?: unknown[] }[] }).pacotes;
    };
    const com = await ler(["iso", "scf-strm"]);
    expect(com.find((x) => x.slug === "scf-strm")?.frameworks).toEqual([{ id: "iso", nome: "ISO 27002:2022", itens: 93 }]);
    expect(com.find((x) => x.slug === "iso")).not.toHaveProperty("frameworks");
    expect((await ler(["iso"]))[0]).not.toHaveProperty("frameworks");
  });
  it("registra o uso por ferramenta (nome inventado vira desconhecida) e não guarda a consulta", async () => {
    const { env, consultas } = await ambiente();
    await chamar(env, { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } });
    await chamar(env, { jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "listar_pacotes" } });
    await chamar(env, { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "x".repeat(5000) } });
    await chamar(env, { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "buscar_conhecimento", arguments: { consulta: "segredo do cliente" } } });
    await chamar(env, { jsonrpc: "2.0", id: 5, method: "ping" });
    const usos = consultas.filter((c) => c.sql.includes("INSERT INTO uso_chaves"));
    expect(usos.map((c) => c.binds)).toEqual([["c1", "initialize"], ["c1", "listar_pacotes"], ["c1", "desconhecida"], ["c1", "buscar_conhecimento"]]);
    expect(JSON.stringify(consultas.filter((c) => c.sql.includes("uso_chaves")))).not.toContain("segredo do cliente");
    // O último uso só é regravado quando passou mais de uma hora.
    expect(consultas.filter((c) => c.sql.includes("UPDATE chaves SET usado_em"))[0].sql).toContain("-1 hour");
  });
  it("com o limite da chave estourado responde 429 sem consultar nada; dentro do limite segue normal", async () => {
    const { env, consultas } = await ambiente();
    const chaves: string[] = [];
    const comLimite = (success: boolean) =>
      ({ ...env, LIMITE_MCP: { limit: async ({ key }: { key: string }) => (chaves.push(key), { success }) } }) as unknown as typeof env;

    const r = await chamar(comLimite(false), { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "listar_pacotes" } });
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBe("30");
    expect(((await r.json()) as { error: { code: number } }).error.code).toBe(-32002);
    expect(consultas.some((c) => c.sql.includes("uso_chaves"))).toBe(false);

    expect((await chamar(comLimite(true), { jsonrpc: "2.0", id: 2, method: "ping" })).status).toBe(200);
    expect(chaves).toEqual(["c1", "c1"]); // o limite é por chave
    expect((await chamar(comLimite(false), { jsonrpc: "2.0", id: 3, method: "ping" }, "errado")).status).toBe(401); // chave inválida não chega ao limitador da chave
  });
  it("requisição com Origin fora de ORIGENS_MCP recebe 403 antes de qualquer consulta; sem Origin ou com Origin liberado segue", async () => {
    const { env, consultas } = await ambiente();
    const com = (origem?: string, lista?: string) =>
      mcp(new Request("https://x/mcp", { method: "POST", headers: { authorization: `Bearer ${TOKEN}`, ...(origem ? { origin: origem } : {}) }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }) }), { ...env, ORIGENS_MCP: lista } as never);

    const r = await com("https://site.malicioso");
    expect(r.status).toBe(403);
    expect(((await r.json()) as { error: { message: string } }).error.message).toContain("origem");
    expect(consultas).toHaveLength(0);
    expect((await com("https://claude.ai", "https://outro.app, https://claude.ai")).status).toBe(200);
    expect((await com("https://site.malicioso", "https://claude.ai")).status).toBe(403);
    expect((await com()).status).toBe(200); // cliente que não é navegador não manda Origin
  });
  it("token ausente ou inválido conta por IP em LIMITE_AUTH: 401 dentro do limite, 429 depois; chave válida não passa por ele", async () => {
    const { env, consultas } = await ambiente();
    const ips: string[] = [];
    const comAuth = (success: boolean) => ({ ...env, LIMITE_AUTH: { limit: async ({ key }: { key: string }) => (ips.push(key), { success }) } }) as unknown as typeof env;
    const pedido = (e: typeof env, token?: string) =>
      mcp(new Request("https://x/mcp", { method: "POST", headers: { "cf-connecting-ip": "203.0.113.9", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }) }), e);

    expect((await pedido(comAuth(true))).status).toBe(401);
    expect((await pedido(comAuth(true), "errado")).status).toBe(401);
    expect(consultas.filter((c) => c.sql.includes("FROM chaves"))).toHaveLength(1); // sem token, nem chega ao banco
    const r = await pedido(comAuth(false), "errado");
    expect(r.status).toBe(429);
    expect(r.headers.get("retry-after")).toBe("30");
    expect((await pedido(comAuth(false), TOKEN)).status).toBe(200);
    expect(ips).toEqual(["203.0.113.9", "203.0.113.9", "203.0.113.9"]);
  });
});
