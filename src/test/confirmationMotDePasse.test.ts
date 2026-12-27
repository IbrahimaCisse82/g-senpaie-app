import { describe, it, expect } from "vitest";
import { besoinConfirmation } from "@/lib/confirmationMotDePasse";

describe("confirmation par mot de passe", () => {
  it("exigée pour un compte e-mail", () => {
    expect(besoinConfirmation({ email: "a@b.sn", app_metadata: { provider: "email", providers: ["email"] } })).toBe(true);
  });
  it("exigée quand le fournisseur n'est pas précisé (compte e-mail par défaut)", () => {
    expect(besoinConfirmation({ email: "a@b.sn" })).toBe(true);
  });
  it("non exigée pour un compte sans mot de passe (Google)", () => {
    expect(besoinConfirmation({ email: "a@b.sn", app_metadata: { provider: "google", providers: ["google"] } })).toBe(false);
  });
  it("exigée si le compte a aussi un mot de passe", () => {
    expect(besoinConfirmation({ email: "a@b.sn", app_metadata: { providers: ["google", "email"] } })).toBe(true);
  });
  it("jamais pour le compte démo partagé ni sans utilisateur", () => {
    expect(besoinConfirmation({ email: "demo@g-senpaie.app" }, true)).toBe(false);
    expect(besoinConfirmation(null)).toBe(false);
  });
});
