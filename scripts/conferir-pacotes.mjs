#!/usr/bin/env node
// Compara dois montados do mesmo pacote (o que está carregado e um novo) e lista o que mudou na origem, sem carregar nada.
// Uso: node scripts/pacote-<nome>.mjs C:\dev\pacotes\novo
//      node scripts/conferir-pacotes.mjs C:\dev\pacotes\atual C:\dev\pacotes\novo
// Sai com código 2 se algo mudou, 0 se tudo igual.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export function diferencas(anterior, atual) {
  const a = new Map(anterior.map((d) => [d.arquivo, d.sha256]));
  const b = new Map(atual.map((d) => [d.arquivo, d.sha256]));
  return {
    novos: [...b.keys()].filter((k) => !a.has(k)),
    removidos: [...a.keys()].filter((k) => !b.has(k)),
    mudaram: [...b.keys()].filter((k) => a.has(k) && a.get(k) !== b.get(k)),
  };
}

if (process.argv[1]?.endsWith("conferir-pacotes.mjs")) {
  const [p1, p2] = process.argv.slice(2);
  if (!p1 || !p2) {
    console.error("uso: node scripts/conferir-pacotes.mjs <pasta-anterior> <pasta-nova>");
    process.exit(1);
  }
  const ler = (p) => JSON.parse(readFileSync(join(p, "documentos.json"), "utf8"));
  const d = diferencas(ler(p1), ler(p2));
  for (const [k, v] of Object.entries(d)) console.log(`${k}: ${v.length ? v.join(", ") : "nenhum"}`);
  process.exit(d.novos.length + d.removidos.length + d.mudaram.length ? 2 : 0);
}
