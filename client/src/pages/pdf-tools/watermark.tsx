import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, Loader2, Stamp } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { usePdfFiles } from "@/hooks/usePdfFiles";
import { usePdfWorker } from "@/hooks/usePdfWorker";
import { PdfUploadZone } from "@/components/pdf-tools/PdfUploadZone";
import { FileList } from "@/components/pdf-tools/FileList";
import { ResultDownload } from "@/components/pdf-tools/ResultDownload";
import { PdfToolShell } from "@/components/pdf-tools/PdfToolShell";
import { getPDFPageCount } from "@/lib/pdfUtils";

export default function WatermarkPdfPage() {
  const { files, fileInputRef, handleFileChange, removeFile, reset, openFileDialog } =
    usePdfFiles(false);
  const [processing, setProcessing] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [watermarkText, setWatermarkText] = useState("CONFIDENTIAL");
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const { toast } = useToast();
  const { process: processPdf } = usePdfWorker();


  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileChange(e, (count) => {
      toast({
        title: "File added",
        description: `${count} PDF file selected.`,
      });
    });

    const file = e.target.files?.[0];
    if (file) {
      try {
        const count = await getPDFPageCount(file);
        setPageCount(count);
      } catch {
        setPageCount(null);
      }
    }
  };

  const handleWatermark = async () => {
    if (files.length === 0) {
      toast({
        title: "No file",
        description: "Please upload a PDF file to watermark.",
        variant: "destructive",
      });
      return;
    }

    if (!watermarkText.trim()) {
      toast({
        title: "Watermark text required",
        description: "Please enter the watermark text.",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    setResultUrl(null);
    setProgress(`Adding watermark to ${pageCount ?? "all"} pages in the background...`);

    try {
      const buffer = await files[0].arrayBuffer();
      const result = await processPdf({
        type: "watermark",
        file: buffer,
        text: watermarkText.trim(),
        options: {
          opacity: 0.18,
          fontSize: 48,
          rotation: -45,
          color: { r: 0.65, g: 0.65, b: 0.65 },
        },
      });
      const blob = new Blob([result as unknown as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setResultUrl(url);

      toast({
        title: "Success!",
        description: `Watermark added to ${pageCount ?? "all"} pages.`,
      });
    } catch (error) {
      console.error("Watermark error:", error);
      toast({
        title: "Error",
        description: "Failed to add watermark. Please try again.",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
      setProgress(null);
    }
  };

  const handleReset = () => {
    reset();
    setWatermarkText("CONFIDENTIAL");
    setPageCount(null);
    setProgress(null);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl(null);
  };

  return (
    <>
      <PdfToolShell
        title="Watermark PDF"
        description="Add a diagonal text watermark to every page of a PDF privately in your browser."
        canonicalPath="/pdf-tools/watermark"
      >
        <Card className="min-h-[400px]">
          <CardContent className="p-8">
          {resultUrl ? (
            <ResultDownload
              title="Your PDF is watermarked!"
              filename="watermarked-document.pdf"
              url={resultUrl}
              onReset={handleReset}
              resetLabel="Watermark Another"
            />
          ) : (
            <>
              <PdfUploadZone
                inputRef={fileInputRef}
                onClick={openFileDialog}
                onChange={handleFileSelect}
                hasFiles={files.length > 0}
                label="Upload PDF file"
                sublabel="Select a PDF to add a watermark"
              />

              {files.length > 0 && (
                <div className="mt-8 space-y-4">
                  <FileList files={files} onRemove={() => { removeFile(0); setPageCount(null); }} />

                  <div className="space-y-2">
                    <Label htmlFor="watermark-text">Watermark text</Label>
                    <Input
                      id="watermark-text"
                      placeholder="e.g. CONFIDENTIAL"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      maxLength={30}
                    />
                    <p className="text-xs text-muted-foreground">
                      Text will be placed diagonally across every page.
                      {pageCount ? ` Total pages: ${pageCount}.` : ""}
                    </p>
                  </div>

                  {pageCount && pageCount > 100 && (
                    <div className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400 bg-amber-500/10 p-3 rounded-md">
                      <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      <span>
                        This PDF has {pageCount} pages. Watermarking runs in the background so this
                        tab stays responsive.
                      </span>
                    </div>
                  )}

                  {progress && (
                    <p className="text-sm text-muted-foreground flex items-center gap-2">
                      <Loader2 className="h-3 w-3 animate-spin" /> {progress}
                    </p>
                  )}

                  <div className="pt-2 flex justify-end">
                    <Button
                      size="lg"
                      onClick={handleWatermark}
                      disabled={processing || !watermarkText.trim()}
                      className="min-w-[150px]"
                    >
                      {processing ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Adding...
                        </>
                      ) : (
                        <>
                          <Stamp className="mr-2 h-4 w-4" /> Add Watermark
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </PdfToolShell></>
  );
}
