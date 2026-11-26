import { useState, useMemo, useEffect } from "react";
import { useCurrencies, useCurrencyTypes } from "@/hooks";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/field";
import { CurrencyCombobox } from "@/components/shared/CurrencyCombobox";
import { X, Plus } from "lucide-react";
import type { Currency } from "@/types";

interface AddSadaqahProps {
  boxId: string;
  defaultCurrencyId?: string;
  onAdded: (value: number, amount: number, currencyId?: string) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export function AddSadaqah({
  defaultCurrencyId,
  onAdded,
  onCancel,
  isLoading,
}: AddSadaqahProps) {
  const [amount, setAmount] = useState(1);
  const [value, setValue] = useState<number>(1);
  const [currencyId, setCurrencyId] = useState<string | null>(null);

  const { data: currencies = [], isLoading: isLoadingCurrencies } = useCurrencies();
  const { data: currencyTypes = [] } = useCurrencyTypes();

  const currencyById = useMemo(() => {
    const map = new Map<string, Currency>();
    for (const currency of currencies) {
      map.set(currency.id, currency);
    }
    return map;
  }, [currencies]);

  useEffect(() => {
    if (currencies.length === 0) return;
    if (currencyId && currencyById.has(currencyId)) return;

    if (defaultCurrencyId && currencyById.has(defaultCurrencyId)) {
      setCurrencyId(defaultCurrencyId);
      return;
    }

    const xauCurrency = currencies.find((c) => c.code === "XAU");
    setCurrencyId(xauCurrency?.id || currencies[0]?.id || null);
  }, [currencies, currencyById, currencyId, defaultCurrencyId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value <= 0 || amount <= 0 || !currencyId) return;
    onAdded(value, Math.max(1, Math.floor(amount)), currencyId);
  };

  const isFetchingCurrencies = isLoadingCurrencies || currencies.length === 0;
  const selectedCurrency = currencyId ? currencyById.get(currencyId) : null;

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Add Sadaqah</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-3 gap-4">
            <Field>
              <FieldLabel>Amount</FieldLabel>
              <Input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(Math.max(1, parseInt(e.target.value, 10) || 1))}
              />
            </Field>
            <Field>
              <FieldLabel>Value</FieldLabel>
              <Input
                type="number"
                min={0.01}
                step={0.01}
                value={value}
                onChange={(e) => setValue(parseFloat(e.target.value) || 0)}
              />
            </Field>
            <Field>
              <FieldLabel>Currency</FieldLabel>
              <CurrencyCombobox
                currencies={currencies}
                currencyTypes={currencyTypes}
                value={currencyId}
                onChange={setCurrencyId}
                isLoading={isLoadingCurrencies}
              />
            </Field>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onCancel}>
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>
            <Button type="submit" disabled={isLoading || isFetchingCurrencies || !currencyId}>
              <Plus className="mr-2 h-4 w-4" />
              {isLoading
                ? "Adding..."
                : `Add ${amount > 1 ? `${amount} × ` : ""}${value} ${selectedCurrency?.code || ""} Sadaqah`}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
