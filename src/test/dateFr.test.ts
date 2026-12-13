import { describe, it, expect } from "vitest";
import { dateFr } from "@/lib/utils";

describe("dateFr", () => {
  it("formate en JJ/MM/AAAA", () => { expect(dateFr("1988-04-12")).toBe("12/04/1988"); expect(dateFr("2026-12-13T10:00:00Z")).toBe("13/12/2026"); });
  it("gère l'absence de date", () => { expect(dateFr("")).toBe("—"); expect(dateFr(undefined)).toBe("—"); expect(dateFr(null)).toBe("—"); });
});
