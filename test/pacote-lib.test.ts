import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { diferencas } from "../scripts/conferir-pacotes.mjs";
import { carimbar, gravarDocumentos, instrucoesDe } from "../scripts/lib/pacote.mjs";

describe("módulo comum dos pacotes", () => {
  it("carimba o documento com sha256 e a data da leitura", () => {
    const d = carimbar({ arquivo: "a.md", titulo: "A" }, Buffer.from("abc"));
    expect(d.sha256).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(d.lido_em).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("as instruções dos dois pacotes ficam em arquivo e não estão vazias", () => {
    expect(instrucoesDe("desenvolvimento-seguro")).toContain("opencre_consultar");
    expect(instrucoesDe("fda-ciberseguranca-dm").length).toBeGreaterThan(200);
  });
  it("grava documentos.json com o hash de cada arquivo", async () => {
    const pasta = mkdtempSync(join(tmpdir(), "pk-"));
    writeFileSync(join(pasta, "a.md"), "abc");
    await gravarDocumentos(pasta, [{ arquivo: "a.md", titulo: "A" }]);
    const j = JSON.parse(readFileSync(join(pasta, "documentos.json"), "utf8"));
    expect(j[0]).toMatchObject({ arquivo: "a.md", titulo: "A", sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" });
  });
});

describe("conferir pacotes", () => {
  it("separa novos, removidos e alterados pelo hash", () => {
    const a = [{ arquivo: "a", sha256: "1" }, { arquivo: "b", sha256: "2" }];
    const b = [{ arquivo: "a", sha256: "9" }, { arquivo: "c", sha256: "3" }];
    expect(diferencas(a, b)).toEqual({ novos: ["c"], removidos: ["b"], mudaram: ["a"] });
  });
});
