import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";

const mfa = vi.hoisted(() => ({
  getAuthenticatorAssuranceLevel: vi.fn(),
  listFactors: vi.fn(),
  challengeAndVerify: vi.fn(),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { auth: { mfa } } }));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" }, signOut: vi.fn() }) }));

import { MfaGate } from "@/components/MfaGate";

const contenu = <div>Application</div>;

describe("MfaGate", () => {
  beforeEach(() => vi.clearAllMocks());

  it("laisse passer un compte sans double authentification", async () => {
    mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal1" } });
    render(<MfaGate>{contenu}</MfaGate>);
    await waitFor(() => expect(screen.getByText("Application")).toBeTruthy());
  });

  it("bloque l'application tant que le second facteur n'est pas validé, puis la libère", async () => {
    mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal2" } });
    mfa.listFactors.mockResolvedValue({ data: { totp: [{ id: "f1" }] } });
    mfa.challengeAndVerify.mockResolvedValueOnce({ error: { message: "bad" } }).mockResolvedValueOnce({ error: null });
    render(<MfaGate>{contenu}</MfaGate>);
    const champ = await screen.findByLabelText("Code à 6 chiffres");
    expect(screen.queryByText("Application")).toBeNull();

    fireEvent.change(champ, { target: { value: "000000" } });
    fireEvent.click(screen.getByText("Valider"));
    await screen.findByRole("alert");
    expect(screen.queryByText("Application")).toBeNull();

    fireEvent.change(screen.getByLabelText("Code à 6 chiffres"), { target: { value: "123456" } });
    fireEvent.click(screen.getByText("Valider"));
    await waitFor(() => expect(screen.getByText("Application")).toBeTruthy());
    expect(mfa.challengeAndVerify).toHaveBeenLastCalledWith({ factorId: "f1", code: "123456" });
  });

  it("session déjà en aal2 : pas de demande de code", async () => {
    mfa.getAuthenticatorAssuranceLevel.mockResolvedValue({ data: { currentLevel: "aal2", nextLevel: "aal2" } });
    render(<MfaGate>{contenu}</MfaGate>);
    await waitFor(() => expect(screen.getByText("Application")).toBeTruthy());
    expect(screen.queryByLabelText("Code à 6 chiffres")).toBeNull();
  });
});
