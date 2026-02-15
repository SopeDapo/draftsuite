import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Upload, FilePlus, Scissors, Stamp, X, File as FileIcon, Loader2, Download } from "lucide-react";
import { useState, useRef } from "react";
import { useToast } from "@/hooks/use-toast";
import { PDFDocument } from "pdf-lib";

export default function PdfToolkit() {
  const [files, setFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [processedFileUrl, setProcessedFileUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("merge");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      setFiles((prev) => [...prev, ...newFiles]);
      toast({
        title: "Files added",
        description: `${newFiles.length} file(s) added to queue.`,
      });
    }
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      toast({
        title: "Not enough files",
        description: "Please upload at least 2 PDF files to merge.",
        variant: "destructive"
      });
      return;
    }

    setProcessing(true);
    setProcessedFileUrl(null);

    try {
      const mergedPdf = await PDFDocument.create();

      for (const file of files) {
        const fileBuffer = await file.arrayBuffer();
        const pdf = await PDFDocument.load(fileBuffer);
        const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
        copiedPages.forEach((page) => mergedPdf.addPage(page));
      }

      const pdfBytes = await mergedPdf.save();
      const blob = new Blob([pdfBytes], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      setProcessedFileUrl(url);

      toast({
        title: "Success!",
        description: "PDFs merged successfully.",
      });
    } catch (error) {
      console.error("Merge error:", error);
      toast({
        title: "Error",
        description: "Failed to merge PDFs. Please try again.",
        variant: "destructive"
      });
    } finally {
      setProcessing(false);
    }
  };

  // Mock function for other tools
  const handleSimulateProcess = () => {
     if (files.length === 0) {
      toast({
        title: "No files",
        description: "Please upload a PDF file.",
        variant: "destructive"
      });
      return;
    }
    setProcessing(true);
    setTimeout(() => {
      setProcessing(false);
      setProcessedFileUrl("#"); // Mock URL
      toast({
        title: "Success!",
        description: "File processed successfully (Demo Mode).",
      });
    }, 2000);
  };

  const reset = () => {
    setFiles([]);
    setProcessedFileUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      <main className="flex-1 container mx-auto px-4 py-12">
        <div className="text-center mb-12">
          <h1 className="text-3xl md:text-5xl font-serif font-bold text-primary mb-4">PDF Toolkit</h1>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
            Securely process your PDF documents directly in your browser. <br/>
            Files are never uploaded to our servers.
          </p>
        </div>

        <div className="max-w-4xl mx-auto">
          <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); reset(); }} className="w-full">
            <div className="flex justify-center mb-8">
              <TabsList className="bg-secondary/50 p-1">
                <TabsTrigger value="merge" className="px-6 py-2 gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <FilePlus className="h-4 w-4" /> Merge
                </TabsTrigger>
                <TabsTrigger value="split" className="px-6 py-2 gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <Scissors className="h-4 w-4" /> Split
                </TabsTrigger>
                <TabsTrigger value="watermark" className="px-6 py-2 gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm">
                  <Stamp className="h-4 w-4" /> Watermark
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="bg-white border rounded-xl shadow-sm p-8 min-h-[400px]">
              {processedFileUrl ? (
                <div className="flex flex-col items-center justify-center py-12 space-y-6 animate-in fade-in zoom-in-95 duration-300">
                  <div className="h-20 w-20 bg-green-100 text-green-600 rounded-full flex items-center justify-center">
                    <Download className="h-10 w-10" />
                  </div>
                  <h2 className="text-2xl font-bold text-primary">Your file is ready!</h2>
                  <div className="flex gap-4">
                    <a href={processedFileUrl} download={`processed-document.pdf`}>
                      <Button size="lg" className="gap-2">
                        <Download className="h-4 w-4" /> Download PDF
                      </Button>
                    </a>
                    <Button variant="outline" size="lg" onClick={reset}>
                      Process Another
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div 
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-lg p-10 text-center cursor-pointer transition-colors ${files.length > 0 ? 'border-primary/20 bg-primary/5' : 'border-border hover:bg-secondary/30'}`}
                  >
                    <input 
                      type="file" 
                      ref={fileInputRef} 
                      onChange={handleFileChange} 
                      className="hidden" 
                      accept=".pdf" 
                      multiple={activeTab === 'merge'} 
                    />
                    <div className="mx-auto h-12 w-12 text-muted-foreground bg-secondary rounded-full flex items-center justify-center mb-4">
                      <Upload className="h-6 w-6" />
                    </div>
                    <h3 className="text-lg font-medium text-primary mb-1">
                      {files.length > 0 ? "Add more files" : "Upload PDF files"}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Drag and drop or click to select
                    </p>
                  </div>

                  {files.length > 0 && (
                    <div className="mt-8 space-y-4">
                      <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">Selected Files</h4>
                      <div className="space-y-2">
                        {files.map((file, index) => (
                          <div key={index} className="flex items-center justify-between p-3 bg-secondary/30 rounded-md border border-border">
                            <div className="flex items-center space-x-3 overflow-hidden">
                              <FileIcon className="h-4 w-4 text-primary flex-shrink-0" />
                              <span className="text-sm truncate max-w-[200px] md:max-w-md">{file.name}</span>
                              <span className="text-xs text-muted-foreground">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                            </div>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => removeFile(index)}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>

                      <div className="pt-6 flex justify-end">
                        <Button size="lg" onClick={activeTab === 'merge' ? handleMerge : handleSimulateProcess} disabled={processing} className="min-w-[150px]">
                          {processing ? (
                            <>
                              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...
                            </>
                          ) : (
                            <>
                              {activeTab === 'merge' ? 'Merge PDFs' : activeTab === 'split' ? 'Split PDF' : 'Add Watermark'}
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </Tabs>

          <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6">
            <FeatureInfo 
              icon={<ShieldIcon className="h-5 w-5 text-primary" />} 
              title="100% Secure" 
              desc="Files are processed locally in your browser." 
            />
            <FeatureInfo 
              icon={<ZapIcon className="h-5 w-5 text-primary" />} 
              title="Lightning Fast" 
              desc="No upload wait times. Instant processing." 
            />
            <FeatureInfo 
              icon={<CheckIcon className="h-5 w-5 text-primary" />} 
              title="High Quality" 
              desc="Preserves original formatting and metadata." 
            />
          </div>
        </div>
      </main>
      
      <Footer />
    </div>
  );
}

function FeatureInfo({ icon, title, desc }: { icon: React.ReactNode, title: string, desc: string }) {
  return (
    <div className="flex flex-col items-center text-center p-6 bg-secondary/20 rounded-lg border border-border/50">
      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center mb-4">
        {icon}
      </div>
      <h3 className="font-semibold mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground">{desc}</p>
    </div>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/></svg>
  );
}

function ZapIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polyline points="20 6 9 17 4 12"/></svg>
  );
}
