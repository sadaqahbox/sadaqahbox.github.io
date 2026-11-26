/**
 * Shared Unconverted Values Dialog
 */

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Info } from "lucide-react";
import type { TotalValueExtra } from "@/types";
import { formatHighPrecision } from "@/lib/utils";

interface ExtraValuesDialogProps {
  extra: TotalValueExtra | null | undefined;
}

export function ExtraValuesDialog({ extra }: ExtraValuesDialogProps) {
  if (!extra || Object.keys(extra).length === 0) return null;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 text-amber-600 hover:text-amber-700 hover:bg-amber-100 dark:text-amber-500 dark:hover:bg-amber-950"
          title="View unconverted values"
        >
          <Info className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-amber-700 dark:text-amber-400">
            Unconverted Values
          </DialogTitle>
          <DialogDescription>
            Values that couldn&apos;t be converted due to missing exchange rates
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          {Object.entries(extra).map(([currencyId, entry]) => (
            <div
              key={currencyId}
              className="flex items-center justify-between p-3 rounded-lg bg-amber-50 dark:bg-amber-950/50"
            >
              <div>
                <p className="font-medium text-amber-800 dark:text-amber-300">
                  {entry.code}
                </p>
                <p className="text-xs text-muted-foreground">{entry.name}</p>
              </div>
              <p className="font-bold text-amber-700 dark:text-amber-400">
                {formatHighPrecision(entry.total)}
              </p>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
