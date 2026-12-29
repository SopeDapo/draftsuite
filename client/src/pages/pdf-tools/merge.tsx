import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle, Loader2, FilePlus } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { usePdfFiles } from "@/hooks/usePdfFiles";
import { usePdfWorker } from "@/hooks/usePdfWorker";
import { PdfUploadZone } from "@/components/pdf-tools/PdfUploadZone";
import { FileList } from "@/components/pdf-tools/FileList";
import { ResultDownload } from "@/components/pdf-tools/ResultDownload";
import { PdfToolShell } from "@/components/pdf-tools/PdfToolShell";
import { getPDFPageCount } from "@/lib/pdfUtils";

export default function MergePdfPage() {
  const { files, fileInputRef, handleFileChange, removeFile, reset, openFileDialog } =
    usePdfFiles(true);
  const [processing, setProcessing] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [pageCounts, setPageCounts] = useState<Record<number, number>>({});
  const [progress, setProgress] = useState<string | null>(null);
  const { toast } = useToast();
  const { process: processPdf } = usePdfWorker();

  const totalPages = Object.values(pageCounts).reduce((sum, count) => sum + count, 0);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    handleFileChange(e, (count) => {
      toast({
        title: "Files added",
        description: `${count} PDF file(s) added to queue.`,
      });
    });

    if (e.target.files) {
      const counts: Record<number, number> = { ...pageCounts };
      const startIndex = files.length;
      await Promise.all(
        Array.from(e.target.files).map(async (file, idx) => {
          try {
            counts[startIndex + idx] = await getPDFPageCount(file);
          } catch {
            counts[startIndex + idx] = 0;
          }
        })
      );
      setPageCounts(counts);
    }
  };

  const handleRemoveFile = (index: number) => {
    removeFile(index);
    setPageCounts((prev) => {
      const next: Record<number, number> = {};
      Object.entries(prev).forEach(([key, value]) => {
        const idx = parseInt(key, 10);
        if (idx < index) next[idx] = value;
        if (idx > index) next[idx - 1] = value;
      });
      return next;
    });
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      toast({
        title: "Not enough files",
        description: "Please upload at least 2 PDF files to merge.",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    setResultUrl(null);
    setProgress("Reading PDF files...");

    try {
      const buffers = await Promise.all(files.map((file) => file.arrayBuffer()));
      setProgress(`Merging ${totalPages} pages in the background...`);

      const result = await processPdf({ type: "merge", files: buffers });
      const blob = new Blob([result as unknown as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setResultUrl(url);
      toast({
        title: "Success!",
        description: `Merged ${files.length} PDFs (${totalPages} pages).`,
      });
    } catch (error) {
      console.error("Merge error:", error);
      toast({
        title: "Error",
        description: "Failed to merge PDFs. Please try again.",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
      setProgress(null);
    }
  };

  const handleReset = () => {
    reset();
    setPageCounts({});
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl(null);
  };

  return (
    <PdfToolShell
      title="Merge PDFs"
      description="Combine multiple PDF files into one document in your chosen order, privately in your browser."
      canonicalPath="/pdf-tools/merge"
    >
      <Card className="min-h-[400px]">
        <CardContent className="p-8">
          {resultUrl ? (
            <ResultDownload
              title="Your PDF is merged!"
              filename="merged-document.pdf"
              url={resultUrl}
              onReset={handleReset}
              resetLabel="Merge More"
            />
          ) : (
            <>
              <PdfUploadZone
                inputRef={fileInputRef}
                onClick={openFileDialog}
                onChange={handleFileSelect}
                multiple
                hasFiles={files.length > 0}
                label="Upload PDF files"
                sublabel="Select 2 or more PDFs to merge"
              />

              {files.length > 0 && (
                <div className="mt-8 space-y-4">
                  <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">
                    Selected Files
                  </h4>
                  <FileList files={files} onRemove={handleRemoveFile} pageCounts={pageCounts} />

                  {totalPages > 100 && (
                    <div className="flex items-start gap-2 text-sm text-amber-600 dark:text-amber-400 bg-amber-500/10 p-3 rounded-md">
                      <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      <span>
                        This merge will process {totalPages} pages. Large PDFs may take a few
                        moments, but the work runs in the background so this tab stays responsive.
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
                      onClick={handleMerge}
                      disabled={processing || files.length < 2}
                      className="min-w-[150px]"
                    >
                      {processing ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Merging...
                        </>
                      ) : (
                        <>
                          <FilePlus className="mr-2 h-4 w-4" /> Merge PDFs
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
    </PdfToolShell>
  );
}
