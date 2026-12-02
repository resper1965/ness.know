import { describe, expect, it } from "vitest";
import { ecfrParaTexto } from "../scripts/pacote-fda.mjs";

const XML = `<?xml version="1.0"?><DIV5 N="820" TYPE="PART" hierarchy_metadata="{&amp;quot;path&amp;quot;:&amp;quot;/x&amp;quot;}"><HEAD>PART 820&#x2014;QUALITY MANAGEMENT SYSTEM REGULATION</HEAD>
<AUTH><HED>Authority:</HED><PSPACE>21 U.S.C. 351 &amp; 352.</PSPACE></AUTH>
<DIV6 TYPE="SUBPART"><HEAD>Subpart A&#x2014;General Provisions</HEAD><DIV8 TYPE="SECTION"><HEAD>&#xA7; 820.1 Scope.</HEAD><P>(a) <I>Applicability.</I> Requirements &lt;apply&gt;.</P><P>(b) Second.</P></DIV8></DIV6></DIV5>`;

describe("ecfrParaTexto", () => {
  const t = ecfrParaTexto(XML);
  it("títulos viram ## e as entidades são decodificadas", () => {
    expect(t).toContain("## PART 820—QUALITY MANAGEMENT SYSTEM REGULATION");
    expect(t).toContain("## § 820.1 Scope.");
    expect(t).toContain("21 U.S.C. 351 & 352.");
    expect(t).toContain("Requirements <apply>.");
  });
  it("cada parágrafo ocupa um bloco, sem marcação nem metadado de hierarquia", () => {
    expect(t).toContain("(a) Applicability. Requirements <apply>.\n\n(b) Second.");
    expect(t).not.toMatch(/hierarchy_metadata|<DIV|<P>|&#/);
  });
});
