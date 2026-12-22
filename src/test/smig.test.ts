import { describe, it, expect } from "vitest";
import { SMIG_MENSUEL } from "@/lib/constants";

describe("SMIG", () => {
  it("correspond au montant officiel de juillet 2023", () => {
    expect(SMIG_MENSUEL).toBe(64223);
  });
});
