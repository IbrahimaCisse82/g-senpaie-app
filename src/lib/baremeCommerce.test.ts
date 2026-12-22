import { describe, expect, it } from "vitest";
import { DEFAULT_CONVENTIONS } from "./constants";

// Barème officiel « Convention collective du commerce — salaires 2023 » :
// 8ème catégorie C = 124 255 FCFA (et non 124 254, ancienne coquille).
describe("Barème convention Commerce", () => {
  it("8ème catégorie C au montant du barème 2023", () => {
    const c = DEFAULT_CONVENTIONS.find(x => x.nom === "COMMERCE")!.categories.find(k => k.code === "8_ème C")!;
    expect(c.salaireMinima).toBe(124255);
  });
});
