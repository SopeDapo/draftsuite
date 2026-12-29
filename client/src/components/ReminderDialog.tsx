import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, Mail, AlertCircle, Clock } from "lucide-react";
import { format, isBefore, startOfDay } from "date-fns";
import { TrackedDocument } from "@/hooks/useDocumentTracking";
import { useReminders } from "@/hooks/useDocumentTracking";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface ReminderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: TrackedDocument | null;
}

export function ReminderDialog({ open, onOpenChange, document }: ReminderDialogProps) {
  const { createReminder } = useReminders();
  const { toast } = useToast();
  const [reminderDate, setReminderDate] = useState<Date | undefined>(undefined);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [sendEmail, setSendEmail] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState("");

  const handleSave = async () => {
    if (!document || !reminderDate) {
      toast({
        title: "Error",
        description: "Please select a reminder date.",
        variant: "destructive",
      });
      return;
    }

    // Validate that reminder date is not in the past
    const today = startOfDay(new Date());
    if (isBefore(startOfDay(reminderDate), today)) {
      toast({
        title: "Invalid Date",
        description: "Reminder date cannot be in the past. Please select today or a future date.",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const newReminder = await createReminder({
        documentId: document.id,
        reminderDate: reminderDate.toISOString(),
        message: message || undefined,
      });

      // Send email if requested
      if (sendEmail && recipientEmail) {
        try {
          const response = await fetch("/api/email/send-reminder", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              recipientEmail,
              message,
              documentTitle: document.title,
              reminderDate: reminderDate.toISOString(),
              reminderId: newReminder?.id,
            }),
          });

          if (response.ok) {
            toast({
              title: "Reminder set with email!",
              description: `Reminder email sent to ${recipientEmail}`,
            });
          }
        } catch (error) {
          console.error("Failed to send reminder email:", error);
        }
      } else {
        toast({
          title: "Reminder set!",
          description: `You'll be reminded on ${format(reminderDate, "PPP")}.`,
        });
      }

      onOpenChange(false);
      setReminderDate(undefined);
      setMessage("");
      setSendEmail(false);
      setRecipientEmail("");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to set reminder. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Set Follow-up Reminder</DialogTitle>
          <DialogDescription>
            {document && `Set a reminder for "${document.title}"`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="reminder-date" className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Reminder Date
            </Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="reminder-date"
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !reminderDate && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {reminderDate ? format(reminderDate, "PPP") : <span>Pick a date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={reminderDate}
                  onSelect={setReminderDate}
                  disabled={(date) => isBefore(startOfDay(date), startOfDay(new Date()))}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            <p className="text-xs text-muted-foreground flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              Select when you want to be reminded about this document
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="message" className="text-sm font-medium">
              Reminder Message <span className="text-muted-foreground font-normal">(Optional)</span>
            </Label>
            <Textarea
              id="message"
              placeholder="e.g., Follow up on proposal approval"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              className="resize-none"
            />
            <p className="text-xs text-muted-foreground">
              Add a custom note to help you remember what to follow up on
            </p>
          </div>

          <div className="border-t pt-4 space-y-3">
            <div className="flex items-start space-x-3">
              <Checkbox
                id="send-email"
                checked={sendEmail}
                onCheckedChange={(checked) => setSendEmail(checked as boolean)}
                className="mt-1"
              />
              <div className="flex-1">
                <Label htmlFor="send-email" className="text-sm font-medium cursor-pointer flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary" />
                  Send email notification to client
                </Label>
                <p className="text-xs text-muted-foreground mt-1">
                  Optionally notify your client about this follow-up
                </p>
              </div>
            </div>

            {sendEmail && (
              <div className="ml-7 space-y-2 animate-in fade-in slide-in-from-top-2">
                <Label htmlFor="recipient-email" className="text-sm font-medium">Client Email Address</Label>
                <Input
                  id="recipient-email"
                  type="email"
                  placeholder="client@example.com"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  className="max-w-md"
                />
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  An email will be sent immediately to notify the client
                </p>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={loading || !reminderDate}>
            {loading ? "Setting..." : "Set Reminder"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
