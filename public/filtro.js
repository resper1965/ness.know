// Filtro da lista de chaves por pacote. Função pura, para a tela de Chaves e para os testes.
// Chave OAuth não entra: o que ela enxerga vem das liberações de Acesso dos colaboradores, não de uma lista de pacotes.

const lerPacotes = (x) => {
  try {
    const v = typeof x === "string" ? JSON.parse(x) : x;
    return Array.isArray(v) ? v.filter((t) => typeof t === "string") : [];
  } catch {
    return [];
  }
};

/**
 * @template {{ origem?: string, pacotes?: string | string[] }} T
 * @param {T[]} chaves
 * @param {string} slug pacote escolhido; vazio = sem filtro
 * @returns {{ lista: T[], oauth: number }} as chaves com o pacote e quantas chaves OAuth ficaram de fora
 */
export function chavesComPacote(chaves, slug) {
  if (!slug) return { lista: chaves, oauth: 0 };
  const oauth = chaves.filter((c) => c.origem === "oauth").length;
  return { lista: chaves.filter((c) => c.origem !== "oauth" && lerPacotes(c.pacotes).includes(slug)), oauth };
}
