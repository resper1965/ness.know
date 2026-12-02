import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("gabaritos de busca", () => {
  for (const f of readdirSync("docs/gabaritos").filter((x) => x.endsWith(".json"))) {
    it(`${f}: toda pergunta tem documento e texto esperado`, () => {
      const g = JSON.parse(readFileSync(`docs/gabaritos/${f}`, "utf8")) as { pergunta: string; documento: string; contem?: string[] }[];
      expect(g.length).toBeGreaterThan(0);
      for (const p of g) {
        expect(p.pergunta.length).toBeGreaterThan(10);
        expect(p.documento.length).toBeGreaterThan(2);
        expect(Array.isArray(p.contem) && p.contem.length > 0).toBe(true);
      }
    });
  }
});
