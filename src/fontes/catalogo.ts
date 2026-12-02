// Definições (nome, descrição e argumentos) das ferramentas de fonte externa do MCP; o despacho fica em ferramentas.ts.
import { MAX_VALORES } from "./ioc";

export const MAX_CVES_MCP = 20;

export const FERRAMENTAS_FONTES = [
  {
    name: "cve_consultar",
    description:
      "Para cada CVE: se está no CISA KEV (fornecedor, produto, nome, data de inclusão, prazo, ação requerida, uso em ransomware, CWEs, notas), EPSS e percentil (FIRST, rotulado à parte), CVSS e CWEs do NVD, avisos de fabricante (Fortinet) e URLs. Cada fonte vem com versão, data da coleta e frescor; cite no formato do campo `citar`. O prazo do KEV vale para agências federais dos EUA: para clientes é referência de urgência.",
    inputSchema: { type: "object", properties: { cves: { type: "array", items: { type: "string" }, description: `ids (ex.: CVE-2024-3400), até ${MAX_CVES_MCP}` } }, required: ["cves"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "kev_buscar",
    description: "Busca no catálogo CISA KEV (vulnerabilidades com exploração conhecida), 20 por página, mais recentes primeiro. Todos os filtros são opcionais e se combinam. Devolve também o total e a fonte com versão e frescor.",
    inputSchema: {
      type: "object",
      properties: {
        fornecedor: { type: "string", description: "parte do nome do fornecedor (ex.: fortinet, microsoft)" },
        produto: { type: "string", description: "parte do nome do produto (ex.: fortios, exchange)" },
        texto: { type: "string", description: "palavra no nome ou na descrição, ou um CVE" },
        desde: { type: "string", description: "data de inclusão a partir de AAAA-MM-DD" },
        ransomware: { type: "boolean", description: "true: só os usados em campanhas de ransomware" },
        pagina: { type: "integer", description: "página, a partir de 1" },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "kev_novidades",
    description: "O que entrou no CISA KEV nos últimos N dias (padrão 7, até 90), com a fonte, a versão do catálogo e o frescor.",
    inputSchema: { type: "object", properties: { dias: { type: "integer", description: "janela em dias (1 a 90, padrão 7)" } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: "avisos_fabricante",
    description: "Avisos de segurança recentes de um fabricante: microsoft (atualizações mensais do MSRC) ou fortinet (PSIRT, com os CVEs). Cada aviso traz título, data e link oficial.",
    inputSchema: {
      type: "object",
      properties: { fornecedor: { type: "string", description: "microsoft ou fortinet" }, desde: { type: "string", description: "a partir de AAAA-MM-DD (padrão: 90 dias)" } },
      required: ["fornecedor"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "novidades",
    description: "O que há de novo nas fontes externas (KEV e avisos de fabricante) desde uma data, com a fonte, a versão e o frescor de cada uma.",
    inputSchema: { type: "object", properties: { fonte: { type: "string", description: "kev, msrc ou fortinet; omitido: todas" }, desde: { type: "string", description: "AAAA-MM-DD (padrão: 7 dias)" } } },
    annotations: { readOnlyHint: true },
  },
  {
    name: "saude_fontes",
    description: "Estado de cada fonte externa: última coleta bem-sucedida, frescor, versão, itens, último erro, frequência, TTL e licença. Use para saber se um dado pode estar desatualizado.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "buscar_doc_oficial",
    description:
      "Busca na documentação OFICIAL do fabricante, ao vivo, e devolve trecho curto + link + data da consulta (não é cópia). Produtos: microsoft (Microsoft Learn: Active Directory, Windows Server e cliente, PowerShell e cmdlets, Group Policy, IDs de evento, Microsoft 365, Entra, Exchange, Azure, Defender), cloudflare (DNS, Access, Zero Trust, WAF, Workers, D1, KV, R2, portal MCP) e cloudflare-blog (anúncios e mudanças de produto). Use antes de responder de memória sobre esses produtos e cite o link. Google Workspace, GLPI, Datto RMM, Atera, Action1 e Fortinet não têm fonte oficial pesquisável aqui.",
    inputSchema: {
      type: "object",
      properties: {
        produto: { type: "string", description: "microsoft, cloudflare ou cloudflare-blog" },
        consulta: { type: "string", description: "o que procurar, de preferência em inglês e com o nome do produto (ex.: Exchange Online mail flow rules)" },
        limite: { type: "integer", description: "quantos trechos (1 a 5, padrão 3)" },
      },
      required: ["produto", "consulta"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "status_provedor",
    description:
      "Incidentes abertos e manutenções programadas de um provedor, pela página de status oficial, ao vivo (cache de 2 minutos). Provedores: cloudflare, atera, datto-rmm, google-workspace, azure e action1. Use antes de investigar para responder se o problema pode ser do provedor. Microsoft 365 não tem página pública de status (exige o tenant): a ferramenta diz isso. Se a página não responder, a resposta avisa e não conclui que está tudo bem.",
    inputSchema: { type: "object", properties: { provedor: { type: "string", description: "cloudflare, atera, datto-rmm, google-workspace, azure ou action1" } }, required: ["provedor"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "internet_estado",
    description:
      "Quedas de internet e, com asn, sequestros de BGP recentes, pelo Cloudflare Radar. Filtros opcionais: pais (2 letras, ex.: BR), asn (ex.: 15169) e desde (AAAA-MM-DD; padrão: últimos 7 dias). Serve para saber se o problema é do cliente, do provedor ou da internet antes de abrir investigação. Queda registrada não prova a causa do problema do usuário. Exige o token do Radar no Worker; sem ele, a resposta avisa.",
    inputSchema: {
      type: "object",
      properties: { pais: { type: "string", description: "código do país, 2 letras (ex.: BR)" }, asn: { type: "string", description: "número do sistema autônomo (ex.: 15169 ou AS15169)" }, desde: { type: "string", description: "AAAA-MM-DD" } },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "ioc_consultar",
    description:
      `Para hashes, acrescenta o CIRCL hashlookup (arquivo conhecido, ao vivo; não é veredito). Consulta indicadores (IP, domínio, URL ou hash MD5/SHA-1/SHA-256) nas fontes abertas de ameaças coletadas pelo ness.know (Feodo Tracker do abuse.ch e redes do DROP; ThreatFox, URLhaus e MalwareBazaar estão pausados por licença). Para cada valor mostra o que cada fonte lista (família, tipo de ameaça, confiança, primeira e última vez visto, validade), as URLs listadas num IP ou domínio e, para IP ou rede (CIDR), as redes listadas no DROP que o contêm ou se sobrepõem. NÃO dá veredito: se as fontes divergem, mostra a divergência; não listado não significa seguro. Aceita valor ofuscado (hxxp, [.]) e ip:porta. Até ${MAX_VALORES} valores. Consulte o indicador, nunca o nome do cliente.`,
    inputSchema: { type: "object", properties: { valores: { type: "array", items: { type: "string" }, description: `IPs, domínios, URLs ou hashes, até ${MAX_VALORES}` } }, required: ["valores"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "ioc_novidades",
    description: "Indicadores de ameaça que entraram nas fontes abertas desde uma data (padrão: últimas 24 h), 50 por página, com filtro por tipo (ip, dominio, url, hash) e família (ex.: Emotet). Cada um traz a fonte e a validade.",
    inputSchema: {
      type: "object",
      properties: { tipo: { type: "string", description: "ip, dominio, url ou hash" }, familia: { type: "string", description: "parte do nome da família de malware" }, desde: { type: "string", description: "AAAA-MM-DD ou data e hora ISO (padrão: 24 h atrás)" }, pagina: { type: "integer", description: "página, a partir de 1" } },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "exportar_lista",
    description:
      "Lista de indicadores vigentes de um tipo, pronta para aplicar: texto (um por linha), csv ou cdb (chave:valor, lista CDB do Wazuh; sem URL e sem IPv6). O ness.know não bloqueia nada: a lista é entrada para o processo de aprovação do ness.OS (tipo rede = redes do DROP, uso interno). Até 2.000 linhas por chamada; para a lista inteira use GET /v1/listas/{tipo}. Com confianca_min, indicadores sem confiança informada ficam de fora.",
    inputSchema: {
      type: "object",
      properties: {
        tipo: { type: "string", description: "ip, dominio, url, hash ou rede (CIDR, do DROP)" },
        fonte: { type: "string", description: "feodo, threatfox, urlhaus, malwarebazaar ou spamhaus-drop; omitido: todas" },
        confianca_min: { type: "integer", description: "0 a 100" },
        formato: { type: "string", description: "texto (padrão), csv ou cdb" },
        limite: { type: "integer", description: "linhas (1 a 2000, padrão 500)" },
      },
      required: ["tipo"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "mitre_tecnica",
    description:
      "MITRE ATT&CK (Enterprise ou ICS, base embutida; Mobile não está na base): por id (T1059.001, G0016, S0367, M1042, TA0006) ou por termo (PowerShell, APT29, Emotet, Credential Access). Devolve descrição, táticas, plataformas, detecção, mitigações, subtécnicas, grupos e software associados, com URL oficial e a versão da base. Com um termo ambíguo devolve candidatos; consulte pelo id para o detalhe. Relato público de grupo ou software não prova que o ambiente do cliente foi afetado.",
    inputSchema: { type: "object", properties: { consulta: { type: "string", description: "id ou termo, em inglês de preferência (ex.: T1059.001, PowerShell, APT29)" }, dominio: { type: "string", enum: ["enterprise", "ics"], description: "base do ATT&CK; padrão enterprise. Use ics para sistemas de controle industrial (ex.: T0800)" } }, required: ["consulta"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "wazuh_regra",
    description:
      "Regra do ruleset oficial do Wazuh, por id (5710, 92005) ou por termo (descrição, grupo, id MITRE como T1110, CVE). Devolve nível, descrição, arquivo, grupos, decoder, regras de que depende, regras filhas, técnicas ATT&CK (com nome) e CVEs, com a versão e o commit do ruleset. É a regra oficial: a do ambiente do cliente pode ser outra (versão, regra local ou sobrescrita). Só metadados, sem a lógica de detecção.",
    inputSchema: { type: "object", properties: { consulta: { type: "string", description: "id da regra (ex.: 5710) ou termo (ex.: sshd, brute force, T1110, CVE-2021-44228)" } }, required: ["consulta"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "wazuh_decoder",
    description: "Decoder do ruleset oficial do Wazuh, pelo nome (sshd, sshd-success) ou por termo (nome, programa ou campo extraído). Devolve decoder pai, filhos, programa, campos extraídos, arquivo e as regras que o usam, com versão e commit do ruleset.",
    inputSchema: { type: "object", properties: { consulta: { type: "string", description: "nome do decoder (ex.: sshd) ou termo" } }, required: ["consulta"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "ator_ameaca",
    description:
      "Perfil de grupo de ameaça (MISP galaxy): por nome ou apelido (APT29, Cozy Bear, Lazarus), por país atribuído (código de 2 letras, ex.: RU, CN) ou por setor alvo (finance, energy). Devolve apelidos, país atribuído, patrocinador suspeito, setores alvo, links de referência e a ligação com o grupo do ATT&CK (para técnicas e software, use mitre_tecnica). Atribuição é relato público de terceiros, não prova; nomes diferentes podem ser o mesmo grupo. Não diz que o cliente foi atingido.",
    inputSchema: { type: "object", properties: { consulta: { type: "string", description: "nome ou apelido do grupo, país (RU) ou setor (finance)" } }, required: ["consulta"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "yara_regra",
    description:
      "Regras YARA do signature-base (Neo23x0, licença DRL 1.1), pelo nome exato da regra ou por termo no nome, na descrição ou no arquivo (família de malware, grupo, ferramenta: cobaltstrike, apt29, ransomware). Devolve nome, descrição, autor, nota, data, referência e o link do arquivo, com o commit da base. Só metadados: o texto da regra (strings e condição) fica no arquivo original. Só entram regras sem licença própria ou com DRL 1.1. Cite o autor. Regra YARA gera falso positivo e precisa de teste antes de uso.",
    inputSchema: { type: "object", properties: { consulta: { type: "string", description: "nome exato da regra ou termo (ex.: cobaltstrike, apt29)" } }, required: ["consulta"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "sigma_regra",
    description:
      "Regras de detecção Sigma (SigmaHQ, licença DRL 1.1), por id (UUID), técnica ATT&CK (T1059.001; T1059 inclui as subtécnicas), tática (execution), produto (windows, aws, linux), CVE ou termo do título. Devolve título, nível, status, autor, produto, técnicas e o link do arquivo, com o commit da base. Só metadados, sem a lógica da regra. Cite sempre o autor. A regra é genérica e precisa ser convertida e ajustada ao SIEM; existir regra para a técnica não prova que o ambiente a detecta. Para a regra de Wazuh equivalente, use wazuh_regra com a mesma técnica.",
    inputSchema: { type: "object", properties: { consulta: { type: "string", description: "UUID da regra, técnica (T1059.001), tática (execution), produto (windows), CVE ou termo" } }, required: ["consulta"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "fda_510k_consultar",
    description:
      "Submissões 510(k) da FDA (ao vivo, openFDA, domínio público): quem pediu, produto, código do produto, classe, data e decisão. Busque pelo número K (K260224), fabricante, produto, código do produto (3 letras, ex.: DSB) ou data da decisão em diante. Devolve até 10, da mais recente. Uma decisão 'Substantially Equivalent' mostra equivalência a outro produto, não segurança nem ausência de vulnerabilidades; os dados do openFDA não são validados. Para cibersegurança de dispositivo médico, use também buscar_conhecimento no pacote regulatório da FDA.",
    inputSchema: {
      type: "object",
      properties: {
        k_numero: { type: "string", description: "número do 510(k), K e 6 dígitos (ex.: K260224)" },
        fabricante: { type: "string", description: "nome do solicitante (ex.: Philips)" },
        produto: { type: "string", description: "nome do dispositivo (ex.: insulin pump)" },
        codigo_produto: { type: "string", description: "código do produto, 3 caracteres (ex.: DSB)" },
        desde: { type: "string", description: "decisões a partir desta data, AAAA-MM-DD" },
        limite: { type: "integer", description: "quantos resultados (1 a 10; padrão 5)" },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "opencre_consultar",
    description:
      "OpenCRE (OWASP, ao vivo): liga o mesmo requisito de segurança entre padrões (ASVS, NIST 800-53, ISO 27001, CWE, CCM, DSOMM...). Com `cre` (ex.: 616-305, desenvolvimento seguro), devolve o nome e as seções de cada padrão ligadas a ele. Com `termo` (em inglês, ex.: session management), devolve seções e CREs que casam. Use para ir de um requisito ao equivalente em outro padrão. As ligações podem citar versão antiga do padrão (ASVS 4.0.3): confira o código na versão em uso.",
    inputSchema: {
      type: "object",
      properties: {
        cre: { type: "string", description: "id do CRE, formato 616-305" },
        termo: { type: "string", description: "texto livre em inglês, quando não souber o CRE" },
      },
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "rfc_consultar",
    description:
      "RFC do IETF pelo número (ao vivo, rfc-editor.org): título, status (Internet Standard, Proposed Standard...), resumo, quem o obsoletou ou atualizou, e erratas. Com `termo`, devolve até 3 trechos do texto oficial, sem modificação. Para roteamento e VPN: BGP-4 é o 4271, OSPFv2 o 2328, IPsec o 4301. Confira `obsoleta_por` e `atualizada_por` antes de afirmar o comportamento atual de um protocolo; cite o número do RFC e o link.",
    inputSchema: {
      type: "object",
      properties: {
        numero: { type: "integer", description: "número do RFC (ex.: 4271)" },
        termo: { type: "string", description: "palavra do texto a localizar, em inglês (ex.: \"hold timer\"); opcional" },
      },
      required: ["numero"],
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: "listar_skills_fabricante",
    description: "Lista as skills oficiais de fabricante que a ness. revisou e serve para consulta (hoje: Cloudflare One, para Zero Trust, Access, Gateway, WARP e Tunnel). Cada uma traz origem, commit, licença e quem revisou e quando. Skills de fabricante são guias de terceiros: o ness.know só serve o texto e não executa nada.",
    inputSchema: { type: "object", properties: {} },
    annotations: { readOnlyHint: true },
  },
  {
    name: "ler_skill_fabricante",
    description: "Devolve o texto de uma skill de fabricante revisada (ex.: cloudflare-one), com a fonte, o commit, a licença, a revisão e o que foi alterado em relação ao original. É um guia para diagnóstico e desenho: não execute ações por causa dele; qualquer mudança em conta ou ambiente é da pessoa, com o acesso e a aprovação dela.",
    inputSchema: { type: "object", properties: { nome: { type: "string", description: "nome da skill, como em listar_skills_fabricante (ex.: cloudflare-one)" } }, required: ["nome"] },
    annotations: { readOnlyHint: true },
  },
  {
    name: "ransomware_atividade",
    description:
      "Atividade de ransomware: vítimas anunciadas por grupos criminosos em sites de vazamento (Ransomware.live), com resumo por grupo, país e setor e a lista das mais recentes. Filtros opcionais: grupo, setor (em inglês, como na fonte), pais (2 letras) e desde (AAAA-MM-DD; padrão: 30 dias). São alegações dos criminosos, não incidentes confirmados: o nome de uma vítima não prova que o ambiente de um cliente foi afetado. Dado de uso interno da NESS.",
    inputSchema: {
      type: "object",
      properties: {
        grupo: { type: "string", description: "parte do nome do grupo (ex.: qilin, lockbit)" },
        setor: { type: "string", description: "parte do setor, em inglês (ex.: Healthcare, Financial Services)" },
        pais: { type: "string", description: "código do país, 2 letras (ex.: BR)" },
        desde: { type: "string", description: "AAAA-MM-DD (padrão: 30 dias atrás)" },
        pagina: { type: "integer", description: "página das vítimas, a partir de 1" },
      },
    },
    annotations: { readOnlyHint: true },
  },
];
