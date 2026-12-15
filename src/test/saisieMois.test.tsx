import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SaisieMoisPage } from "@/components/senpaie/SaisieMoisPage";
import { DEFAULT_PARAMS, EMPTY_EMPLOYEE } from "@/lib/constants";
import { calculerPaie, type Employee } from "@/lib/payroll";

const emp = (matricule: string, prenom: string): Employee => ({ ...EMPTY_EMPLOYEE, matricule, prenom, nom: "Test", salaireBase: 300000, dateEntree: "2015-01-01", contrat: "CDI" } as Employee);
const a = emp("A1", "Awa"), b = emp("B2", "Boubacar");

describe("Saisie du mois", () => {
  it("met à jour le net pendant la saisie et n'enregistre que les salariés modifiés", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    render(<SaisieMoisPage employees={[a, b]} params={DEFAULT_PARAMS} canWrite onSave={onSave} />);
    const champ = screen.getByLabelText("HS 115 % — Awa Test") as HTMLInputElement;
    fireEvent.change(champ, { target: { value: "10" } });
    const netAttendu = Math.round(calculerPaie({ ...a, hs115: 10 }, DEFAULT_PARAMS).net).toLocaleString("fr-FR").replace(/\s/g, "");
    expect(document.body.textContent!.replace(/[\s  ]/g, "")).toContain(netAttendu + "F");
    fireEvent.click(screen.getByRole("button", { name: /Enregistrer \(1\)/ }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0]).toMatchObject({ matricule: "A1", hs115: 10 });
    await waitFor(() => expect(screen.getByText(/1 salarié mis à jour/)).toBeTruthy());
  });
  it("lecture seule : champs désactivés, pas de bouton d'enregistrement", () => {
    render(<SaisieMoisPage employees={[a]} params={DEFAULT_PARAMS} canWrite={false} onSave={vi.fn()} />);
    expect((screen.getByLabelText("Paniers — Awa Test") as HTMLInputElement).disabled).toBe(true);
    expect(screen.queryByRole("button", { name: /Enregistrer/ })).toBeNull();
  });
  it("les valeurs négatives sont ramenées à zéro", () => {
    render(<SaisieMoisPage employees={[a]} params={DEFAULT_PARAMS} canWrite onSave={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Abs. (h) — Awa Test"), { target: { value: "-8" } });
    const net0 = Math.round(calculerPaie(a, DEFAULT_PARAMS).net).toLocaleString("fr-FR").replace(/\s/g, "");
    expect(document.body.textContent!.replace(/[\s  ]/g, "")).toContain(net0 + "F");
  });
});
