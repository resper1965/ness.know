// ness.KNOW: base de conhecimento por MCP (Streamable HTTP, sem sessão): outros projetos consultam os pacotes que lhes foram liberados.
// Autenticação por chave de API (Bearer), guardada só em hash na tabela `chaves`; /mcp fica fora do Cloudflare Access.
import { buscarEm, type EnvBusca } from "./busca";
import { escopoDe, listaDe, restricoesDe } from "./escopo";
import type { EnvFontes } from "./fontes/base";
import { chamarFonte, FERRAMENTAS_FONTES } from "./fontes/ferramentas";
import { visivel } from "./skills";
import { cobertura, correlacionar, detalharControle, MAX_DESTINOS, MAX_IMPLEMENTADOS, PACOTE_STRM } from "./strm";

export { restricoesDe };

export interface EnvMcp extends EnvBusca, EnvFontes {
  /** Ajustes medidos com scripts/avaliar-busca.mjs: "1" liga o rerank; número troca a nota mínima da semântica. */
  BUSCA_RERANK?: string;
  BUSCA_MINIMO?: string;
  /** Limite de chamadas por chave (Rate Limiting da Cloudflare). Sem o binding, não há limite (testes e wrangler dev sem ele). */
  LIMITE_MCP?: RateLimit;
  /** Limite de tentativas com token ausente ou inválido, por IP. Sem o binding, não há limite. */
  LIMITE_AUTH?: RateLimit;
  /** Origens de navegador aceitas no /mcp, separadas por vírgula. Requisição com Origin fora da lista é recusada; sem Origin (agente, CLI) passa. */
  ORIGENS_MCP?: string;
}

/** Versões que este servidor implementa (HTTP sem sessão, só ferramentas). Pedido fora da lista recebe a mais nova. */
const VERSOES = ["2025-06-18", "2025-03-26"];

export interface Cliente {
  id: string;
  nome: string;
  pacotes: string[];
  /** Pacotes restritos a algumas normas: slug → títulos. Pacote fora do mapa vale inteiro. */
  documentos: Record<string, string[]>;
}

export async function hashToken(token: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)));
  return Array.from(h, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Token novo: 32 bytes aleatórios em base64url, prefixado para ser reconhecível em vazamentos. */
export function novoToken(): string {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return `nesskb_${btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

export const tokenDe = (req: Request) => req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];

export async function clienteDe(token: string, db: D1Database): Promise<Cliente | null> {
  const c = await db
    .prepare("SELECT id, nome, pacotes, documentos, pessoa FROM chaves WHERE token_hash = ? AND ativo = 1 AND (expira_em IS NULL OR expira_em > datetime('now'))")
    .bind(await hashToken(token))
    .first<{ id: string; nome: string; pacotes: string; documentos?: string; pessoa?: string | null }>();
  if (!c) return null;
  // Chave emitida por OAuth: o escopo é o da pessoa hoje (regras podem ter mudado desde a emissão); o gravado na chave é ignorado.
  if (c.pessoa) return { id: c.id, nome: c.nome, ...(await escopoDe(db, c.pessoa)) };
  return { id: c.id, nome: c.nome, pacotes: listaDe(c.pacotes), documentos: restricoesDe(c.documentos) };
}

const FERRAMENTAS_BASE = [
  {
    name: "listar_pacotes",
    description: "Lista os pacotes liberados (normas, leis, frameworks) em JSON: slug, nome, versão, instruções de uso e os documentos que esta chave enxerga, com versão. restrito: true indica que a chave vê só parte do pacote.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "buscar_conhecimento",
    description:
      "Busca por significado e por palavra nos documentos dos pacotes liberados (ISO, ABNT, NIST, CIS, ITIL, regulação). Funciona com pergunta em português para texto em inglês. Devolve JSON: trechos com documento, versão, seção ou cláusula e uma fonte (ref know-…) para citar.",
    inputSchema: {
      type: "object",
      properties: {
        consulta: { type: "string", description: "pergunta ou palavras-chave" },
        pacotes: { type: "array", items: { type: "string" }, description: "opcional: restringe a estes pacotes (slugs de listar_pacotes)" },
        limite: { type: "integer", description: "quantos trechos (1 a 20, padrão 8)" },
      },
      required: ["consulta"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "correlacionar",
    description:
      "Correspondência oficial entre frameworks (SCF STRM, NIST IR 8477). Dado um item de um framework (ex.: 8.16 da ISO 27002:2022, DE.CM-01 do NIST CSF 2.0), devolve os controles SCF ligados e os itens correspondentes nos frameworks de destino, com tipo de relação (igual, subconjunto, superconjunto, intersecao) e força de 0 a 10 do elo mais fraco. Ids dos frameworks: pacote scf-strm em listar_pacotes. Controles do Anexo A da ISO 27001 estão no framework da ISO 27002. Confirme o requisito com buscar_conhecimento antes de afirmar conformidade.",
    inputSchema: {
      type: "object",
      properties: {
        item: { type: "string", description: "código do item na origem (ex.: 8.16, DE.CM-01, 8.11); com de = scf, um controle SCF (ex.: MON-01)" },
        de: { type: "string", description: "id do framework de origem (ex.: general-iso-27002-2022) ou scf" },
        para: { type: "array", items: { type: "string" }, description: `ids dos frameworks de destino, até ${MAX_DESTINOS}` },
      },
      required: ["item", "de", "para"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "cobertura",
    description:
      "Avaliação de lacunas entre frameworks pelo SCF STRM: dado o que a organização já implementou num framework (ex.: controles do Anexo A da ISO 27001 aplicados na SoA) ou em controles SCF, classifica cada item do framework alvo (ex.: TX-RAMP, NIST CSF, CIS) como coberto, parcial ou sem_cobertura, com o caminho e os controles SCF que faltam. Resultado indicativo: confirme cada lacuna no texto da norma com buscar_conhecimento. Ids em listar_pacotes, pacote scf-strm; Anexo A da ISO 27001 = framework da ISO 27002 (aceita A.8.16 ou 8.16).",
    inputSchema: {
      type: "object",
      properties: {
        de: { type: "string", description: "id do framework do que está implementado (ex.: general-iso-27002-2022) ou scf" },
        implementados: { type: "array", items: { type: "string" }, description: `itens implementados nesse framework (ex.: ["5.15", "8.16"]) ou controles SCF; até ${MAX_IMPLEMENTADOS}` },
        alvo: { type: "string", description: "id do framework a avaliar (ex.: usa-state-tx-txramp-2-0-level-2)" },
      },
      required: ["de", "implementados", "alvo"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "detalhar_controle",
    description:
      "Como avaliar um controle do SCF: descrição, pergunta de avaliação, objetivos de avaliação (o que verificar), lista de evidências a pedir, critérios de maturidade de 0 a 5, peso, periodicidade e função do NIST CSF. Use para cada lacuna de cobertura ou correlacionar (campos scf, via, scf_sem_cobertura). Aceita id antigo do SCF e diz o atual.",
    inputSchema: { type: "object", properties: { scf: { type: "string", description: "id do controle SCF (ex.: MON-02, IAC-06)" } }, required: ["scf"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "obter_skill",
    description: "Devolve uma skill: o procedimento que diz como usar as normas para um tipo de tarefa (quais buscas fazer, em que ordem e em que formato responder). Os nomes estão em listar_pacotes, campo skills. Siga o procedimento ao responder.",
    inputSchema: { type: "object", properties: { nome: { type: "string", description: "nome da skill, como em listar_pacotes" } }, required: ["nome"] },
    annotations: { readOnlyHint: true },
  },
];

const FERRAMENTAS = [...FERRAMENTAS_BASE, ...FERRAMENTAS_FONTES];

type Resposta = { content: { type: "text"; text: string }[]; isError?: boolean };
const texto = (t: string, isError = false): Resposta => ({ content: [{ type: "text", text: t }], ...(isError ? { isError } : {}) });

async function chamar(env: EnvMcp, cliente: Cliente, nome: string, args: Record<string, unknown>): Promise<Resposta> {
  if (nome === "listar_pacotes") {
    if (!cliente.pacotes.length) return texto(JSON.stringify({ pacotes: [] }));
    const marcas = cliente.pacotes.map(() => "?").join(", ");
    const [p, d, sk] = await Promise.all([
      env.DB.prepare(`SELECT slug, nome, descricao, versao, instrucoes FROM pacotes WHERE slug IN (${marcas}) ORDER BY slug`)
        .bind(...cliente.pacotes)
        .all<{ slug: string; nome: string; descricao: string | null; versao: string | null; instrucoes: string }>(),
      env.DB.prepare(`SELECT dono, titulo, versao FROM documentos WHERE escopo = 'pacote' AND status = 'ok' AND dono IN (${marcas}) ORDER BY titulo`)
        .bind(...cliente.pacotes)
        .all<{ dono: string; titulo: string; versao: string | null }>(),
      env.DB.prepare("SELECT nome, descricao, normas FROM skills ORDER BY nome").all<{ nome: string; descricao: string; normas: string }>(),
    ]);
    const frameworks = cliente.pacotes.includes(PACOTE_STRM)
      ? (await env.DB.prepare("SELECT id, nome, itens FROM strm_frameworks ORDER BY id").all<{ id: string; nome: string; itens: number }>()).results
      : [];
    const pacotes = p.results.map((x) => {
      const so = cliente.documentos[x.slug];
      const documentos = d.results.filter((y) => y.dono === x.slug && (!so || so.includes(y.titulo))).map((y) => ({ titulo: y.titulo, versao: y.versao }));
      return { ...x, ...(so ? { restrito: true } : {}), documentos, ...(x.slug === PACOTE_STRM ? { frameworks } : {}) };
    });
    const skills = sk.results.filter((x) => visivel(restricoesDe(x.normas), cliente)).map(({ nome, descricao }) => ({ nome, descricao }));
    return texto(JSON.stringify({ pacotes, skills }, null, 1));
  }
  if (nome === "buscar_conhecimento") {
    const consulta = typeof args.consulta === "string" ? args.consulta.trim().slice(0, 2000) : "";
    if (!consulta) return texto("informe a consulta", true);
    // Só pacotes liberados: o filtro pedido nunca amplia o acesso.
    const pedidos = Array.isArray(args.pacotes) ? args.pacotes.filter((x): x is string => typeof x === "string") : [];
    const slugs = pedidos.length ? cliente.pacotes.filter((s) => pedidos.includes(s)) : cliente.pacotes;
    const limite = Math.min(Math.max(Math.floor(Number(args.limite)) || 8, 1), 20); // inteiro: vai para o LIMIT do SQLite
    const alvos = slugs.map((dono) => ({ escopo: "pacote" as const, dono, ...(cliente.documentos[dono] ? { titulos: cliente.documentos[dono] } : {}) }));
    const r = await buscarEm(env, alvos, consulta, { limite, rerank: env.BUSCA_RERANK === "1", minimo: env.BUSCA_MINIMO && Number.isFinite(Number(env.BUSCA_MINIMO)) ? Number(env.BUSCA_MINIMO) : undefined });
    if (!r.length) {
      await env.DB
        .prepare("INSERT INTO consultas_vazias (dia, consulta, pacotes) VALUES (date('now'), ?, ?) ON CONFLICT (dia, consulta, pacotes) DO UPDATE SET chamadas = chamadas + 1")
        .bind(consulta.slice(0, 120), slugs.join(","))
        .run()
        .catch(() => undefined); // medir nunca derruba a resposta
      return texto(JSON.stringify({ trechos: [], aviso: "Nada encontrado nos pacotes liberados." })); // mesmo formato do resultado
    }
    // JSON com uma fonte por trecho ({sistema, consulta, ref, coletado_em}): quem cita (ex.: ness.brain) confere a ref.
    const coletado_em = new Date().toISOString();
    const trechos = await Promise.all(
      r.map(async (t) => {
        const ref = `know-${(await hashToken(`${t.documento_id}|${t.trecho}`)).slice(0, 12)}`;
        return { ref, documento: t.titulo, versao: t.versao, secao: t.secao ?? null, trecho: t.trecho, fonte: { sistema: "ness.KNOW", consulta, ref, coletado_em } };
      }),
    );
    return texto(JSON.stringify({ trechos }, null, 1));
  }
  if (nome === "correlacionar") {
    if (!cliente.pacotes.includes(PACOTE_STRM)) return texto(`esta chave não libera o pacote ${PACOTE_STRM} (correspondência entre frameworks)`, true);
    const item = typeof args.item === "string" ? args.item.slice(0, 60) : "";
    const de = typeof args.de === "string" ? args.de.slice(0, 120) : "";
    const para = Array.isArray(args.para) ? [...new Set(args.para.filter((x): x is string => typeof x === "string"))].slice(0, MAX_DESTINOS).map((x) => x.slice(0, 120)) : [];
    if (!item.trim() || !de || !para.length) return texto("informe item, de e para (ids em listar_pacotes, pacote scf-strm)", true);
    const r = await correlacionar(env.DB, item, de, para);
    if ("erro" in r) return texto(r.erro, true);
    return texto(JSON.stringify({ ...r, fonte: { sistema: "ness.KNOW", base: `SCF STRM ${r.versao_scf ?? ""}`.trim(), consulta: `${de} ${item}`, coletado_em: new Date().toISOString() } }, null, 1));
  }
  if (nome === "cobertura") {
    if (!cliente.pacotes.includes(PACOTE_STRM)) return texto(`esta chave não libera o pacote ${PACOTE_STRM} (correspondência entre frameworks)`, true);
    const de = typeof args.de === "string" ? args.de.slice(0, 120) : "";
    const alvo = typeof args.alvo === "string" ? args.alvo.slice(0, 120) : "";
    const implementados = Array.isArray(args.implementados) ? args.implementados.filter((x): x is string => typeof x === "string").slice(0, MAX_IMPLEMENTADOS).map((x) => x.slice(0, 60)) : [];
    if (!de || !alvo || !implementados.length) return texto("informe de, implementados e alvo (ids em listar_pacotes, pacote scf-strm)", true);
    const r = await cobertura(env.DB, de, implementados, alvo);
    if ("erro" in r) return texto(r.erro, true);
    return texto(JSON.stringify({ ...r, fonte: { sistema: "ness.KNOW", base: `SCF STRM ${r.versao_scf ?? ""}`.trim(), consulta: `${de} → ${alvo} (${implementados.length} implementados)`, coletado_em: new Date().toISOString() } }, null, 1));
  }
  if (nome === "detalhar_controle") {
    if (!cliente.pacotes.includes(PACOTE_STRM)) return texto(`esta chave não libera o pacote ${PACOTE_STRM} (correspondência entre frameworks)`, true);
    const scf = typeof args.scf === "string" ? args.scf.slice(0, 30) : "";
    if (!scf.trim()) return texto("informe scf (ex.: MON-02)", true);
    const r = await detalharControle(env.DB, scf);
    if ("erro" in r) return texto(r.erro, true);
    return texto(JSON.stringify({ ...r, fonte: { sistema: "ness.KNOW", base: "Secure Controls Framework (SCF)", consulta: scf, coletado_em: new Date().toISOString() } }, null, 1));
  }
  if (nome === "obter_skill") {
    const pedida = typeof args.nome === "string" ? args.nome.trim().slice(0, 63) : "";
    if (!pedida) return texto("informe nome (os nomes estão em listar_pacotes, campo skills)", true);
    const s = await env.DB.prepare("SELECT nome, descricao, normas, buscas, corpo, versao FROM skills WHERE nome = ?").bind(pedida).first<{ nome: string; descricao: string; normas: string; buscas: string | null; corpo: string; versao: string | null }>();
    // Inexistente e não liberada dão a mesma resposta: a chave não descobre skills que não enxerga.
    if (!s || !visivel(restricoesDe(s.normas), cliente)) return texto(`skill não encontrada: ${pedida}. Os nomes estão em listar_pacotes, campo skills`, true);
    let buscas: string[] = [];
    try {
      buscas = (JSON.parse(s.buscas || "[]") as unknown[]).filter((x): x is string => typeof x === "string");
    } catch {}
    return texto(JSON.stringify({ nome: s.nome, descricao: s.descricao, versao: s.versao, buscas, corpo: s.corpo, fonte: { sistema: "ness.KNOW", base: "skills", consulta: s.nome, coletado_em: new Date().toISOString() } }, null, 1));
  }
  // Fontes externas e públicas (KEV, EPSS, avisos): sem escopo por pacote, qualquer chave válida chega.
  const externa = await chamarFonte(env, nome, args);
  if (externa) return externa;
  return texto(`ferramenta desconhecida: ${nome}`, true);
}

/**
 * Uso da chave: contagem por dia e ferramenta (sem o texto da consulta) e último uso, no máximo uma vez por hora.
 * Falha ao registrar não derruba a consulta.
 */
async function registrarUso(db: D1Database, chaveId: string, ferramenta: string): Promise<void> {
  try {
    await db.batch([
      db
        .prepare("INSERT INTO uso_chaves (chave_id, dia, ferramenta, chamadas) VALUES (?, date('now'), ?, 1) ON CONFLICT (chave_id, dia, ferramenta) DO UPDATE SET chamadas = chamadas + 1")
        .bind(chaveId, ferramenta),
      db.prepare("UPDATE chaves SET usado_em = datetime('now') WHERE id = ? AND (usado_em IS NULL OR usado_em < datetime('now', '-1 hour'))").bind(chaveId),
    ]);
  } catch (e) {
    console.warn("uso não registrado", chaveId, String(e));
  }
}

const rpc = (id: unknown, result: unknown) => Response.json({ jsonrpc: "2.0", id, result });
const rpcErro = (id: unknown, code: number, message: string, status = 200) => Response.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { status });

const limiteExcedido = () =>
  Response.json({ jsonrpc: "2.0", id: null, error: { code: -32002, message: "limite de requisições excedido; tente de novo em instantes" } }, { status: 429, headers: { "retry-after": "30" } });

/**
 * Token ausente ou inválido: conta a falha por IP, e quem insiste recebe 429 em vez de 401.
 * shortcut: o token errado já custou uma leitura no D1 quando chega aqui (só o token ausente a evita); suficiente contra laço e
 * tentativa em série, não contra um volume que o Rate Limiting da Cloudflare deixaria passar. Subir para uma regra de WAF se precisar.
 */
export async function recusar(req: Request, env: EnvMcp): Promise<Response> {
  if (env.LIMITE_AUTH && !(await env.LIMITE_AUTH.limit({ key: req.headers.get("cf-connecting-ip") ?? "sem-ip" })).success) return limiteExcedido();
  // resource_metadata leva o cliente OAuth à descoberta (oauth.ts); cliente com chave nesskb_ ignora.
  const r = rpcErro(null, -32001, "token inválido", 401);
  r.headers.set("www-authenticate", `Bearer realm="ness-know-mcp", resource_metadata="${new URL(req.url).origin}/.well-known/oauth-protected-resource"`);
  return r;
}

export async function mcp(req: Request, env: EnvMcp): Promise<Response> {
  if (req.method !== "POST") return new Response("use POST", { status: 405, headers: { allow: "POST" } });
  // A especificação do MCP pede recusar Origin desconhecido: página aberta no navegador do usuário não fala com o servidor por ele.
  const origem = req.headers.get("origin");
  if (origem && !(env.ORIGENS_MCP ?? "").split(",").some((o) => o.trim() === origem)) return rpcErro(null, -32003, "origem não permitida", 403);
  const token = tokenDe(req);
  const cliente = token ? await clienteDe(token, env.DB) : null;
  if (!cliente) return recusar(req, env);
  // Uma chave vazada ou um agente em laço não consome sem fim a cota do Workers AI e do Vectorize.
  if (env.LIMITE_MCP && !(await env.LIMITE_MCP.limit({ key: cliente.id })).success)
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32002, message: "limite de requisições da chave excedido; tente de novo em instantes" } }, { status: 429, headers: { "retry-after": "30" } });
  const m = (await req.json().catch(() => null)) as { id?: unknown; method?: unknown; params?: Record<string, unknown> } | null;
  if (!m || typeof m !== "object" || Array.isArray(m) || typeof m.method !== "string") return rpcErro(null, -32600, "requisição inválida", 400);
  if (m.id === undefined) return new Response(null, { status: 202 }); // notificação (ex.: notifications/initialized)

  // Nome de ferramenta que não existe vira "desconhecida": a chave não cria linhas novas à vontade.
  if (m.method === "initialize" || m.method === "tools/list" || m.method === "tools/call") {
    const chamada = typeof m.params?.name === "string" ? m.params.name : "";
    await registrarUso(env.DB, cliente.id, m.method !== "tools/call" ? m.method : FERRAMENTAS.some((f) => f.name === chamada) ? chamada : "desconhecida");
  }

  switch (m.method) {
    case "initialize":
      return rpc(m.id, {
        protocolVersion: VERSOES.includes(String(m.params?.protocolVersion)) ? m.params?.protocolVersion : VERSOES[0],
        capabilities: { tools: {} },
        serverInfo: { name: "ness.KNOW", version: "1.0.0" },
        instructions: "ness.KNOW: base de normas e frameworks curada pela ness. Use buscar_conhecimento e cite documento, versão e seção.",
      });
    case "ping":
      return rpc(m.id, {});
    case "tools/list":
      return rpc(m.id, { tools: FERRAMENTAS });
    case "tools/call": {
      const nome = typeof m.params?.name === "string" ? m.params.name : "";
      const args = m.params?.arguments && typeof m.params.arguments === "object" ? (m.params.arguments as Record<string, unknown>) : {};
      try {
        return rpc(m.id, await chamar(env, cliente, nome, args));
      } catch (e) {
        console.error("mcp", nome, String(e));
        return rpc(m.id, texto("falha ao consultar a base", true));
      }
    }
    default:
      return rpcErro(m.id, -32601, `método não suportado: ${m.method}`);
  }
}
