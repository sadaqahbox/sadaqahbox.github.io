/**
 * Tests for PDF conversion & formatting utilities
 */

import { describe, test, expect } from "bun:test";
import { convertCurrency, formatValueForPDF } from "@/lib/pdf";

describe("PDF Utilities", () => {
  test("convertCurrency converts using usdValue (1 unit = X USD)", () => {
    // 100 USD (usdValue=1) -> XAU (usdValue=2000) = 0.05 XAU
    expect(convertCurrency(100, 1, 2000)).toBeCloseTo(0.05, 8);

    // 0.05 XAU (usdValue=2000) -> TRY (usdValue=0.025) = 4000 TRY
    expect(convertCurrency(0.05, 2000, 0.025)).toBeCloseTo(4000, 6);
  });

  test("convertCurrency returns null when rates are missing or zero", () => {
    expect(convertCurrency(100, null, 2000)).toBeNull();
    expect(convertCurrency(100, 1, null)).toBeNull();
    expect(convertCurrency(100, 1, 0)).toBeNull();
  });

  test("formatValueForPDF trims trailing zeros cleanly", () => {
    expect(formatValueForPDF(1.5)).toBe("1.5");
    expect(formatValueForPDF(2.0)).toBe("2");
    expect(formatValueForPDF(0.123456)).toBe("0.12346");
  });
});
