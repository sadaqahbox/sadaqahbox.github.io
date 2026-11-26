import { useState, useEffect } from "react";
import { useCurrencies } from "@/hooks";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field, FieldLabel } from "@/components/ui/field";
import { X, Plus } from "lucide-react";
import type { Box } from "@/types";
import type { CreateBoxBody } from "@/api/client";
import type { UseMutateFunction } from "@tanstack/react-query";
import { DEFAULT_BASE_CURRENCY_CODE } from "@/shared/constants";

interface CreateBoxProps {
  onCreated: (box: Box) => void;
  onCancel: () => void;
  createBox: UseMutateFunction<Box, Error, CreateBoxBody>;
  isCreating?: boolean;
}

export function CreateBox({
  onCreated,
  onCancel,
  createBox,
  isCreating = false,
}: CreateBoxProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedBaseCurrencyId, setSelectedBaseCurrencyId] = useState<string>("");

  const { data: availableCurrencies = [], isLoading: fetchingCurrencies } =
    useCurrencies();

  useEffect(() => {
    if (selectedBaseCurrencyId || availableCurrencies.length === 0) return;

    const defaultCurrency = availableCurrencies.find(
      (c) => c.code === DEFAULT_BASE_CURRENCY_CODE
    );
    if (defaultCurrency) {
      setSelectedBaseCurrencyId(defaultCurrency.id);
    } else if (availableCurrencies[0]) {
      setSelectedBaseCurrencyId(availableCurrencies[0].id);
    }
  }, [availableCurrencies, selectedBaseCurrencyId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    createBox(
      {
        name: name.trim(),
        description: description.trim() || undefined,
        baseCurrencyId: selectedBaseCurrencyId || undefined,
      },
      {
        onSuccess: (createdBox) => {
          setName("");
          setDescription("");
          onCreated(createdBox);
        },
      }
    );
  };

  return (
    <Card className="mb-4">
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Create New Box</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field>
            <FieldLabel htmlFor="box-name">Name *</FieldLabel>
            <Input
              id="box-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Ramadan Charity"
              required
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="box-description">Description</FieldLabel>
            <Textarea
              id="box-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description..."
              rows={2}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="base-currency">Base Currency</FieldLabel>
            <select
              id="base-currency"
              value={selectedBaseCurrencyId}
              onChange={(e) => setSelectedBaseCurrencyId(e.target.value)}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={fetchingCurrencies}
            >
              <option value="">Select a currency</option>
              {availableCurrencies.map((currency) => (
                <option key={currency.id} value={currency.id}>
                  {currency.code} - {currency.name}{" "}
                  {currency.symbol ? `(${currency.symbol})` : ""}
                </option>
              ))}
            </select>
            <p className="text-xs text-muted-foreground mt-1">
              All sadaqah values will be converted to this currency. Cannot be changed after adding sadaqahs.
            </p>
          </Field>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isCreating}
            >
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>
            <Button type="submit" disabled={isCreating || !name.trim()}>
              <Plus className="mr-2 h-4 w-4" />
              {isCreating ? "Creating..." : "Create Box"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
