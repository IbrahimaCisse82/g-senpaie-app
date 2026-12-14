import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Simulateur } from "@/components/senpaie/Simulateur";
import { DEFAULT_PARAMS } from "@/lib/constants";

describe("Simulateur : calcul inverse", () => {
  it("affiche le sursalaire pour un net voulu puis l'applique au scénario", () => {
    render(<Simulateur params={DEFAULT_PARAMS} />);
    const champ = screen.getByPlaceholderText("ex. 400000") as HTMLInputElement;
    fireEvent.change(champ, { target: { value: "400000" } });
    expect(screen.getByText("Sursalaire à prévoir")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Appliquer ce sursalaire" }));
    expect(screen.queryByText("Sursalaire à prévoir")).toBeNull();
    expect((screen.getByPlaceholderText("ex. 400000") as HTMLInputElement).value).toBe("");
    const netAffiche = screen.getByText("NET À PAYER").nextSibling?.textContent ?? "";
    expect(netAffiche.replace(/\D/g, "")).toMatch(/^(399999|400000|400001)$/);
  });
  it("net invalide : message d'erreur", () => {
    render(<Simulateur params={DEFAULT_PARAMS} />);
    fireEvent.change(screen.getByPlaceholderText("ex. 400000"), { target: { value: "-5" } });
    expect(screen.getByText(/Saisissez un net voulu/)).toBeTruthy();
  });
});
