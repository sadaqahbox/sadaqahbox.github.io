/**
 * Shared PDF Viewer Dialog
 */

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Coins, FileDown } from "lucide-react";

interface PdfViewerDialogProps {
  pdfUrl: string | null;
  title: string;
  description?: string;
  onClose: () => void;
}

export function PdfViewerDialog({
  pdfUrl,
  title,
  description = "Your collection details",
  onClose,
}: PdfViewerDialogProps) {
  return (
    <Dialog open={!!pdfUrl} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-5xl h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Coins className="h-5 w-5" />
            {title}
          </DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="flex-1 min-h-0 bg-muted rounded-lg overflow-hidden">
          {pdfUrl && (
            <object data={pdfUrl} type="application/pdf" className="w-full h-full">
              <div className="flex items-center justify-center h-full">
                <div className="text-center p-8">
                  <FileDown className="h-16 w-16 mx-auto mb-4 text-muted-foreground" />
                  <p className="text-muted-foreground mb-4">
                    PDF could not be displayed
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => window.open(pdfUrl, "_blank")}
                  >
                    Open in New Tab
                  </Button>
                </div>
              </div>
            </object>
          )}
        </div>
        <div className="flex justify-between items-center pt-4 border-t">
          <p className="text-sm text-muted-foreground">
            A5 Portrait • SadaqahBox Collection
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => pdfUrl && window.open(pdfUrl, "_blank")}
          >
            <FileDown className="h-4 w-4 mr-2" />
            Download
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
