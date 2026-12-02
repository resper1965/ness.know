// Peças comuns dos scripts que montam pacotes (pacote-fda.mjs, pacote-desenvolvimento-seguro.mjs).
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** Instruções do pacote: arquivo em scripts/pacotes/<slug>/instrucoes.md (texto puro, sem escape de crases). */
export const instrucoesDe = (slug) => readFileSync(new URL(`../pacotes/${slug}/instrucoes.md`, import.meta.url), "utf8");

/** Acrescenta ao documento o sha256 do arquivo e a data da leitura. */
export const carimbar = (doc, buffer) => ({ ...doc, sha256: createHash("sha256").update(buffer).digest("hex"), lido_em: new Date().toISOString().slice(0, 10) });

/** Grava documentos.json com sha256 e lido_em de cada arquivo já gravado na pasta. */
export async function gravarDocumentos(pasta, documentos) {
  const lista = [];
  for (const d of documentos) lista.push(carimbar(d, await readFile(join(pasta, d.arquivo))));
  await writeFile(join(pasta, "documentos.json"), JSON.stringify(lista, null, 2));
}
