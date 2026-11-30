import { describe, expect, it } from "vitest";
import { chavesComPacote } from "../public/filtro.js";

const chaves = [
  { nome: "a", origem: "agente", pacotes: '["iso","lgpd"]' },
  { nome: "b", origem: "agente", pacotes: '["lgpd"]' },
  { nome: "c", origem: "agente", pacotes: ["iso"] },
  { nome: "d", origem: "oauth", pacotes: "[]" },
  { nome: "e", origem: "agente", pacotes: "não é json" },
];

describe("chavesComPacote", () => {
  it("sem pacote escolhido devolve tudo", () => {
    expect(chavesComPacote(chaves, "")).toEqual({ lista: chaves, oauth: 0 });
  });
  it("devolve só as chaves que têm o pacote, em lista JSON ou array", () => {
    expect(chavesComPacote(chaves, "iso").lista.map((c) => c.nome)).toEqual(["a", "c"]);
    expect(chavesComPacote(chaves, "lgpd").lista.map((c) => c.nome)).toEqual(["a", "b"]);
  });
  it("conta as chaves OAuth que ficaram de fora e ignora lista inválida", () => {
    const r = chavesComPacote(chaves, "iso");
    expect(r.oauth).toBe(1);
    expect(r.lista.some((c) => c.nome === "e" || c.nome === "d")).toBe(false);
  });
  it("pacote que nenhuma chave tem dá lista vazia", () => {
    expect(chavesComPacote(chaves, "inexistente").lista).toEqual([]);
  });
});
