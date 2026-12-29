import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Mail, Send, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { TrackedDocument } from "@/hooks/useDocumentTracking";

interface SendFollowUpEmailDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: TrackedDocument | null;
  reminderMessage?: string;
  reminderId?: string;
}

export function SendFollowUpEmailDialog({
  open,
  onOpenChange,
  document,
  reminderMessage,
  reminderId,
}: SendFollowUpEmailDialogProps) {
  const [recipientEmail, setRecipientEmail] = useState("");
  const [message, setMessage] = useState(reminderMessage || "");
  const [sending, setSending] = useState(false);
  const { toast } = useToast();

  const handleSend = async () => {
    if (!document) return;

    if (!recipientEmail.trim()) {
      toast({
        title: "Email required",
        description: "Please enter a recipient email address.",
        variant: "destructive",
      });
      return;
    }

    if (!recipientEmail.includes("@")) {
      toast({
        title: "Invalid email",
        description: "Please enter a valid email address.",
        variant: "destructive",
      });
      return;
    }

    setSending(true);
    try {
      const response = await fetch("/api/email/send-reminder", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          recipientEmail,
          message,
          documentTitle: document.title,
          reminderDate: new Date().toISOString(),
          reminderId,
        }),
      });

      if (response.ok) {
        toast({
          title: "Follow-up sent",
          description: `Email sent to ${recipientEmail}`,
        });
        setRecipientEmail("");
        setMessage("");
        onOpenChange(false);
      } else {
        toast({
          title: "Failed to send",
          description: "Could not send email. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "An error occurred while sending the email.",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center">
              <Mail className="h-5 w-5 text-blue-600" />
            </div>
            <DialogTitle>Send Follow-up Email</DialogTitle>
          </div>
          <DialogDescription>
            {document && `Send a follow-up email for "${document.title}"`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="recipient-email">Recipient Email *</Label>
            <Input
              id="recipient-email"
              type="email"
              placeholder="client@example.com"
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              disabled={sending}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="message">Message</Label>
            <Textarea
              id="message"
              placeholder="Add your follow-up message..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={5}
              disabled={sending}
            />
          </div>

          <div className="bg-muted p-3 rounded-lg text-sm text-muted-foreground">
            <p className="font-medium mb-1">This email will include:</p>
            <ul className="space-y-1 text-xs">
              <li>• Document title and details</li>
              <li>• Your custom message</li>
              <li>• Professional email template</li>
            </ul>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={sending}
          >
            Cancel
          </Button>
          <Button onClick={handleSend} disabled={sending}>
            {sending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Send Email
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
