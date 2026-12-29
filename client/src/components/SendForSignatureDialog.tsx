import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Send, Copy, Check } from "lucide-react";

interface SendForSignatureDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentId: string;
  documentTitle: string;
  documentData: string; // Base64 PDF
}

export function SendForSignatureDialog({
  open,
  onOpenChange,
  documentId,
  documentTitle,
  documentData,
}: SendForSignatureDialogProps) {
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [signingLink, setSigningLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleSend = async () => {
    if (!recipientName.trim() || !recipientEmail.trim()) {
      toast({
        title: "Missing information",
        description: "Please enter recipient name and email.",
        variant: "destructive",
      });
      return;
    }

    // Basic email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(recipientEmail)) {
      toast({
        title: "Invalid email",
        description: "Please enter a valid email address.",
        variant: "destructive",
      });
      return;
    }

    setSending(true);
    try {
      const response = await fetch("/api/signature-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          documentId,
          recipientName,
          recipientEmail,
          documentData,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create signature request");
      }

      const data = await response.json();
      const link = `${window.location.origin}/sign/${data.signingToken}`;
      setSigningLink(link);

      toast({
        title: "Signature request sent!",
        description: `${recipientName} can now sign the document using the link.`,
      });
    } catch (error: any) {
      console.error("Error sending signature request:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to send signature request",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  const handleCopyLink = () => {
    if (signingLink) {
      navigator.clipboard.writeText(signingLink);
      setCopied(true);
      toast({
        title: "Link copied!",
        description: "Signing link copied to clipboard.",
      });
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleClose = () => {
    setRecipientName("");
    setRecipientEmail("");
    setSigningLink(null);
    setCopied(false);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Send for Signature</DialogTitle>
          <DialogDescription>
            {signingLink 
              ? "Share this link with the recipient to sign the document."
              : `Send "${documentTitle}" for signature`
            }
          </DialogDescription>
        </DialogHeader>

        {!signingLink ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="recipientName">Recipient Name</Label>
              <Input
                id="recipientName"
                placeholder="John Doe"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="recipientEmail">Recipient Email</Label>
              <Input
                id="recipientEmail"
                type="email"
                placeholder="john@example.com"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
              />
            </div>

            <div className="flex gap-2 pt-4">
              <Button variant="outline" onClick={handleClose} className="flex-1">
                Cancel
              </Button>
              <Button onClick={handleSend} disabled={sending} className="flex-1 gap-2">
                {sending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Send Request
                  </>
                )}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="p-4 bg-secondary/30 rounded-lg border">
              <p className="text-sm font-medium mb-2">Signing Link:</p>
              <p className="text-xs text-muted-foreground break-all">{signingLink}</p>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={handleCopyLink}
                className="flex-1 gap-2"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copy Link
                  </>
                )}
              </Button>
              <Button onClick={handleClose} className="flex-1">
                Done
              </Button>
            </div>

            <p className="text-xs text-muted-foreground text-center">
              The recipient will receive an email with this link.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
