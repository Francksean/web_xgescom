import { describe, expect, it } from "vitest";
import { coerce, mapHeaders, refConfig, validateRow } from "./referentiels-config";

const articles = refConfig("articles")!;

describe("référentiels : import", () => {
  it("reconnaît les en-têtes par clé ou libellé, sans accents ni casse", () => {
    const m = mapHeaders(articles, ["Code", "DESIGNATION", "Désignation", "Prix de revient", "inconnu"]);
    expect(Object.keys(m)).toEqual(["Code", "DESIGNATION", "Désignation", "Prix de revient"]);
    expect(m["Prix de revient"].key).toBe("prixRevient");
  });
  it("convertit nombres à virgule et booléens français", () => {
    const num = articles.fields.find((f) => f.key === "prixRevient")!;
    const bool = articles.fields.find((f) => f.key === "tenuEnStock")!;
    expect(coerce(num, "1 250,50")).toBe(1250.5);
    expect(coerce(bool, "Oui")).toBe(true);
    expect(coerce(bool, "N")).toBe(false);
  });
  it("signale champs obligatoires et références inconnues", () => {
    const errs = validateRow(articles, { code: "A9", designation: "", unite: "U", famille: "XXX", prixRevient: 10 },
      { familles: new Set(["BOI"]) });
    expect(errs).toContain("Désignation obligatoire");
    expect(errs).toContain("Famille « XXX » inconnu");
  });
});
