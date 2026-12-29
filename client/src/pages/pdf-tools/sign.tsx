import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Pen, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { usePdfFiles } from "@/hooks/usePdfFiles";
import { usePdfWorker } from "@/hooks/usePdfWorker";
import { PdfUploadZone } from "@/components/pdf-tools/PdfUploadZone";
import { PdfToolShell } from "@/components/pdf-tools/PdfToolShell";
import { SignaturePad } from "@/components/SignaturePad";

export default function SignPdfPage() {
  const { files, fileInputRef, handleFileChange, removeFile, reset, openFileDialog } =
    usePdfFiles(false);
  const [processing, setProcessing] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [currentSignature, setCurrentSignature] = useState<string | null>(null);
  const [signaturePositions, setSignaturePositions] = useState<Array<{ x: number; y: number }>>([]);
  const [progress, setProgress] = useState<string | null>(null);
  const { toast } = useToast();
  const { process: processPdf } = usePdfWorker();

  const handleSign = async () => {
    if (files.length === 0) {
      toast({
        title: "No file",
        description: "Please upload a PDF file to sign.",
        variant: "destructive",
      });
      return;
    }

    if (!currentSignature) {
      toast({
        title: "No signature",
        description: "Please create or upload a signature first.",
        variant: "destructive",
      });
      return;
    }

    if (signaturePositions.length === 0) {
      toast({
        title: "No signature placed",
        description: "Click on the PDF preview to place your signature.",
        variant: "destructive",
      });
      return;
    }

    setProcessing(true);
    setProgress("Applying signature in the background...");

    try {
      const file = files[0];
      const fileBuffer = await file.arrayBuffer();
      const result = await processPdf({
        type: "sign",
        file: fileBuffer,
        signaturePng: currentSignature,
        positions: signaturePositions,
      });
      const blob = new Blob([result as unknown as BlobPart], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setResultUrl(url);

      toast({
        title: "Success!",
        description: "PDF signed successfully.",
      });
    } catch (error) {
      console.error("Sign error:", error);
      toast({
        title: "Error",
        description: "Failed to sign PDF. Please try again.",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
      setProgress(null);
    }
  };

  const handleReset = () => {
    reset();
    setCurrentSignature(null);
    setSignaturePositions([]);
    setProgress(null);
    if (resultUrl) URL.revokeObjectURL(resultUrl);
    setResultUrl(null);
  };

  const file = files[0];

  return (
    <PdfToolShell
      title="Sign PDF"
      description="Create your signature and place it anywhere on a PDF document."
    >
      <Card className="min-h-[400px]">
        <CardContent className="p-8 space-y-6">
          {resultUrl ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-6 animate-in fade-in zoom-in-95 duration-300">
              <div className="h-20 w-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center">
                <Download className="h-10 w-10" />
              </div>
              <h2 className="text-2xl font-bold text-primary">PDF Signed!</h2>
              <div className="flex gap-4">
                <a href={resultUrl} download="signed-document.pdf">
                  <Button size="lg" className="gap-2">
                    <Download className="h-4 w-4" /> Download Signed PDF
                  </Button>
                </a>
                <Button variant="outline" size="lg" onClick={handleReset}>
                  Sign Another
                </Button>
              </div>
            </div>
          ) : (
            <>
              <PdfUploadZone
                inputRef={fileInputRef}
                onClick={openFileDialog}
                onChange={(e) =>
                  handleFileChange(e, (count) =>
                    toast({
                      title: "File added",
                      description: `${count} PDF file selected.`,
                    })
                  )
                }
                hasFiles={files.length > 0}
                label="Upload PDF file"
                sublabel="Select a PDF to sign"
              />

              {file && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 bg-secondary/30 rounded-md border border-border">
                    <span className="text-sm truncate max-w-md">{file.name}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => removeFile(0)}
                    >
                      Remove
                    </Button>
                  </div>

                  <div>
                    <h3 className="font-semibold mb-3 text-sm">Step 1: Create Your Signature</h3>
                    <SignaturePad
                      onSignatureSave={(sig) => {
                        setCurrentSignature(sig);
                        toast({
                          title: "Signature saved",
                          description: "Now click on the preview to place your signature.",
                        });
                      }}
                      initialSignature={currentSignature}
                    />
                  </div>

                  {currentSignature && (
                    <div>
                      <h3 className="font-semibold mb-3 text-sm">Step 2: Click to Place Signature</h3>
                      <div
                        className="border-2 rounded-lg p-4 bg-muted cursor-crosshair relative min-h-[200px] md:min-h-[300px]"
                        onClick={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const x = e.clientX - rect.left;
                          const y = e.clientY - rect.top;
                          setSignaturePositions([...signaturePositions, { x, y }]);
                          toast({
                            title: "Signature placed",
                            description: "Click 'Sign PDF' to apply.",
                          });
                        }}
                      >
                        <p className="text-center text-sm text-muted-foreground mb-4">
                          Click anywhere to place your signature
                        </p>
                        {signaturePositions.map((pos, idx) => (
                          <img
                            key={idx}
                            src={currentSignature}
                            alt="Signature"
                            className="absolute pointer-events-none"
                            style={{
                              left: `${pos.x}px`,
                              top: `${pos.y}px`,
                              width: "clamp(80px, 25%, 150px)",
                              height: "auto",
                              maxHeight: "50px",
                            }}
                          />
                        ))}
                      </div>

                      {progress && (
                        <p className="text-sm text-muted-foreground flex items-center gap-2 mt-4">
                          <Loader2 className="h-3 w-3 animate-spin" /> {progress}
                        </p>
                      )}

                      {signaturePositions.length > 0 && (
                        <div className="flex gap-2 mt-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSignaturePositions([])}
                          >
                            Clear Positions
                          </Button>
                          <Button
                            size="sm"
                            onClick={handleSign}
                            disabled={processing}
                            className="gap-2"
                          >
                            {processing ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" /> Signing...
                              </>
                            ) : (
                              <>
                                <Pen className="h-4 w-4" /> Sign PDF
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </PdfToolShell>
  );
}
