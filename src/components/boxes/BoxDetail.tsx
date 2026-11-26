import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { SadaqahList } from "@/components/sadaqah/SadaqahList";
import { CollectionHistory } from "@/components/sadaqah/CollectionHistory";
import { AddSadaqah } from "@/components/sadaqah/AddSadaqah";
import { PdfViewerDialog } from "@/components/shared/PdfViewerDialog";
import { ExtraValuesDialog } from "@/components/shared/ExtraValuesDialog";
import { Plus, Coins, Gem, Wallet } from "lucide-react";
import { HugeiconsIcon } from "@hugeicons/react";
import { GoldIngotsFreeIcons } from "@hugeicons/core-free-icons";
import { generateCollectionReceiptPDF, type PreferredCurrencyInfo } from "@/lib/pdf";
import {
  useSadaqahs,
  useCollections,
  useCurrencies,
  useCreateSadaqah,
  useDeleteSadaqah,
  useEmptyBox,
} from "@/hooks";
import type { Box } from "@/types";
import { authClient } from "@/lib/auth";

interface BoxDetailProps {
  box: Box;
  onBoxUpdated: (box: Box) => void;
}

export function BoxDetail({ box, onBoxUpdated }: BoxDetailProps) {
  const [activeTab, setActiveTab] = useState<"sadaqahs" | "collections">("sadaqahs");
  const [showAddForm, setShowAddForm] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfTitle, setPdfTitle] = useState<string>("Collection Receipt");

  const { data: sadaqahs = [], isLoading: sadaqahsLoading } = useSadaqahs(box.id);
  const { data: collections = [], isLoading: collectionsLoading } = useCollections(box.id);
  const { data: currencies = [] } = useCurrencies();
  const { data: session } = authClient.useSession();

  const preferredCurrency: PreferredCurrencyInfo | null = useMemo(() => {
    const preferredId = session?.user?.preferredCurrencyId;
    if (!preferredId) return null;
    const currency = currencies.find((c) => c.id === preferredId);
    if (!currency) return null;
    return {
      code: currency.code,
      name: currency.name,
      symbol: currency.symbol,
      usdValue: currency.usdValue,
    };
  }, [session?.user?.preferredCurrencyId, currencies]);

  const { mutate: createSadaqah, isPending: isCreatingSadaqah } = useCreateSadaqah();
  const { mutate: deleteSadaqah, isPending: isDeletingSadaqah } = useDeleteSadaqah();
  const { mutate: emptyBox, isPending: isEmptying } = useEmptyBox();

  const isLoading = sadaqahsLoading || collectionsLoading;

  const handleSadaqahAdded = (value: number, amount: number, currencyId?: string) => {
    createSadaqah(
      { boxId: box.id, value, amount, currencyId },
      {
        onSuccess: (result) => {
          if (result.box) {
            onBoxUpdated(result.box);
          }
        },
      }
    );
  };

  const handleDeleteSadaqah = (sadaqahId: string) => {
    deleteSadaqah(
      { boxId: box.id, sadaqahId },
      {
        onSuccess: (result) => {
          if (result.updatedBox) {
            onBoxUpdated(result.updatedBox);
          }
        },
      }
    );
  };

  const handleCollect = async () => {
    emptyBox(box.id, {
      onSuccess: async (result) => {
        onBoxUpdated(result.box);
        if (result.collection) {
          const pdfDataUrl = await generateCollectionReceiptPDF(
            result.collection,
            box.name,
            preferredCurrency
          );
          setPdfUrl(pdfDataUrl);
          setPdfTitle(`Collection - ${box.name}`);
        }
      },
    });
  };

  const getCurrencyDisplay = () => {
    if (box.baseCurrency) return box.baseCurrency.symbol || box.baseCurrency.code;
    if (box.currency) return box.currency.symbol || box.currency.code;
    return "";
  };

  const getCurrencyIcon = () => {
    const currency = box.baseCurrency || box.currency;
    if (!currency) return <Wallet className="h-4 w-4" />;

    if (currency.code === "XAU" || currency.id === "cur_100") {
      return <HugeiconsIcon icon={GoldIngotsFreeIcons} className="h-4 w-4 text-yellow-500" />;
    }

    if (currency.currencyTypeId === "ctyp_3") {
      return <Gem className="h-4 w-4 text-green-500" />;
    }

    if (currency.currencyTypeId === "ctyp_2") {
      return <Coins className="h-4 w-4 text-blue-500" />;
    }

    return <Wallet className="h-4 w-4 text-muted-foreground" />;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="p-8 space-y-4">
          <Skeleton className="h-8 w-1/3" />
          <Skeleton className="h-4 w-1/2" />
          <div className="grid grid-cols-3 gap-4 mt-6">
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
            <Skeleton className="h-20" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex-1">
              <CardTitle className="text-xl">{box.name}</CardTitle>
              {box.description && (
                <CardDescription className="mt-1">{box.description}</CardDescription>
              )}
            </div>
            <div className="flex gap-2">
              {box.count > 0 && (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button variant="secondary" disabled={isEmptying}>
                      <Coins className="mr-2 h-4 w-4" />
                      {isEmptying ? "Collecting..." : "Collect"}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Collect Sadaqahs?</AlertDialogTitle>
                      <AlertDialogDescription>
                        This will collect all {box.count} sadaqahs from &quot;{box.name}&quot;.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction onClick={handleCollect}>Collect</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              )}
              <Button onClick={() => setShowAddForm(!showAddForm)}>
                <Plus className="mr-2 h-4 w-4" />
                {showAddForm ? "Cancel" : "Add Sadaqah"}
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">{box.count}</div>
                <div className="text-muted-foreground text-xs">Sadaqahs</div>
              </CardContent>
            </Card>
            <Card className="p-0">
              <CardContent className="p-8 text-center relative">
                <div className="flex items-center justify-center gap-2">
                  <div className="text-2xl font-bold">{box.totalValue.toFixed(5)}</div>
                  {getCurrencyIcon()}
                </div>
                <div className="text-muted-foreground text-xs">
                  {getCurrencyDisplay() || "Value"}
                </div>
                <div className="absolute top-2 right-2">
                  <ExtraValuesDialog extra={box.totalValueExtra} />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <div className="text-2xl font-bold">{collections.length}</div>
                <div className="text-muted-foreground text-xs">Collections</div>
              </CardContent>
            </Card>
          </div>
        </CardContent>
      </Card>

      <AnimatePresence>
        {showAddForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
          >
            <AddSadaqah
              boxId={box.id}
              defaultCurrencyId={box.baseCurrencyId ?? box.currencyId ?? undefined}
              onAdded={handleSadaqahAdded}
              onCancel={() => setShowAddForm(false)}
              isLoading={isCreatingSadaqah}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as "sadaqahs" | "collections")}
      >
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="sadaqahs">Sadaqahs ({sadaqahs.length})</TabsTrigger>
          <TabsTrigger value="collections">Collections ({collections.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="sadaqahs" className="mt-4">
          <SadaqahList
            sadaqahs={sadaqahs}
            currency={box.baseCurrency ?? box.currency ?? undefined}
            onDelete={handleDeleteSadaqah}
            isDeleting={isDeletingSadaqah}
          />
        </TabsContent>
        <TabsContent value="collections" className="mt-4">
          <CollectionHistory collections={collections} boxName={box.name} />
        </TabsContent>
      </Tabs>

      <PdfViewerDialog
        pdfUrl={pdfUrl}
        title={pdfTitle}
        onClose={() => setPdfUrl(null)}
      />
    </div>
  );
}
