import { describe, expect, it } from "vitest";
import { followsFormula, formulaPrice, includedLines, marginOf, priceAfterNumbers } from "./pricefollow";

// 50 g PLA 2.5 € + 2 h 4 € + 6 € fee = 12.5, rounded up.
const numbers = { weightGrams: 50, printTimeMinutes: 120, colors: 1 };

describe("priceFollowsFormula", () => {
  it("gives no formula price while weight or time is missing", () => {
    expect(formulaPrice(numbers)).toBe(13);
    expect(formulaPrice({ ...numbers, weightGrams: null })).toBeNull();
    expect(formulaPrice({ ...numbers, printTimeMinutes: null })).toBeNull();
  });

  it("an empty price and the formula's price follow, any other is an own price", () => {
    expect(followsFormula(null, 7)).toBe(true);
    expect(followsFormula(7, 7)).toBe(true);
    expect(followsFormula(12, 7)).toBe(false);
    expect(followsFormula(12, null)).toBe(false);
  });

  it("a following price takes the new formula price", () => {
    expect(priceAfterNumbers(7, true, { ...numbers, weightGrams: 200 })).toBe(formulaPrice({ ...numbers, weightGrams: 200 }));
    expect(priceAfterNumbers(null, true, numbers)).toBe(13);
  });

  it("an own price stays when the numbers change", () => {
    expect(priceAfterNumbers(12, false, { ...numbers, weightGrams: 200 })).toBe(12);
  });

  it("counts the add-ons a print includes, not the ones it only offers", () => {
    const addOns = [
      { id: "feet", priceCents: 25 },
      { id: "ring", priceCents: 500 },
    ];
    const lines = includedLines(
      [
        { addOnId: "feet", quantity: 4, mode: "included" },
        { addOnId: "ring", quantity: 1, mode: "optional" },
      ],
      addOns,
    );
    expect(lines).toEqual([{ pricePerPiece: 0.25, quantity: 4 }]);
    expect(formulaPrice({ ...numbers, addOns: lines })).toBe(14); // 12.5 + 1.00 = 13.5
  });

  it("says what the filament cost and what is left of the price", () => {
    expect(marginOf(7, 50, 16)).toEqual({ cost: 0.8, margin: 6.2 });
    expect(marginOf(0, 100, 16)).toEqual({ cost: 1.6, margin: -1.6 });
    expect(marginOf(null, 50, 16)).toBeNull();
    expect(marginOf(7, null, 16)).toBeNull();
    expect(marginOf(7, 50, undefined)).toBeNull();
  });

  it("keeps the price while a number is being retyped", () => {
    expect(priceAfterNumbers(7, true, { ...numbers, weightGrams: null })).toBe(7);
  });
});
