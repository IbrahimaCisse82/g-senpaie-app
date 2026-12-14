import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PasswordInput } from "@/components/senpaie/PasswordInput";

describe("PasswordInput", () => {
  it("masque par défaut et bascule avec l'œil", () => {
    render(<PasswordInput placeholder="mdp" defaultValue="secret123" />);
    const champ = screen.getByPlaceholderText("mdp") as HTMLInputElement;
    expect(champ.type).toBe("password");
    fireEvent.click(screen.getByRole("button", { name: "Afficher le mot de passe" }));
    expect(champ.type).toBe("text");
    fireEvent.click(screen.getByRole("button", { name: "Masquer le mot de passe" }));
    expect(champ.type).toBe("password");
  });

  it("l'œil ne soumet pas le formulaire", () => {
    let soumis = false;
    render(<form onSubmit={(e) => { e.preventDefault(); soumis = true; }}><PasswordInput /></form>);
    fireEvent.click(screen.getByRole("button"));
    expect(soumis).toBe(false);
  });
});
