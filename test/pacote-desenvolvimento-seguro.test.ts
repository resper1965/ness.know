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
  it("trata o SSDF 1.2 como rascunho e lista a ISO/IEC 27034 e a IEC 81001-5-1 sem texto", () => {
    expect(t).toContain("rascunho");
    expect(t).toContain("ISO/IEC 27034");
    expect(t).toContain("IEC 81001-5-1");
    expect(t).toContain("Microsoft SDL: Threat Modeling");
  });
  it("o OWASP, que tem texto na base, não aparece como referência sem texto", () => {
    expect(t).not.toContain("OWASP");
  });
});
