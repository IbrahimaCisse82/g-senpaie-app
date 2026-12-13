import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Parametres } from "@/components/senpaie/Parametres";
import { DEFAULT_PARAMS } from "@/lib/constants";
import type { PayrollParams } from "@/lib/payroll";

const base = { onSave: vi.fn(), onReset: vi.fn(), bulletinTemplateId: "classique", onBulletinTemplateChange: vi.fn() };
const premier = () => (screen.getAllByRole("spinbutton")[0] as HTMLInputElement).value;
const avecTauxCfce = (taux: number): PayrollParams => ({ ...DEFAULT_PARAMS, CFCE: { ...DEFAULT_PARAMS.CFCE, taux } });

describe("Paramètres", () => {
  it("le formulaire suit les paramètres enregistrés (ex. après « Réinitialiser »)", () => {
    const { rerender } = render(<Parametres {...base} params={avecTauxCfce(0.035)} />);
    expect(premier()).toBe("0.035");
    rerender(<Parametres {...base} params={avecTauxCfce(0.03)} />);
    expect(premier()).toBe("0.03");
  });
});
