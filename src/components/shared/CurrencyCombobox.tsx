/**
 * Shared Currency Combobox Component
 */

import { useState, useMemo, useRef } from "react";
import {
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxGroup,
  ComboboxLabel,
  ComboboxEmpty,
  ComboboxSeparator,
  ComboboxCollection,
} from "@/components/ui/combobox";
import type { Currency, CurrencyType } from "@/types";

const GROUP_ORDER = ["Commodity", "Fiat", "Crypto"];

interface CurrencyGroup {
  value: string;
  items: Currency[];
}

interface CurrencyComboboxProps {
  currencies: Currency[];
  currencyTypes: CurrencyType[];
  value: string | null;
  onChange: (currencyId: string) => void;
  disabled?: boolean;
  isLoading?: boolean;
  placeholder?: string;
  className?: string;
}

export function CurrencyCombobox({
  currencies,
  currencyTypes,
  value,
  onChange,
  disabled = false,
  isLoading = false,
  placeholder,
  className,
}: CurrencyComboboxProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const isSelectingRef = useRef(false);

  const currencyTypeMap = useMemo(() => {
    const map = new Map<string, CurrencyType>();
    for (const type of currencyTypes) {
      map.set(type.id, type);
    }
    return map;
  }, [currencyTypes]);

  const currencyById = useMemo(() => {
    const map = new Map<string, Currency>();
    for (const currency of currencies) {
      map.set(currency.id, currency);
    }
    return map;
  }, [currencies]);

  const groupedCurrencies: CurrencyGroup[] = useMemo(() => {
    const groups = new Map<string, Currency[]>();

    for (const currency of currencies) {
      const typeId = currency.currencyTypeId;
      const typeName = typeId ? currencyTypeMap.get(typeId)?.name || "Other" : "Other";
      if (!groups.has(typeName)) {
        groups.set(typeName, []);
      }
      groups.get(typeName)!.push(currency);
    }

    const sortedEntries = Array.from(groups.entries()).sort((a, b) => {
      const indexA = GROUP_ORDER.indexOf(a[0]);
      const indexB = GROUP_ORDER.indexOf(b[0]);
      if (indexA !== -1 && indexB !== -1) return indexA - indexB;
      if (indexA !== -1) return -1;
      if (indexB !== -1) return 1;
      return a[0].localeCompare(b[0]);
    });

    return sortedEntries.map(([type, items]) => ({
      value: type,
      items: [...items].sort((a, b) => a.code.localeCompare(b.code)),
    }));
  }, [currencies, currencyTypeMap]);

  const filteredCurrencies: CurrencyGroup[] = useMemo(() => {
    if (!searchQuery) return groupedCurrencies;

    const lowerQuery = searchQuery.toLowerCase();
    return groupedCurrencies
      .map((group) => ({
        ...group,
        items: group.items.filter(
          (item) =>
            item.code.toLowerCase().includes(lowerQuery) ||
            item.name.toLowerCase().includes(lowerQuery) ||
            (item.symbol && item.symbol.toLowerCase().includes(lowerQuery))
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [groupedCurrencies, searchQuery]);

  const isFetching = isLoading || currencies.length === 0;

  return (
    <Combobox
      items={groupedCurrencies}
      filteredItems={filteredCurrencies}
      filter={null}
      value={value}
      onInputValueChange={(val, eventDetails) => {
        if (isSelectingRef.current) return;
        const reason = eventDetails?.reason;
        if (
          reason === "input-change" ||
          reason === "input-clear" ||
          reason === "clear-press"
        ) {
          setSearchQuery(val);
        }
      }}
      onValueChange={(val) => {
        if (val) {
          isSelectingRef.current = true;
          onChange(val);
          setSearchQuery("");
          setTimeout(() => {
            isSelectingRef.current = false;
          }, 0);
        }
      }}
      disabled={disabled || isFetching}
      itemToStringLabel={(id) => {
        const currency = currencyById.get(id as string);
        if (!currency) return "";
        return `${currency.code} - ${currency.name}${currency.symbol ? ` (${currency.symbol})` : ""}`;
      }}
    >
      <ComboboxInput
        placeholder={
          isFetching
            ? "Loading..."
            : placeholder ?? "Search by code or name..."
        }
        showClear
        className={className}
      />
      <ComboboxContent>
        <ComboboxEmpty>No currencies found.</ComboboxEmpty>
        <ComboboxList>
          {(group: CurrencyGroup, index: number) => (
            <ComboboxGroup key={group.value} items={group.items}>
              <ComboboxLabel>{group.value}</ComboboxLabel>
              <ComboboxCollection>
                {(item: Currency) => (
                  <ComboboxItem key={item.id} value={item.id}>
                    <span className="font-medium w-12">{item.code}</span>
                    <span className="text-muted-foreground text-xs truncate">
                      {item.name}
                      {item.symbol ? ` (${item.symbol})` : ""}
                    </span>
                  </ComboboxItem>
                )}
              </ComboboxCollection>
              {index < filteredCurrencies.length - 1 && <ComboboxSeparator />}
            </ComboboxGroup>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}
