import { describe, expect, it } from "vitest";
import { sigurnoDalje } from "../src/domain/dalje";

const O = "https://forma.primjer.hr";

describe("kamo nakon prijave", () => {
  it("pusta putanju na istoj adresi", () => {
    expect(sigurnoDalje("/hrana", O)).toBe("/hrana");
    expect(sigurnoDalje("/profil?veza=ok", O)).toBe("/profil?veza=ok");
  });
  it("ne pusta tudju adresu ni kad izgleda kao putanja", () => {
    for (const t of [
      "//evil.com",
      "/\\evil.com",
      "/\t/evil.com",
      "https://evil.com",
      "evil.com",
      "/\\/evil.com",
    ]) {
      expect(sigurnoDalje(t, O)).toBe("/");
    }
  });
  it("bez vrijednosti ide na Danas", () => {
    expect(sigurnoDalje(null, O)).toBe("/");
    expect(sigurnoDalje("", O)).toBe("/");
  });
});
