import { describe, it, expect } from "vitest";
import { getDefaultHomeForRole } from "./session";

describe("RBAC role home resolution", () => {
  it("maps each role to its isolated portal", () => {
    expect(getDefaultHomeForRole("customer")).toBe("/app/customer");
    expect(getDefaultHomeForRole("merchant")).toBe("/app/business");
    expect(getDefaultHomeForRole("admin")).toBe("/admin");
    expect(getDefaultHomeForRole("owner")).toBe("/owner");
  });
});
