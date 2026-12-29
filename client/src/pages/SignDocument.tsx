import { useState, useEffect } from "react";
import { useRoute } from "wouter";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SignaturePad } from "@/components/SignaturePad";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle, FileText, Pen } from "lucide-react";
import { PDFDocument } from "pdf-lib";

export default function SignDocument() {
  const [, params] = useRoute("/sign/:token");
  const token = params?.token;
  
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [recipientName, setRecipientName] = useState("");
  const [documentTitle, setDocumentTitle] = useState("");
  const [documentData, setDocumentData] = useState<string | null>(null);
  const [signature, setSignature] = useState<string | null>(null);
  
  const { toast } = useToast();

  useEffect(() => {
    if (token) {
      fetchSignatureRequest();
    }
  }, [token]);

  const fetchSignatureRequest = async () => {
    try {
      const response = await fetch(`/api/signature-requests/${token}`);
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to load signature request");
      }

      const data = await response.json();
      setRecipientName(data.recipientName);
      setDocumentTitle(data.documentTitle);
      setDocumentData(data.documentData);
      setLoading(false);
    } catch (error: any) {
      console.error("Error fetching signature request:", error);
      setError(error.message || "Failed to load signature request");
      setLoading(false);
    }
  };

  const handleSignDocument = async () => {
    if (!signature) {
      toast({
        title: "No signature",
        description: "Please create your signature first.",
        variant: "destructive",
      });
      return;
    }

    if (!documentData) {
      toast({
        title: "Error",
        description: "Document data not available.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    try {
      // Embed signature into PDF
      const pdfDoc = await PDFDocument.load(documentData);
      const signatureImage = await pdfDoc.embedPng(signature);
      
      // Add signature to last page (bottom right)
      const pages = pdfDoc.getPages();
      const lastPage = pages[pages.length - 1];
      const { width, height } = lastPage.getSize();
      
      lastPage.drawImage(signatureImage, {
        x: width - 200,
        y: 50,
        width: 150,
        height: 50,
      });

      // Add signature metadata
      const now = new Date();
      lastPage.drawText(`Signed by: ${recipientName}`, {
        x: width - 200,
        y: 35,
        size: 8,
      });
      lastPage.drawText(`Date: ${now.toLocaleDateString()}`, {
        x: width - 200,
        y: 25,
        size: 8,
      });

      const signedPdfBytes = await pdfDoc.save();
      const signedPdfBase64 = `data:application/pdf;base64,${btoa(
        String.fromCharCode(...Array.from(new Uint8Array(signedPdfBytes)))
      )}`;

      // Submit signature
      const response = await fetch(`/api/signature-requests/${token}/sign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signatureData: signature,
          signedDocumentData: signedPdfBase64,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to submit signature");
      }

      setCompleted(true);
      toast({
        title: "Success!",
        description: "Document signed successfully.",
      });
    } catch (error: any) {
      console.error("Error signing document:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to sign document",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
            <p className="text-muted-foreground">Loading signature request...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-4">
          <Card className="max-w-md w-full">
            <CardHeader>
              <CardTitle className="text-destructive">Error</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">{error}</p>
              <p className="text-sm text-muted-foreground mt-4">
                This link may be invalid or expired. Please contact the sender for a new link.
              </p>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  if (completed) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-4">
          <Card className="max-w-md w-full">
            <CardContent className="pt-6">
              <div className="text-center space-y-4">
                <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle className="h-8 w-8 text-green-600" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-primary mb-2">Document Signed!</h2>
                  <p className="text-muted-foreground">
                    Thank you, {recipientName}. Your signature has been recorded.
                  </p>
                </div>
                <div className="pt-4 text-sm text-muted-foreground">
                  <p>The document owner has been notified.</p>
                  <p className="mt-2">You can now close this page.</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <main className="flex-1 container mx-auto px-4 py-12 max-w-4xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-4xl font-serif font-bold text-primary mb-2">
            Sign Document
          </h1>
          <p className="text-muted-foreground">
            You've been asked to sign: <span className="font-medium">{documentTitle}</span>
          </p>
        </div>

        <div className="space-y-6">
          {/* Document Preview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <FileText className="h-5 w-5" />
                Document Preview
              </CardTitle>
            </CardHeader>
            <CardContent>
              {documentData && (
                <iframe
                  src={documentData}
                  className="w-full h-96 border rounded-lg"
                  title="Document Preview"
                />
              )}
              <p className="text-sm text-muted-foreground mt-4">
                Please review the document before signing.
              </p>
            </CardContent>
          </Card>

          {/* Signature Section */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Pen className="h-5 w-5" />
                Your Signature
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-4">
                <p className="text-sm text-muted-foreground mb-2">
                  Signing as: <span className="font-medium text-foreground">{recipientName}</span>
                </p>
              </div>
              
              <SignaturePad
                onSignatureSave={(sig) => {
                  setSignature(sig);
                  toast({
                    title: "Signature saved",
                    description: "You can now sign the document.",
                  });
                }}
                initialSignature={signature}
              />

              <div className="mt-6 flex gap-3">
                <Button
                  onClick={handleSignDocument}
                  disabled={!signature || submitting}
                  className="flex-1 gap-2"
                  size="lg"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Signing Document...
                    </>
                  ) : (
                    <>
                      <Pen className="h-4 w-4" />
                      Sign Document
                    </>
                  )}
                </Button>
              </div>

              <p className="text-xs text-muted-foreground text-center mt-4">
                This legacy test flow is not available as a production e-signature service.
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
}
