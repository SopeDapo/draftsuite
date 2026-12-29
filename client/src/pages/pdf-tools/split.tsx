import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AlertCircle, Loader2, Scissors } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { usePdfFiles } from "@/hooks/usePdfFiles";
import { usePdfWorker } from "@/hooks/usePdfWorker";
import { PdfUploadZone } from "@/components/pdf-tools/PdfUploadZone";
import { FileList } from "@/components/pdf-tools/FileList";
import { ResultDownload } from "@/components/pdf-tools/ResultDownload";
import { PdfToolShell } from "@/components/pdf-tools/PdfToolShell";
import { getPDFPageCount, parsePageRanges } from "@/lib/pdfUtils";

export default function ExtractPdfPage() {
  const { files, fileInputRef, handleFileChange, removeFile, reset, openFileDialog } =
    usePdfFiles(false);
  const [processing, setProcessing] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [pagesInput, setPagesInput] = useState("");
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

  const handleExtract = async () => {
    if (files.length === 0) {
      toast({
        title: "No file",
        description: "Please upload a PDF file to split.",
        variant: "destructive",
      });
      return;
    }

    if (!pagesInput.trim()) {
      toast({
        title: "Page range required",
        description: "Enter pages to extract, e.g. 1-3, 5, 7-9.",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    setResultUrl(null);
    setProgress("Reading PDF...");

    try {
      const file = files[0];
      const count = pageCount ?? (await getPDFPageCount(file));
      const selectedPages = parsePageRanges(pagesInput, count);

      if (selectedPages.length === 0) {
        throw new Error("No valid pages selected");
      }

      setProgress(`Extracting ${selectedPages.length} pages in the background...`);
      const buffer = await file.arrayBuffer();
      const result = await processPdf({ type: "extract", file: buffer, pages: selectedPages });
      const blob = new Blob([result as unknown as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setResultUrl(url);

      toast({
        title: "Success!",
        description: `Extracted ${selectedPages.length} page${
          selectedPages.length === 1 ? "" : "s"
        }.`,
      });
    } catch (error) {
      console.error("Extract error:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to extract pages.",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
      setProgress(null);
    }
  };

  const handleReset = () => {
    reset();
    setPagesInput("");
    setPageCount(null);
    setProgress(null);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl(null);
  };

  return (
    <>
      <PdfToolShell
        title="Extract PDF Pages"
        description="Choose pages such as 1-3, 5, 8-10 and download one PDF containing those pages."
        canonicalPath="/pdf-tools/extract"
      >
        <Card className="min-h-[400px]">
          <CardContent className="p-8">
          {resultUrl ? (
            <ResultDownload
              title="Your pages are ready!"
              filename="extracted-pages.pdf"
              url={resultUrl}
              onReset={handleReset}
              resetLabel="Extract More Pages"
            />
          ) : (
            <>
              <PdfUploadZone
                inputRef={fileInputRef}
                onClick={openFileDialog}
                onChange={handleFileSelect}
                hasFiles={files.length > 0}
                label="Upload PDF file"
                sublabel="Select a PDF to extract pages from"
              />

              {files.length > 0 && (
                <div className="mt-8 space-y-4">
                  <FileList files={files} onRemove={(idx) => {
                    removeFile(idx);
                    setPageCount(null);
                    setPagesInput("");
                  }} />

                  <div className="space-y-2">
                    <Label htmlFor="split-pages">Pages to extract</Label>
                    <Input
                      id="split-pages"
                      placeholder="e.g. 1-3, 5, 7-9"
                      value={pagesInput}
                      onChange={(e) => setPagesInput(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Enter page numbers or ranges. Total pages: {pageCount ?? "—"}
                    </p>
                  </div>

                  {pageCount && pageCount > 100 && (
                    <div className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400 bg-amber-500/10 p-3 rounded-md">
                      <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      <span>
                        This PDF has {pageCount} pages. Extraction runs in the background so this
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
                      onClick={handleExtract}
                      disabled={processing || !pagesInput.trim()}
                      className="min-w-[150px]"
                    >
                      {processing ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Extracting...
                        </>
                      ) : (
                        <>
                          <Scissors className="mr-2 h-4 w-4" /> Extract Pages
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
