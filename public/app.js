// ness.know — admin. Todo texto vindo do servidor entra por textContent.
import { chavesComPacote } from "./filtro.js";
import { mensagemEnvio, mensagemPronta } from "./mensagem.js";
import { resumoDoPadrao } from "./padrao.js";
const $ = (s) => document.querySelector(s);
const el = (tag, txt, cls) => {
  const e = document.createElement(tag);
  if (txt != null) e.textContent = txt;
  if (cls) e.className = cls;
  return e;
};
const botao = (txt, cls, aoClicar) => {
  const b = el("button", txt, cls);
  b.type = "button";
  if (aoClicar) b.addEventListener("click", aoClicar);
  return b;
};
const celula = (conteudo, cls) => {
  const td = el("td", null, cls);
  td.append(...[conteudo].flat().filter((x) => x != null).map((c) => (c instanceof Node ? c : document.createTextNode(String(c)))));
  return td;
};
const esqueleto = (colunas, linhas = 3) =>
  Array.from({ length: linhas }, () => {
    const tr = el("tr", null, "esqueleto");
    for (let i = 0; i < colunas; i++) tr.append(celula(el("span"), i > 1 ? "esconde-estreito" : null));
    return tr;
  });
const vazio = (colunas, titulo, texto) => {
  const tr = el("tr");
  const td = el("td", null, "vazio");
  td.colSpan = colunas;
  td.append(el("strong", titulo), texto);
  tr.append(td);
  return tr;
};
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/* ---------- Datas (o banco grava UTC sem fuso) ---------- */
const dataDe = (s) => (s ? new Date(`${s.replace(" ", "T")}Z`) : null);
const fmtData = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
const fmtHora = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const rel = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
function quando(s) {
  const d = dataDe(s);
  if (!d || Number.isNaN(+d)) return "nunca";
  const min = Math.round((d - Date.now()) / 60000);
  if (min > -1) return "agora";
  if (min > -60) return rel.format(min, "minute");
  if (min > -60 * 24) return rel.format(Math.round(min / 60), "hour");
  if (min > -60 * 24 * 7) return rel.format(Math.round(min / 1440), "day");
  return fmtData.format(d);
}

/* ---------- API ---------- */
class SemAcesso extends Error {
  constructor(status) {
    super("sem acesso");
    this.status = status;
  }
}
async function api(caminho, opcoes = {}) {
  let r;
  try {
    r = await fetch(caminho, { credentials: "same-origin", redirect: "manual", ...opcoes, headers: { "content-type": "application/json", ...(opcoes.headers || {}) } });
  } catch {
    throw new Error("Sem conexão com o ness.know. Confira a internet e tente de novo.");
  }
  if (r.status === 401 || r.status === 403 || r.redirected || r.type === "opaqueredirect") throw new SemAcesso(r.status);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.erro ? `${j.erro[0].toUpperCase()}${j.erro.slice(1)}.` : `O servidor respondeu ${r.status}. Tente de novo em instantes.`), { dados: j, codigo: [r.status, r.headers.get("cf-ray")].filter(Boolean).join(" · ") });
  return j;
}
function falhou(err, destino) {
  if (err instanceof SemAcesso) {
    const negado = err.status === 403; // 403: a sessão vale, mas o e-mail não está na lista; 401 e redirecionamento: sessão vencida
    $("#portao-titulo").textContent = negado ? "Este e-mail não tem acesso" : "Sua sessão expirou";
    $("#portao-texto").textContent = negado ? "O ness.know só abre para quem está na lista de administradores. Peça a inclusão a quem administra e depois tente de novo." : "Entre de novo com o e-mail corporativo. Se o acesso continuar recusado, este e-mail não está na lista de administradores; peça a inclusão ao responsável.";
    return document.body.classList.add("fora");
  }
  if (destino) {
    destino.textContent = err.message;
    destino.hidden = false;
  } else (document.querySelector(".painel:not([hidden]) .alerta") ?? document.querySelector(".alerta")).textContent = err.message;
}
$("#entrar").addEventListener("click", () => location.reload());

/* ---------- Abas ---------- */
const abas = [...document.querySelectorAll('[role="tab"]')];
function abrir(id, foco = false) {
  for (const a of abas) {
    const ativa = a.getAttribute("aria-controls") === id;
    a.setAttribute("aria-selected", String(ativa));
    a.tabIndex = ativa ? 0 : -1;
    document.getElementById(a.getAttribute("aria-controls")).hidden = !ativa;
    if (ativa && foco) a.focus();
    if (ativa) a.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  if (location.hash !== `#${id}`) history.replaceState(null, "", `#${id}`);
}
abas.forEach((a, i) => {
  a.addEventListener("click", () => abrir(a.getAttribute("aria-controls")));
  a.addEventListener("keydown", (e) => {
    const alvo = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: abas.length - 1 }[e.key];
    if (alvo == null) return;
    e.preventDefault();
    abrir(abas[(alvo + abas.length) % abas.length].getAttribute("aria-controls"), true);
  });
});
const inicial = location.hash.slice(1);
if (abas.some((a) => a.getAttribute("aria-controls") === inicial)) abrir(inicial);

/* ---------- Copiar ---------- */
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-copiar]");
  if (!b) return;
  try {
    await navigator.clipboard.writeText(document.getElementById(b.dataset.copiar).textContent);
    b.textContent = "Copiado";
    b.classList.add("feito");
    if (["token-novo", "token-envio", "msg-envio"].includes(b.dataset.copiar)) segredoPendente = false;
  } catch {
    b.textContent = "Selecione e copie";
  }
  setTimeout(() => {
    b.textContent = "Copiar";
    b.classList.remove("feito");
  }, 1800);
});
function codigo(id, texto, quebra = false) {
  const d = el("div", null, "codigo");
  const pre = el("pre", texto);
  if (quebra) pre.className = "quebra"; // mensagem em prosa: quebra a linha em vez de rolar de lado
  pre.id = id;
  const b = botao("Copiar", "secundario copiar");
  b.dataset.copiar = id;
  d.append(pre, b);
  return d;
}

/* ---------- Estado ---------- */
let pacotes = [];
let nomes = {};
let chaveAtual = null;
let segredoPendente = false; // chave recém-criada que ainda não foi copiada
addEventListener("beforeunload", (e) => {
  if (segredoPendente) e.preventDefault(); // a chave não aparece de novo
});
let clienteAtual = "claude-code";
let verRevogadas = false;
const filtro = new Set();
const URL_MCP = `${location.origin}/mcp`;

/* ---------- Receitas ---------- */
const receitas = (chave) => [
  { id: "claude-code", nome: "Claude Code", onde: "No terminal, na pasta do projeto. Acrescente --scope user para valer em todos os projetos.", texto: `claude mcp add --transport http ness-know ${URL_MCP} \\\n  --header "Authorization: Bearer ${chave}"` },
  {
    id: "codex",
    nome: "Codex",
    onde: "Em ~/.codex/config.toml, que vale para a CLI e para a extensão. A chave fica na variável NESS_KNOW_TOKEN do sistema, fora do arquivo.",
    texto: `[mcp_servers.ness-know]\nurl = "${URL_MCP}"\nbearer_token_env_var = "NESS_KNOW_TOKEN"\n\n# a chave, uma vez por máquina:\n# Windows:     setx NESS_KNOW_TOKEN "${chave}"\n# macOS/Linux: export NESS_KNOW_TOKEN="${chave}"`,
  },
  { id: "cursor", nome: "Cursor", onde: "Em .cursor/mcp.json no projeto, ou em ~/.cursor/mcp.json para todos.", texto: JSON.stringify({ mcpServers: { "ness-know": { url: URL_MCP, headers: { Authorization: `Bearer ${chave}` } } } }, null, 2) },
  { id: "vscode", nome: "VS Code", onde: "Em .vscode/mcp.json no projeto, para o Copilot em modo agente.", texto: JSON.stringify({ servers: { "ness-know": { type: "http", url: URL_MCP, headers: { Authorization: `Bearer ${chave}` } } } }, null, 2) },
  {
    id: "claude-desktop",
    nome: "Claude Desktop",
    onde: "NÃO use \"Adicionar conector personalizado\" (ele só aceita OAuth e vai falhar). Abra Configurações › Desenvolvedor › Editar config (no Mac: ~/Library/Application Support/Claude/claude_desktop_config.json), cole o bloco abaixo dentro de mcpServers e reinicie o Claude com Cmd+Q (Windows: feche pela bandeja). Exige Node instalado (nodejs.org, versão LTS).",
    texto: JSON.stringify({ mcpServers: { "ness-know": { command: "npx", args: ["-y", "mcp-remote", URL_MCP, "--header", `Authorization: Bearer ${chave}`] } } }, null, 2),
  },
  { id: "chatgpt", nome: "ChatGPT e Claude web", onde: "Ainda não é possível.", texto: "Os conectores do ChatGPT e do claude.ai só aceitam OAuth ou acesso sem autenticação.\nO ness.know usa chave no cabeçalho; por enquanto, use um dos outros agentes.", sem: true },
];

function mostrarReceita() {
  const chave = chaveAtual?.token ?? "SUA_CHAVE";
  const lista = receitas(chave);
  const r = lista.find((x) => x.id === clienteAtual) ?? lista[0];
  for (const b of $("#clientes").children) b.setAttribute("aria-pressed", String(b.dataset.id === r.id));
  $("#receita-onde").textContent = r.onde;
  $("#receita-texto").textContent = r.texto;
  $("#receita-bloco").querySelector(".copiar").hidden = !!r.sem;
  $("#receita-nota").textContent = r.sem || r.id === "codex" ? "" : "A chave fica em texto nesse arquivo. Não o envie ao Git.";
  $("#copiar-mensagem").hidden = !chaveAtual || !!r.sem;
  $("#cmd-conferir").textContent = `curl -s ${URL_MCP} \\\n  -H "Authorization: Bearer ${chave}" \\\n  -H "content-type: application/json" \\\n  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"listar_pacotes","arguments":{}}}'`;

  const estado = $("#estado-chave");
  estado.classList.toggle("sem", !chaveAtual);
  estado.replaceChildren();
  if (chaveAtual) {
    const t = el("span");
    t.append("Os comandos abaixo já usam a chave de ", el("b", chaveAtual.nome), ". Ela some ao recarregar a página.");
    estado.append(t, botao("Usar SUA_CHAVE", "texto", () => ((chaveAtual = null), mostrarReceita())));
  } else {
    estado.append(el("span", "Os comandos abaixo usam SUA_CHAVE no lugar da chave. Gere uma para sair tudo preenchido."), botao("Gerar chave", "texto", () => (abrir("chaves"), $("#nome").focus())));
  }
}
$("#clientes").append(
  ...receitas("").map((r) => {
    const b = botao(r.nome, "chip", () => ((clienteAtual = r.id), mostrarReceita()));
    b.dataset.id = r.id;
    return b;
  }),
);
$("#copiar-mensagem").addEventListener("click", async (e) => {
  const b = e.currentTarget;
  const lista = receitas(chaveAtual.token);
  const r = lista.find((x) => x.id === clienteAtual) ?? lista[0];
  const texto = mensagemPronta({ nome: chaveAtual.nome, pacotes: chaveAtual.pacotes, agente: r.nome, onde: r.onde, receita: r.texto, conferir: $("#cmd-conferir").textContent });
  try {
    await navigator.clipboard.writeText(texto);
    b.textContent = "Copiado";
  } catch {
    b.textContent = "Não consegui copiar";
  }
  setTimeout(() => (b.textContent = "Copiar mensagem pronta"), 1800);
});
$("#url-mcp").textContent = URL_MCP;
mostrarReceita();

/* ---------- Fontes (somente leitura) ---------- */
const quandoIso = (s) => quando(s ? s.replace(/Z$/, "") : s); // as fontes devolvem ISO com Z; quando() espera o formato do banco
const TIPO_FONTE = { lote: "Coleta periódica", ao_vivo: "Consulta ao vivo", embutido: "Base embutida" };
function estadoFonte(f) {
  if (!f.ativa) return ["Pausada", "vencendo"];
  if (f.ultimo_erro) return ["Com erro", "falha"];
  if (f.aviso) return ["Desatualizada", "vencendo"];
  return [{ lote: "Em dia", ao_vivo: "Ao vivo", embutido: "Embutida" }[f.modo] ?? "Em dia", null];
}
function licencaFonte(texto) {
  const t = texto || "—";
  if (t.length <= 110) return el("span", t, "sub");
  const d = el("details", null, "sub");
  d.append(el("summary", `${t.slice(0, 100).trimEnd()}… ver mais`), el("p", t));
  return d;
}
async function carregarFontes() {
  $("#lista-fontes").replaceChildren(...esqueleto(5));
  const fontes = await api("/api/fontes");
  $("#n-fontes").textContent = fontes.length || "";
  $("#lista-fontes").replaceChildren(
    ...(fontes.length
      ? fontes.map((f) => {
          const [estado, cls] = estadoFonte(f);
          const nome = [el("strong", f.fonte || f.id), el("code", f.id, "sub"), licencaFonte(f.licenca)];
          if (f.ultimo_erro && f.erro) nome.push(el("span", `Erro: ${f.erro}`, "sub falha"));
          const coleta = f.modo === "embutido" ? [`Gerada em ${f.coletado_em ? fmtData.format(new Date(f.coletado_em)) : "—"}`] : f.modo === "ao_vivo" ? ["Sob consulta", el("span", f.coletado_em ? `última ${quandoIso(f.coletado_em)}` : "ainda não consultada", "sub")] : [quandoIso(f.coletado_em), el("span", f.frescor || "", "sub")];
          const tr = el("tr");
          tr.append(celula(nome), celula([TIPO_FONTE[f.modo] ?? f.modo, el("span", f.categoria === "conhecimento" ? "Conhecimento" : "Dado", "sub"), f.versao ? el("span", `versão ${f.versao}`, "sub") : null], "esconde-estreito"), celula(coleta, "esconde-estreito"), celula(f.modo === "ao_vivo" ? "—" : String(f.itens ?? "—"), "num"), celula(el("span", estado, cls ? `sub ${cls}` : null)));
          return tr;
        })
      : [vazio(5, "Nenhuma fonte cadastrada", "As fontes entram pelo catálogo do ness.know.")]),
  );
}

/* ---------- Pacotes ---------- */
async function carregarPacotes() {
  $("#lista-pacotes").replaceChildren(...esqueleto(4));
  pacotes = (await api("/api/pacotes")).map((p) => ({ ...p, titulos: lerLista(p.titulos) }));
  nomes = Object.fromEntries(pacotes.map((p) => [p.slug, p.nome]));
  $("#n-pacotes").textContent = pacotes.length || "";

  $("#lista-pacotes").replaceChildren(
    ...(pacotes.length
      ? pacotes.flatMap((p) => {
          const tr = el("tr");
          const detalhe = el("tr", null, "detalhe");
          detalhe.hidden = true;
          const abre = botao(null, "abre");
          abre.setAttribute("aria-expanded", "false");
          abre.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-seta"/></svg>';
          abre.append(p.nome);
          abre.addEventListener("click", () => alternarDocumentos(p, abre, detalhe));
          const nome = [abre];
          if (p.descricao) nome.push(el("span", p.descricao, "sub"));
          nome.push(el("code", p.slug, "sub"));
          tr.append(celula(nome), celula(p.versao || "—", "esconde-estreito"), celula(p.atualizado_em ? fmtData.format(dataDe(p.atualizado_em)) : "—", "esconde-estreito"), celula(p.cota_documentos ? `${p.documentos} de ${p.cota_documentos}` : String(p.documentos), "num"));
          const td = el("td");
          td.colSpan = 4;
          detalhe.append(td);
          return [tr, detalhe];
        })
      : [vazio(4, "Nenhum pacote carregado", "Use o comando abaixo para carregar o primeiro.")]),
  );

  $("#escolha").replaceChildren(...pacotes.map(blocoPacote));
  if (!pacotes.length) $("#escolha").append(el("p", "Carregue um pacote antes de gerar chaves.", "apoio vazio"));
  atualizarFormulario();

  $("#filtros").replaceChildren(
    ...pacotes.map((p) => {
      const b = botao(p.nome, "chip", () => {
        filtro.has(p.slug) ? filtro.delete(p.slug) : filtro.add(p.slug);
        b.setAttribute("aria-pressed", String(filtro.has(p.slug)));
      });
      b.setAttribute("aria-pressed", "false");
      return b;
    }),
  );
}

/** Cota de documentos e exclusão do pacote (saída de uma empresa). */
function gestaoDoPacote(p) {
  const g = el("div", null, "gestao");
  const msg = el("p", null, "apoio");
  msg.setAttribute("role", "status");
  const cota = el("input");
  Object.assign(cota, { type: "number", min: 1, max: 100000, placeholder: "sem limite", value: p.cota_documentos ?? "" });
  cota.setAttribute("aria-label", `Cota de documentos de ${p.nome}`);
  const salvar = botao("Salvar cota", "secundario pequeno", async () => {
    salvar.disabled = true;
    try {
      await api(`/api/pacotes/${p.slug}/cota`, { method: "PUT", body: JSON.stringify({ cota_documentos: cota.value ? Number(cota.value) : null }) });
      p.cota_documentos = cota.value ? Number(cota.value) : null;
      msg.textContent = cota.value ? `Cota de ${cota.value} documentos salva.` : "Sem limite de documentos.";
      opcoesEnvio();
    } catch (err) {
      err instanceof SemAcesso ? falhou(err) : (msg.textContent = err.message);
    } finally {
      salvar.disabled = false;
    }
  });
  const excluir = botao("Excluir pacote", "perigo pequeno", () => confirmarExclusao(p, g, msg));
  g.append(el("span", "Cota de documentos", "apoio"), cota, salvar, excluir, msg);
  return g;
}
function confirmarExclusao(p, g, msg) {
  const voltar = () => g.replaceWith(gestaoDoPacote(p));
  const digitado = el("input");
  Object.assign(digitado, { type: "text", placeholder: p.slug, autocomplete: "off" });
  digitado.setAttribute("aria-label", `Digite ${p.slug} para confirmar`);
  const aviso = el("p", `Apaga o pacote ${p.nome} e todos os ${p.documentos} documentos, arquivos e vetores. Não dá para desfazer. Digite ${p.slug} para confirmar.`, "apoio");
  const sim = botao("Excluir de vez", "perigo pequeno", async () => {
    sim.disabled = true;
    try {
      await api(`/api/pacotes/${p.slug}`, { method: "DELETE" });
      await carregarPacotes();
      await carregarChaves();
    } catch (err) {
      if (err instanceof SemAcesso) return falhou(err);
      const d = err.dados ?? {};
      const usos = [...(d.chaves ?? []).map((c) => `chave ${c.nome}`), ...(d.regras ?? []).map((r) => (r.tipo === "padrao" ? "o que é liberado para todos" : `liberação extra de ${r.sujeito}`)), ...(d.skills ?? []).map((k) => `skill ${k.nome}`), ...(d.envios ?? []).map((k) => `chave de envio ${k.nome}`)];
      aviso.textContent = usos.length ? `${err.message} Ainda usam: ${usos.join(", ")}.` : err.message;
      sim.disabled = digitado.value !== p.slug;
    }
  });
  sim.disabled = true;
  digitado.addEventListener("input", () => (sim.disabled = digitado.value !== p.slug));
  const caixa = el("div", null, "gestao");
  caixa.append(aviso, digitado, botao("Cancelar", "secundario pequeno", voltar), sim);
  g.replaceWith(caixa);
  digitado.focus();
}

async function alternarDocumentos(p, abre, detalhe) {
  const abrindo = abre.getAttribute("aria-expanded") !== "true";
  abre.setAttribute("aria-expanded", String(abrindo));
  detalhe.hidden = !abrindo;
  if (!abrindo || detalhe.dataset.carregado) return;
  const caixa = el("div", null, "docs");
  caixa.append(el("p", "Carregando documentos…", "apoio"));
  detalhe.firstChild.replaceChildren(caixa, gestaoDoPacote(p));
  try {
    const docs = await api(`/api/pacotes/${p.slug}/documentos`);
    detalhe.dataset.carregado = "1";
    if (!docs.length) return caixa.replaceChildren(el("p", "Este pacote ainda não tem documentos.", "apoio"));
    const t = el("table");
    t.innerHTML = '<thead><tr><th>Documento</th><th class="esconde-estreito">Versão</th><th>Situação</th></tr></thead>';
    const corpo = el("tbody");
    for (const d of docs) {
      const tr = el("tr");
      const ok = d.status === "ok";
      const situacao = el("span", ok ? "Pronto" : d.status === "erro" ? "Falhou" : "Processando", `badge ${ok ? "ok" : d.status === "erro" ? "bad" : ""}`);
      const s = [situacao];
      if (d.erro) s.push(el("span", d.erro, "sub"));
      const titulo = [el("span", d.titulo, "nome")];
      if (d.tipo || d.vigencia) titulo.push(el("span", [d.tipo, d.vigencia && `vigência ${d.vigencia}`].filter(Boolean).join(", "), "sub"));
      tr.append(celula(titulo), celula(d.versao || "—", "esconde-estreito"), celula(s));
      corpo.append(tr);
    }
    t.append(corpo);
    caixa.replaceChildren(t);
  } catch (err) {
    caixa.replaceChildren(el("p", err instanceof SemAcesso ? "Sua sessão expirou." : err.message, "erro"));
    if (err instanceof SemAcesso) falhou(err);
  }
}

/* ---------- Chaves ---------- */
let chaves = [];
async function carregarChaves() {
  chaves = await api("/api/chaves");
  desenharChaves();
}
function desenharChaves() {
  const ativas = chaves.filter((c) => c.ativo);
  const revogadas = chaves.length - ativas.length;
  $("#n-chaves").textContent = ativas.length || "";
  const ver = $("#ver-revogadas");
  ver.hidden = !revogadas;
  ver.textContent = verRevogadas ? "Esconder revogadas" : `Mostrar ${plural(revogadas, "revogada", "revogadas")}`;
  const base = verRevogadas ? chaves : ativas;
  const slug = montarFiltro(base);
  const { lista: visiveis, oauth } = chavesComPacote(base, slug);
  const info = $("#filtro-info");
  info.replaceChildren();
  if (slug) {
    info.append(`${plural(visiveis.length, "chave", "chaves")} com este pacote.`);
    if (oauth) info.append(` ${plural(oauth, "chave OAuth fica", "chaves OAuth ficam")} de fora: ${oauth === 1 ? "vale" : "valem"} pelas liberações da aba `, botao("Acesso dos colaboradores", "texto", () => abrir("acesso", true)), ".");
  }
  $("#lista-chaves").replaceChildren(
    ...(visiveis.length
      ? visiveis.flatMap(linhaChave)
      : [slug ? vazio(3, "Nenhuma chave com este pacote", "Troque o filtro ou gere uma chave marcando este pacote.") : vazio(3, "Nenhuma chave ativa", "Gere a primeira ao lado para conectar um agente.")]),
  );
}
/** Mostra o filtro quando há mais de um pacote e alguma chave; devolve o pacote escolhido ("" = todos). */
function montarFiltro(base) {
  const sel = $("#filtro-pacote");
  const atual = sel.value;
  const quer = pacotes.length > 1 && base.some((c) => c.origem !== "oauth");
  $("#filtro-chaves").hidden = !quer;
  if (!quer) return "";
  sel.replaceChildren(new Option("Todos os pacotes", ""), ...pacotes.map((p) => new Option(p.nome, p.slug)));
  sel.value = pacotes.some((p) => p.slug === atual) ? atual : "";
  return sel.value;
}
$("#filtro-pacote").addEventListener("change", () => desenharChaves());
const chavesAbertas = new Set();
const linhaDetalhe = (rotulo, valor) => {
  const d = el("div", null, "kv");
  d.append(el("span", rotulo, "sub"), valor instanceof Node ? valor : el("span", valor));
  return d;
};
/** Linha fechada: quem é, o resumo do que recebeu e o último uso. Aberta: o que está destinado, quem criou e a revogação. */
function linhaChave(c) {
  const tr = el("tr");
  if (!c.ativo) tr.className = "inativa";
  const detalhe = el("tr", null, "detalhe");
  detalhe.id = `detalhe-chave-${c.id}`;
  const aberta = chavesAbertas.has(c.id);
  detalhe.hidden = !aberta;

  const abre = botao(null, "abre");
  abre.setAttribute("aria-expanded", String(aberta));
  abre.setAttribute("aria-controls", detalhe.id);
  abre.innerHTML = '<svg class="i" aria-hidden="true"><use href="#i-seta"/></svg>';
  abre.append(c.nome);
  abre.addEventListener("click", () => {
    const abrir = detalhe.hidden;
    detalhe.hidden = !abrir;
    abre.setAttribute("aria-expanded", String(abrir));
    chavesAbertas[abrir ? "add" : "delete"](c.id);
  });

  const exp = c.ativo ? dataDe(c.expira_em) : null;
  const dias = exp ? Math.ceil((exp - Date.now()) / 86_400_000) : null;
  const nome = [abre];
  if (!c.ativo) nome.push(el("span", "Revogada", "sub"));
  else if (dias != null && dias <= 14) nome.push(el("span", dias <= 0 ? `Vencida em ${fmtData.format(exp)}` : `Vence em ${plural(dias, "dia", "dias")}`, "sub vencendo"));

  const restricoes = lerObjeto(c.documentos);
  const oauth = c.origem === "oauth";
  const slugs = oauth ? [] : lerLista(c.pacotes);
  const restritos = slugs.filter((x) => restricoes[x]).length;
  const resumo = oauth ? "Pelas liberações de Acesso dos colaboradores" : `${plural(slugs.length, "pacote", "pacotes")}${restritos ? ` · ${restritos} com normas escolhidas` : ""}`;

  const uso = c.usado_em ? el("span", quando(c.usado_em)) : el("span", "nunca", "apoio");
  if (c.usado_em) uso.title = fmtHora.format(dataDe(c.usado_em));
  tr.append(celula(nome), celula(resumo), celula(uso, "esconde-estreito"));

  const escopo = oauth
    ? el("span", `Vale pelas liberações de Acesso dos colaboradores${c.pessoa ? ` (${c.pessoa})` : ""}.`)
    : el("div");
  for (const x of slugs) {
    const d = el("div", null, "escopo");
    d.append(el("span", nomes[x] ?? x));
    const total = pacotes.find((p) => p.slug === x)?.titulos.length;
    const so = restricoes[x];
    d.append(el("span", so ? `${so.length}${total ? ` de ${total}` : ""} normas: ${so.join(", ")}` : "pacote inteiro", "sub"));
    escopo.append(d);
  }
  const criada = dataDe(c.criado_em);
  const corpo = el("div", null, "detalhe-chave");
  corpo.append(linhaDetalhe("Destinada a", escopo), linhaDetalhe("Criada", `${criada ? fmtData.format(criada) : "—"}${c.criado_por ? ` por ${c.criado_por}` : ""}`));
  corpo.append(linhaDetalhe(c.ativo ? "Validade" : "Situação", !c.ativo ? "Revogada: não acessa mais nada." : exp ? `${dias <= 0 ? "Venceu" : "Vence"} em ${fmtData.format(exp)}` : "Sem validade"));
  corpo.append(linhaDetalhe("Último uso", c.usado_em ? fmtHora.format(dataDe(c.usado_em)) : "nunca"), linhaDetalhe("Chamadas", `${plural(c.chamadas_30d ?? 0, "chamada", "chamadas")} em 30 dias`));
  if (c.ativo) {
    const acao = el("div", null, "acao-chave");
    if (!oauth) acao.append(botao("Editar pacotes", "secundario pequeno", (e) => editarPacotes(c, e.currentTarget.parentElement, slugs, restricoes)));
    acao.append(botao("Revogar chave", "secundario pequeno", (e) => confirmarRevogacao(c, e.currentTarget.parentElement)));
    corpo.append(acao);
  }
  const td = el("td");
  td.colSpan = 3;
  td.append(corpo);
  detalhe.append(td);
  return [tr, detalhe];
}
$("#ver-revogadas").addEventListener("click", () => ((verRevogadas = !verRevogadas), desenharChaves()));

// Troca os pacotes de uma chave de agente sem emitir outra; o token continua o mesmo. Normas escolhidas de um pacote que fica são mantidas.
function editarPacotes(c, td, atuais, restricoes) {
  const caixa = el("div", null, "confirma");
  const marcas = pacotes.map((p) => {
    const rotulo = el("label", null, "escopo");
    const i = el("input");
    i.type = "checkbox";
    i.checked = atuais.includes(p.slug);
    i.dataset.slug = p.slug;
    rotulo.append(i, el("span", ` ${p.nome}`));
    return rotulo;
  });
  const voltar = () => desenharChaves();
  const salvar = botao("Salvar", "pequeno", async () => {
    const escolhidos = marcas.map((m) => m.firstChild).filter((i) => i.checked).map((i) => i.dataset.slug);
    if (!escolhidos.length) return falhou(new Error("Escolha ao menos um pacote."));
    const documentos = Object.fromEntries(Object.entries(restricoes).filter(([s]) => escolhidos.includes(s)));
    salvar.disabled = true;
    salvar.textContent = "Salvando…";
    try {
      await api(`/api/chaves/${c.id}`, { method: "PATCH", body: JSON.stringify({ pacotes: escolhidos, documentos }) });
      await carregarChaves();
    } catch (err) {
      falhou(err);
      voltar();
    }
  });
  caixa.append(...marcas, botao("Cancelar", "secundario pequeno", voltar), salvar);
  td.replaceChildren(caixa);
  caixa.addEventListener("keydown", (e) => e.key === "Escape" && voltar());
}

function confirmarRevogacao(c, td) {
  const caixa = el("span", null, "confirma");
  const voltar = () => desenharChaves();
  const sim = botao("Confirmar", "perigo pequeno", async () => {
    sim.disabled = true;
    sim.textContent = "Revogando…";
    try {
      await api(`/api/chaves/${c.id}`, { method: "DELETE" });
      await carregarChaves();
    } catch (err) {
      falhou(err);
      voltar();
    }
  });
  sim.title = "O agente perde o acesso na hora.";
  caixa.append(botao("Cancelar", "secundario pequeno", voltar), sim);
  td.replaceChildren(caixa);
  caixa.addEventListener("keydown", (e) => e.key === "Escape" && voltar());
  sim.focus();
}

/* ---------- Nova chave ---------- */
const lerLista = (x) => {
  try {
    const v = typeof x === "string" ? JSON.parse(x) : x;
    return Array.isArray(v) ? v.filter((t) => typeof t === "string") : [];
  } catch {
    return [];
  }
};
const lerObjeto = (x) => {
  try {
    const v = JSON.parse(x || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
};

/** Um pacote no formulário: caixa do pacote inteiro e, aberta, a lista das normas para escolher uma a uma. */
function blocoPacote(p) {
  const bloco = el("div", null, "pac");
  bloco.dataset.slug = p.slug;
  const topo = el("div", null, "pac-topo");
  const l = el("label");
  const c = el("input");
  Object.assign(c, { type: "checkbox", checked: false, className: "p" }); // nasce sem nada marcado: o padrão não é o privilégio máximo
  const t = el("span", p.nome);
  const resumo = el("small");
  t.append(resumo);
  l.append(c, t);
  const ver = botao(`Normas (${p.titulos.length})`, "texto");
  ver.setAttribute("aria-expanded", "false");
  const normas = el("div", null, "normas");
  normas.hidden = true;
  normas.id = `normas-${p.slug}`;
  ver.setAttribute("aria-controls", normas.id);
  if (!p.titulos.length) ver.hidden = true;
  ver.addEventListener("click", () => {
    normas.hidden = !normas.hidden;
    ver.setAttribute("aria-expanded", String(!normas.hidden));
  });
  for (const titulo of p.titulos) {
    const ln = el("label");
    const cn = el("input");
    Object.assign(cn, { type: "checkbox", checked: false, value: titulo, className: "n" });
    ln.append(cn, el("span", titulo));
    normas.append(ln);
  }
  c.addEventListener("change", () => normas.querySelectorAll("input").forEach((x) => (x.checked = c.checked)));
  topo.append(l, ver);
  bloco.append(topo, normas);
  return bloco;
}

/** Lê o formulário: pacotes com ao menos uma norma marcada e, para os parciais, os títulos escolhidos. */
function escolha() {
  const pacotesEscolhidos = [];
  const documentos = {};
  for (const b of document.querySelectorAll("#escolha .pac")) {
    const todas = [...b.querySelectorAll("input.n")];
    const sim = todas.filter((x) => x.checked).map((x) => x.value);
    const inteiro = todas.length ? sim.length === todas.length : b.querySelector("input.p").checked;
    if (!inteiro && !sim.length) continue;
    pacotesEscolhidos.push(b.dataset.slug);
    if (!inteiro) documentos[b.dataset.slug] = sim;
  }
  return { pacotes: pacotesEscolhidos, documentos };
}

function atualizarFormulario() {
  const blocos = [...document.querySelectorAll("#escolha .pac")];
  for (const b of blocos) {
    const todas = [...b.querySelectorAll("input.n")];
    const n = todas.filter((x) => x.checked).length;
    const p = b.querySelector("input.p");
    if (todas.length) {
      p.checked = n === todas.length;
      p.indeterminate = n > 0 && n < todas.length;
    }
    b.querySelector("small").textContent = !todas.length
      ? "sem normas carregadas"
      : p.checked
        ? "pacote inteiro, inclusive normas futuras"
        : n
          ? `${n} de ${todas.length} normas`
          : "fora desta chave";
  }
  const { pacotes: escolhidos } = escolha();
  const tudo = blocos.every((b) => b.querySelector("input.p").checked);
  $("#todos").hidden = !blocos.length;
  $("#todos").textContent = tudo ? "Desmarcar todos" : "Marcar todos";
  $("#gerar").disabled = !$("#nome").value.trim() || !escolhidos.length;
}
$("#nome").addEventListener("input", atualizarFormulario);
$("#escolha").addEventListener("change", atualizarFormulario);
$("#todos").addEventListener("click", () => {
  const marcar = !document.querySelectorAll("#escolha .pac").length || ![...document.querySelectorAll("#escolha input.p")].every((x) => x.checked);
  document.querySelectorAll("#escolha input").forEach((c) => {
    c.checked = marcar;
    c.indeterminate = false;
  });
  atualizarFormulario();
});

$("#nova").addEventListener("submit", async (e) => {
  e.preventDefault();
  const erro = $("#nova-erro");
  erro.hidden = true;
  const nome = $("#nome").value.trim();
  const { pacotes: pacotesEscolhidos, documentos } = escolha();
  if (!nome || !pacotesEscolhidos.length) return;
  const b = $("#gerar");
  b.disabled = true;
  b.textContent = "Gerando…";
  try {
    const dias = Number($("#validade").value);
    const r = await api("/api/chaves", { method: "POST", body: JSON.stringify({ nome, pacotes: pacotesEscolhidos, documentos, ...(dias ? { dias } : {}) }) });
    // Nomes dos pacotes na mensagem pronta; pacote restrito a algumas normas leva o aviso.
    chaveAtual = { nome, token: r.token, pacotes: pacotesEscolhidos.map((s) => (nomes[s] ?? s) + (documentos[s] ? " (normas escolhidas)" : "")) };
    mostrarReceita();
    const caixa = el("div", null, "callout");
    caixa.append(el("strong", `Chave de ${nome} criada. Copie agora: ela não aparece de novo.`), codigo("token-novo", r.token), botao("Ver como conectar com esta chave", "texto", () => abrir("conectar", true)));
    $("#nova-saida").replaceChildren(caixa);
    segredoPendente = true;
    $("#nova-status").textContent = `Chave de ${nome} criada. O token está no topo da página e não aparece de novo.`; // o token em si fica fora da região "live"
    $("#nome").value = "";
    await carregarChaves();
    caixa.scrollIntoView({ block: "center", behavior: "smooth" });
    caixa.querySelector(".copiar")?.focus();
  } catch (err) {
    falhou(err, erro);
  } finally {
    b.textContent = "Gerar chave";
    atualizarFormulario();
  }
});

/* ---------- Teste de busca ---------- */
const ORIGEM = { textual: "por palavras", semantica: "por significado", hibrida: "combinada" };
$("#teste").addEventListener("submit", async (e) => {
  e.preventDefault();
  const consulta = $("#consulta").value.trim();
  if (!consulta) return $("#consulta").focus();
  const out = $("#resultado");
  const b = $("#buscar");
  b.disabled = true;
  b.textContent = "Buscando…";
  out.replaceChildren(el("p", "Procurando nos pacotes…", "resumo"));
  const inicio = performance.now();
  try {
    const r = await api("/api/busca", { method: "POST", body: JSON.stringify({ consulta, limite: 8, modo: $("#modo").value, pacotes: [...filtro] }) });
    const ms = Math.round(performance.now() - inicio);
    const onde = filtro.size ? [...filtro].map((s) => nomes[s] ?? s).join(", ") : "todos os pacotes";
    const resumo = el("div", null, "resumo");
    resumo.append(el("span", `${plural(r.length, "trecho", "trechos")} em ${onde}`), el("span", `${ms} ms`));
    if (!r.length) {
      const v = el("div", null, "vazio");
      v.append(el("strong", "Nenhum trecho encontrado"), "Tente outras palavras, o código da cláusula (ex.: A.5.24) ou a busca por significado.");
      return out.replaceChildren(resumo, v);
    }
    out.replaceChildren(
      resumo,
      ...r.map((t, i) => {
        const d = el("article", null, "trecho");
        const corpo = el("div");
        const meta = el("div", null, "info");
        if (t.versao) meta.append(el("span", `versão ${t.versao}`));
        meta.append(el("span", `encontrado ${ORIGEM[t.origem] ?? t.origem}`));
        corpo.append(el("h3", t.secao ? `${t.titulo}, ${t.secao}` : t.titulo), meta, el("p", t.trecho));
        d.append(el("span", String(i + 1), "pos"), corpo);
        return d;
      }),
    );
  } catch (err) {
    if (err instanceof SemAcesso) return falhou(err);
    out.replaceChildren(el("p", err.message, "erro resumo"));
  } finally {
    b.disabled = false;
    b.textContent = "Buscar";
  }
});

/* ---------- Acesso dos colaboradores (chaves OAuth: liberado para todos e liberação extra por pessoa) ---------- */
function caixasDePacotes(destino, marcados = []) {
  destino.replaceChildren(
    ...pacotes.map((p) => {
      const l = el("label");
      const i = el("input");
      i.type = "checkbox";
      i.value = p.slug;
      i.checked = marcados.includes(p.slug);
      l.append(i, el("span", p.nome));
      return l;
    }),
  );
  if (!pacotes.length) destino.append(el("p", "Carregue um pacote antes.", "apoio vazio"));
}
const marcados = (destino) => [...destino.querySelectorAll("input:checked")].map((i) => i.value);
let regras = { padrao: { pacotes: [] }, pessoas: [] };
async function carregarAcesso() {
  regras = await api("/api/acesso");
  caixasDePacotes($("#escolha-padrao"), regras.padrao.pacotes);
  caixasDePacotes($("#escolha-pessoa"));
  if (typeof atualizarPadrao === "function") atualizarPadrao();
  $("#lista-pessoas").replaceChildren(
    ...(regras.pessoas.length
      ? regras.pessoas.map((r) => {
          const tr = el("tr");
          const so = Object.keys(r.documentos || {});
          const acao = celula(botao("Remover", "secundario pequeno", async (e) => {
            e.currentTarget.disabled = true;
            try {
              await api(`/api/acesso/pessoa/${encodeURIComponent(r.email)}`, { method: "DELETE" });
              await carregarAcesso();
            } catch (err) {
              falhou(err);
              e.currentTarget.disabled = false;
            }
          }), "acao");
          tr.append(celula([el("span", r.email, "nome"), el("span", `Definida por ${r.criado_por ?? "—"}`, "sub")]), celula(r.pacotes.length ? r.pacotes.map((s) => nomes[s] ?? s).join(", ") + (so.length ? ` (${so.length} com normas escolhidas)` : "") : el("span", "só o padrão", "apoio")), acao);
          return tr;
        })
      : [vazio(3, "Nenhuma liberação extra", "Todos veem só o que está liberado para todos.")]),
  );
}
async function salvarRegra(form, caminho, corpo, erroEl) {
  const b = form.querySelector("button[type=submit]");
  b.disabled = true;
  erroEl.hidden = true;
  try {
    await api(caminho, { method: "PUT", body: JSON.stringify(corpo) });
    await carregarAcesso();
  } catch (err) {
    falhou(err, erroEl);
  } finally {
    b.disabled = false;
  }
}
/** Liberado para todos: só salva com mudança, mostra a diferença, pede confirmação e informa quando salvou. */
let confirmandoPadrao = false;
let salvoEm = "";
const nomePacote = (s) => nomes[s] ?? s;
function atualizarPadrao() {
  const r = resumoDoPadrao(regras.padrao.pacotes, marcados($("#escolha-padrao")), nomePacote, salvoEm);
  const mudou = r.mudou;
  const prev = $("#prev-padrao");
  prev.classList.toggle("alerta-prev", r.mudou && r.vazio);
  prev.classList.toggle("mudanca", r.mudou && !r.vazio);
  prev.textContent = r.texto;
  $("#salvar-padrao").disabled = !mudou;
  if (!mudou) confirmandoPadrao = false;
  $("#salvar-padrao").textContent = confirmandoPadrao ? "Confirmar para todos" : "Salvar para todos";
  $("#cancelar-padrao").hidden = !confirmandoPadrao;
}
$("#escolha-padrao").addEventListener("change", () => ((confirmandoPadrao = false), (salvoEm = ""), atualizarPadrao()));
$("#cancelar-padrao").addEventListener("click", () => {
  confirmandoPadrao = false;
  caixasDePacotes($("#escolha-padrao"), regras.padrao.pacotes);
  atualizarPadrao();
  $("#salvar-padrao").focus();
});
$("#form-padrao").addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!confirmandoPadrao) {
    confirmandoPadrao = true;
    atualizarPadrao();
    return $("#salvar-padrao").focus();
  }
  confirmandoPadrao = false;
  await salvarRegra(e.currentTarget, "/api/acesso/padrao", { pacotes: marcados($("#escolha-padrao")) }, $("#erro-padrao"));
  salvoEm = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date());
  atualizarPadrao();
});
$("#form-pessoa").addEventListener("submit", (e) => {
  e.preventDefault();
  const email = $("#email-pessoa").value.trim();
  if (!email) return falhou(new Error("Informe o e-mail."), $("#erro-pessoa"));
  salvarRegra(e.currentTarget, `/api/acesso/pessoa/${encodeURIComponent(email)}`, { pacotes: marcados($("#escolha-pessoa")) }, $("#erro-pessoa"));
});

/* ---------- Chaves de envio (a empresa sobe o próprio conteúdo) ---------- */
let chavesEnvio = [];
/** Só pacote com cota entra: quem sobe o próprio conteúdo precisa de limite. */
function opcoesEnvio() {
  const sel = $("#envio-pacote");
  const antes = sel.value;
  sel.replaceChildren(
    ...pacotes.map((p) => {
      const o = el("option", p.cota_documentos ? p.nome : `${p.nome} (defina a cota na aba Pacotes)`);
      o.value = p.slug;
      o.disabled = !p.cota_documentos;
      return o;
    }),
  );
  const livre = pacotes.find((p) => p.cota_documentos);
  sel.value = pacotes.some((p) => p.slug === antes && p.cota_documentos) ? antes : (livre?.slug ?? "");
  atualizarEnvio();
}
function atualizarEnvio() {
  $("#gerar-envio").disabled = !$("#envio-nome").value.trim() || !$("#envio-pacote").value;
}
$("#envio-nome").addEventListener("input", atualizarEnvio);
async function carregarEnvio() {
  chavesEnvio = await api("/api/chaves-envio");
  opcoesEnvio();
  desenharEnvio();
}
function desenharEnvio() {
  const ativas = chavesEnvio.filter((c) => c.ativo);
  $("#lista-envio").replaceChildren(
    ...(ativas.length
      ? ativas.map((c) => {
          const tr = el("tr");
          const venc = dataDe(c.expira_em);
          const nome = [el("span", c.nome, "nome"), el("span", `Vence em ${venc ? fmtData.format(venc) : "—"}${c.usado_em ? ` · usada ${quando(c.usado_em)}` : " · nunca usada"}`, "sub")];
          const acao = celula(botao("Revogar", "secundario pequeno", (e) => confirmarRevogacaoEnvio(c, e.currentTarget.parentElement)), "acao");
          tr.append(celula(nome), celula(nomes[c.pacote] ?? c.pacote), acao);
          return tr;
        })
      : [vazio(3, "Nenhuma chave de envio", "Gere a primeira ao lado para a empresa subir o conteúdo dela.")]),
  );
}
function confirmarRevogacaoEnvio(c, td) {
  const voltar = () => desenharEnvio();
  const sim = botao(`Revogar ${c.nome}`, "perigo pequeno", async () => {
    sim.disabled = true;
    try {
      await api(`/api/chaves-envio/${c.id}`, { method: "DELETE" });
      await carregarEnvio();
    } catch (err) {
      falhou(err);
      voltar();
    }
  });
  const caixa = el("span", null, "confirma");
  caixa.append(el("span", "A empresa perde o envio agora.", "apoio"), botao("Cancelar", "secundario pequeno", voltar), sim);
  td.replaceChildren(caixa);
  sim.focus();
  caixa.addEventListener("keydown", (e) => e.key === "Escape" && voltar());
}
$("#form-envio").addEventListener("submit", async (e) => {
  e.preventDefault();
  const erro = $("#envio-erro");
  erro.hidden = true;
  const nome = $("#envio-nome").value.trim();
  const pacote = $("#envio-pacote").value;
  if (!nome || !pacote) return;
  const b = $("#gerar-envio");
  b.disabled = true;
  try {
    const r = await api("/api/chaves-envio", { method: "POST", body: JSON.stringify({ nome, pacote }) });
    const caixa = el("div", null, "callout");
    caixa.append(
      el("strong", `Chave de envio de ${nome} criada. Copie agora: ela não aparece de novo.`),
      codigo("token-envio", r.token),
      el("p", "Mensagem pronta para a empresa, com o endereço, o passo a passo e a chave. Envie por um canal seguro.", "apoio"),
      codigo("msg-envio", mensagemEnvio({ empresa: nome, pacote: nomes[pacote] ?? pacote, endereco: `${location.origin}/enviar`, token: r.token, validade: "1 ano" }), true),
    );
    segredoPendente = true;
    $("#envio-saida").replaceChildren(caixa);
    $("#envio-status").textContent = `Chave de envio de ${nome} criada. O token está no topo da página e não aparece de novo.`;
    $("#envio-nome").value = "";
    await carregarEnvio();
    caixa.scrollIntoView({ block: "center", behavior: "smooth" });
    caixa.querySelector("button")?.focus();
  } catch (err) {
    falhou(err, erro);
  } finally {
    atualizarEnvio();
  }
});

/* ---------- Início ---------- */
/** Carrega uma lista; se a API falhar, troca o esqueleto por uma mensagem com "Tentar de novo". */
async function comRetentativa(carregar, tbody, colunas, titulo) {
  try {
    await carregar();
  } catch (err) {
    if (err instanceof SemAcesso) return falhou(err);
    const tr = el("tr");
    const td = el("td", null, "vazio");
    td.colSpan = colunas;
    td.append(el("strong", titulo), `${err.message} `, ...(err.codigo ? [el("code", `código ${err.codigo}`, "sub"), " "] : []), botao("Tentar de novo", "secundario pequeno", () => comRetentativa(carregar, tbody, colunas, titulo)));
    tr.append(td);
    tbody.replaceChildren(tr);
    if (tbody.id === "lista-pacotes") $("#escolha").replaceChildren(el("p", "Os pacotes não carregaram; a chave só pode ser gerada depois de carregá-los.", "apoio vazio"));
    atualizarFormulario();
  }
}

/* ---------- Consultar fontes ---------- */
let ferramentasFonte = [];
const ROTULOS_CAMPO = { k_numero: "Número K", codigo_produto: "Código do produto", numero: "Número", consulta: "Consulta", termo: "Termo", texto: "Texto", desde: "A partir de (AAAA-MM-DD)", limite: "Quantos resultados", provedor: "Provedor", fornecedor: "Fornecedor", produto: "Produto", fabricante: "Fabricante", pagina: "Página", ransomware: "Ransomware" };
const rotuloCampo = (c) => `${ROTULOS_CAMPO[c.nome] ?? c.nome.replaceAll("_", " ").replace(/^./, (x) => x.toUpperCase())}${c.obrigatorio ? " *" : ""}`;
function desenharCamposFonte() {
  const f = ferramentasFonte.find((x) => x.nome === $("#fonte-ferramenta").value);
  $("#fonte-desc").textContent = f ? f.descricao : "";
  $("#fonte-consultar").disabled = !f;
  $("#fonte-resultado").hidden = true;
  $("#fonte-campos").replaceChildren(
    ...(f?.campos ?? []).map((c, i) => {
      const d = el("div", null, c.tipo === "boolean" ? "campo caixa" : "campo");
      const id = `fonte-campo-${i}`;
      const entrada = el("input");
      Object.assign(entrada, { id, name: c.nome, type: c.tipo === "integer" ? "number" : c.tipo === "boolean" ? "checkbox" : "text", required: c.obrigatorio, autocomplete: "off" });
      if (c.tipo === "integer") entrada.step = "1";
      if (c.tipo === "boolean") {
        const r = el("label", null);
        r.append(entrada, c.descricao || rotuloCampo(c));
        d.append(r);
      } else {
        const r = el("label", rotuloCampo(c));
        r.htmlFor = id;
        d.append(r, entrada);
        if (c.descricao) d.append(el("p", c.descricao, "apoio"));
      }
      return d;
    }),
  );
}
async function carregarConsultaFontes() {
  ferramentasFonte = await api("/api/fontes/ferramentas");
  $("#fonte-ferramenta").replaceChildren(...ferramentasFonte.map((f) => new Option(f.rotulo, f.nome)));
  desenharCamposFonte();
}
$("#fonte-ferramenta").addEventListener("change", desenharCamposFonte);
$("#fonte-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = ferramentasFonte.find((x) => x.nome === $("#fonte-ferramenta").value);
  if (!f) return;
  const args = {};
  for (const c of f.campos) {
    const entrada = $("#fonte-campos").querySelector(`[name="${c.nome}"]`);
    if (c.tipo === "boolean") args[c.nome] = entrada.checked;
    else if (entrada.value.trim()) args[c.nome] = c.tipo === "integer" ? Number(entrada.value) : entrada.value.trim();
  }
  const b = $("#fonte-consultar");
  b.disabled = true;
  b.textContent = "Consultando…";
  const saida = $("#fonte-resultado");
  try {
    const j = await api("/api/fontes/consultar", { method: "POST", body: JSON.stringify({ ferramenta: f.nome, args }) });
    const { fontes, nota, aviso, consultado_em, ...corpo } = j;
    const partes = [];
    for (const s of fontes ?? []) partes.push(el("p", s.citar, "apoio"));
    if (aviso) partes.push(el("p", aviso, "sub vencendo"));
    partes.push(codigo("fonte-saida", JSON.stringify(corpo, null, 2), true));
    if (nota) partes.push(el("p", nota, "apoio"));
    saida.replaceChildren(...partes);
    saida.hidden = false;
    saida.scrollIntoView({ block: "nearest", behavior: "smooth" });
  } catch (err) {
    saida.hidden = true;
    falhou(err);
  } finally {
    b.textContent = "Consultar";
    b.disabled = false;
  }
});

(async () => {
  $("#lista-chaves").replaceChildren(...esqueleto(3));
  try {
    $("#eu").textContent = (await api("/api/eu")).email;
  } catch (err) {
    if (err instanceof SemAcesso) return falhou(err);
  }
  await comRetentativa(carregarPacotes, $("#lista-pacotes"), 4, "Não foi possível carregar os pacotes. ");
  await comRetentativa(carregarFontes, $("#lista-fontes"), 5, "Não foi possível carregar as fontes. ");
  await comRetentativa(carregarChaves, $("#lista-chaves"), 3, "Não foi possível carregar as chaves. ");
  await comRetentativa(carregarAcesso, $("#lista-pessoas"), 3, "Não foi possível carregar as liberações de acesso. ");
  await comRetentativa(carregarEnvio, $("#lista-envio"), 3, "Não foi possível carregar as chaves de envio. ");
  try {
    await carregarConsultaFontes();
  } catch (err) {
    if (err instanceof SemAcesso) return falhou(err);
    $("#fonte-desc").textContent = `Não foi possível carregar as fontes: ${err.message}`;
  }
})();
