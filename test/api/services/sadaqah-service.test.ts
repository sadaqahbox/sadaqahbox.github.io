/**
 * Tests for Sadaqah Service
 */

import { describe, test, expect } from "bun:test";
import { SadaqahService, type AddSadaqahInput, type ListSadaqahsOptions } from "@/api/services/sadaqah-service";
import { DEFAULT_SADAQAH_VALUE, DEFAULT_SADAQAH_AMOUNT, MAX_SADAQAH_AMOUNT } from "@/api/domain/constants";
import { generateSadaqahId } from "@/api/shared/id-generator";

// ============== SadaqahService Unit Tests ==============

describe("SadaqahService", () => {
  describe("Constants", () => {
    test("should have correct default sadaqah value", () => {
      expect(DEFAULT_SADAQAH_VALUE).toBe(1);
    });

    test("should have correct default sadaqah amount", () => {
      expect(DEFAULT_SADAQAH_AMOUNT).toBe(1);
    });

    test("should have correct max sadaqah amount", () => {
      expect(MAX_SADAQAH_AMOUNT).toBe(1000);
    });
  });

  describe("Input validation", () => {
    test("should use default value when not provided", () => {
      const input: AddSadaqahInput = {};
      const value = input.value ?? input.amount ?? DEFAULT_SADAQAH_VALUE;
      
      expect(value).toBe(1);
    });

    test("should use provided value", () => {
      const input: AddSadaqahInput = { value: 5 };
      const value = input.value ?? input.amount ?? DEFAULT_SADAQAH_VALUE;
      
      expect(value).toBe(5);
    });

    test("should prefer value over amount", () => {
      const input: AddSadaqahInput = { value: 10, amount: 5 };
      const value = input.value ?? input.amount ?? DEFAULT_SADAQAH_VALUE;
      
      expect(value).toBe(10);
    });

    test("should use amount when value not provided", () => {
      const input: AddSadaqahInput = { amount: 3 };
      const value = input.value ?? input.amount ?? DEFAULT_SADAQAH_VALUE;
      
      expect(value).toBe(3);
    });

    test("should validate positive value", () => {
      const validValues = [1, 0.5, 100, 0.01];
      const invalidValues = [0, -1, -0.5];
      
      validValues.forEach(v => {
        expect(v > 0).toBe(true);
      });
      
      invalidValues.forEach(v => {
        expect(v > 0).toBe(false);
      });
    });

    test("should validate max amount", () => {
      const validAmounts = [1, 500, 1000];
      const invalidAmounts = [1001, 2000];
      
      validAmounts.forEach(amount => {
        expect(amount <= MAX_SADAQAH_AMOUNT).toBe(true);
      });
      
      invalidAmounts.forEach(amount => {
        expect(amount <= MAX_SADAQAH_AMOUNT).toBe(false);
      });
    });
  });

  describe("ID generation", () => {
    test("should generate valid sadaqah ID", () => {
      const id = generateSadaqahId();
      
      expect(id.startsWith("sadaqah_")).toBe(true);
      expect(id.split("_").length).toBeGreaterThanOrEqual(2);
    });

    test("should generate unique IDs", () => {
      const ids = new Set<string>();
      for (let i = 0; i < 100; i++) {
        ids.add(generateSadaqahId());
      }
      expect(ids.size).toBe(100);
    });
  });

  describe("Sadaqah data structure", () => {
    test("should create valid sadaqah object", () => {
      const sadaqah = {
        id: "sadaqah_1234567890_abc123",
        boxId: "box_1234567890_abc123",
        value: 5,
        amount: 1,
        currencyId: "cur_1234567890_abc123",
        createdAt: new Date().toISOString(),
      };

      expect(sadaqah.id).toBeDefined();
      expect(sadaqah.boxId).toBeDefined();
      expect(sadaqah.value).toBe(5);
      expect(sadaqah.currencyId).toBeDefined();
    });

    test("should handle optional metadata", () => {
      const sadaqah = {
        id: "sadaqah_1234567890_abc123",
        boxId: "box_1234567890_abc123",
        value: 1,
        currencyId: "cur_1234567890_abc123",
        metadata: { note: "Donation", source: "Web" },
        createdAt: new Date().toISOString(),
      };

      expect(sadaqah.metadata).toBeDefined();
      expect(sadaqah.metadata?.note).toBe("Donation");
    });
  });

  describe("List options", () => {
    test("should use default pagination", () => {
      const options: ListSadaqahsOptions = {};
      
      expect(options.page).toBeUndefined();
      expect(options.limit).toBeUndefined();
    });

    test("should accept pagination params", () => {
      const options: ListSadaqahsOptions = {
        page: 2,
        limit: 50,
      };
      
      expect(options.page).toBe(2);
      expect(options.limit).toBe(50);
    });

    test("should accept date range", () => {
      const options: ListSadaqahsOptions = {
        from: "2024-01-01",
        to: "2024-12-31",
      };
      
      expect(options.from).toBe("2024-01-01");
      expect(options.to).toBe("2024-12-31");
    });
  });
});

// ============== AddSadaqahResult Type Tests ==============

describe("AddSadaqahResult type", () => {
  test("should create valid result", () => {
    const result = {
      sadaqah: {
        id: "sadaqah_123",
        boxId: "box_123",
        value: 5,
        currencyId: "cur_123",
        createdAt: new Date().toISOString(),
      },
      updatedBox: {
        id: "box_123",
        name: "Test Box",
        count: 6,
        totalValue: 30,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };

    expect(result.sadaqah).toBeDefined();
    expect(result.updatedBox).toBeDefined();
    expect(result.updatedBox.count).toBe(6);
  });
});

// ============== DeleteSadaqahResult Type Tests ==============

describe("DeleteSadaqahResult type", () => {
  test("should create successful delete result", () => {
    const result: {
      deleted: boolean;
      updatedBox?: { id: string; name: string; count: number; totalValue: number; createdAt: string; updatedAt: string };
    } = {
      deleted: true,
      updatedBox: {
        id: "box_123",
        name: "Test Box",
        count: 5,
        totalValue: 25,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    };

    expect(result.deleted).toBe(true);
    expect(result.updatedBox).toBeDefined();
  });

  test("should create failed delete result", () => {
    const result: {
      deleted: boolean;
      updatedBox?: { id: string; name: string; count: number; totalValue: number; createdAt: string; updatedAt: string };
    } = {
      deleted: false,
    };

    expect(result.deleted).toBe(false);
    expect(result.updatedBox).toBeUndefined();
  });
});

describe("SadaqahService behavioral tests", () => {
  test("addSadaqah creates separate rows when amount > 1 and increments box.count by amount", async () => {
    const now = new Date();
    const xau = {
      id: "cur_100",
      code: "XAU",
      name: "Gold",
      symbol: "XAU",
      currencyTypeId: "ctyp_3",
      usdValue: 2000,
      lastRateUpdate: now,
    };

    const batchCalls: unknown[] = [];
    const mockBox = {
      id: "box_1",
      name: "Test Box",
      count: 2,
      totalValue: 1,
      totalValueExtra: null,
      currencyId: "cur_100",
      baseCurrencyId: "cur_100",
      baseCurrency: xau,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    const mockDb = {
      insert: () => ({
        values: (rows: unknown) => {
          batchCalls.push(rows);
          return { toSQL: () => ({ sql: "INSERT", params: [] }) };
        },
      }),
      update: () => ({
        set: (data: unknown) => ({
          where: () => {
            batchCalls.push(data);
            return { toSQL: () => ({ sql: "UPDATE", params: [] }) };
          },
        }),
      }),
      session: {
        batch: async () => [],
      },
    } as any;

    const service = new SadaqahService(mockDb);
    (service as any).boxRepo = {
      findByIdWithRelations: async () => mockBox,
    };
    (service as any).currencyRepo = {
      findById: async () => xau,
      findByCode: async () => xau,
    };

    const result = await service.addSadaqah(
      "box_1",
      { value: 0.5, amount: 3, currencyId: "cur_100" },
      "user_1"
    );

    expect(result).not.toBeNull();
    expect(result!.sadaqahs).toHaveLength(3);
    expect(new Set(result!.sadaqahs.map((s) => s.id)).size).toBe(3);
    expect(result!.sadaqahs.every((s) => s.value === 0.5)).toBe(true);

    const insertedRows = batchCalls[0] as Array<{ value: number }>;
    expect(insertedRows).toHaveLength(3);

    const boxUpdate = batchCalls[1] as { count: number; totalValue: number };
    expect(boxUpdate.count).toBe(5); // 2 + 3
    expect(boxUpdate.totalValue).toBeCloseTo(2.5, 6); // 1 + (0.5 * 3)
  });

  test("listSadaqahs returns null when box does not belong to user", async () => {
    const mockDb = {} as any;
    const service = new SadaqahService(mockDb);
    (service as any).boxRepo = {
      findById: async () => null,
    };

    const result = await service.listSadaqahs("box_other_user", { page: 1, limit: 20 }, "user_1");
    expect(result).toBeNull();
  });
});
