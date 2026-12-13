import { describe, expect, it } from "vitest";
import { monthDays, shiftDay, shiftMonth } from "./calendar-calculations";

describe("calendar calculations", () => {
  it("creates a complete Monday-first month grid", () => {
    const days = monthDays(new Date(Date.UTC(2026, 1, 1)));
    expect(days.length).toBe(35);
    expect(days[0]).toBe("2026-01-26");
    expect(days.at(-1)).toBe("2026-03-01");
  });

  it("moves dates and months without local machine timezone dependence", () => {
    expect(shiftDay("2026-02-28", 1)).toBe("2026-03-01");
    expect(shiftMonth(new Date(Date.UTC(2026, 11, 1)), 1).toISOString()).toContain("2027-01-01");
  });
});
