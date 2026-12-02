import { describe, expect, it } from "vitest";
import { REFERENCIAS_SEM_TEXTO, verbetes } from "../scripts/pacote-desenvolvimento-seguro.mjs";

describe("pacote de desenvolvimento seguro: referências sem texto", () => {
  const t = verbetes();
  it("cada referência traz o título, o motivo e o aviso de que o texto não está na base", () => {
    for (const r of REFERENCIAS_SEM_TEXTO) {
      expect(t).toContain(r.titulo);
      expect(t).toContain(r.motivo);
    }
    expect(t.match(/não está na base/g)?.length).toBe(REFERENCIAS_SEM_TEXTO.length);
  });
  it("trata o SSDF 1.2 como rascunho e lista o OWASP e a IEC 81001-5-1 sem texto", () => {
    expect(t).toContain("rascunho");
    expect(t).toContain("OWASP SAMM");
    expect(t).toContain("IEC 81001-5-1");
  });
});
