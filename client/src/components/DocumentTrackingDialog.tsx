import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon, CheckCircle2, Clock, Send } from "lucide-react";
import { useEffect } from "react";
import { format } from "date-fns";
import { useDocumentTracking, useReminders } from "@/hooks/useDocumentTracking";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { canTrackMoreDocuments } from "@/lib/featureGating";
import { TrackingUpgradePrompt } from "@/components/TrackingUpgradePrompt";

interface DocumentTrackingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templateType: string;
  title: string;
  clientName?: string;
  amount?: string;
  documentNumber?: string;
}

export function DocumentTrackingDialog({
  open,
  onOpenChange,
  templateType,
  title,
  clientName = "",
  amount = "",
  documentNumber = "",
}: DocumentTrackingDialogProps) {
  const { createDocument, fetchDocumentsByStatus } = useDocumentTracking();
  const { createReminder } = useReminders();
  const { toast } = useToast();
  const { user } = useAuth();

  const getTemplateBenefits = (type: string): string[] => {
    const benefits: Record<string, string[]> = {
      "invoice": ["Track payment status", "Set payment reminders", "Never miss a follow-up"],
      "quotation": ["Monitor quote responses", "Follow up at the right time", "Close more deals"],
      "proposal": ["Track proposal status", "Get feedback faster", "Improve win rates"],
      "nda": ["Monitor signature status", "Ensure compliance", "Stay organized"],
      "service-agreement": ["Track agreement status", "Manage renewals", "Stay on top of contracts"],
    };
    return benefits[type] || ["Track document status", "Set follow-up reminders", "Stay organized"];
  };

  const [trackingData, setTrackingData] = useState({
    clientName: clientName,
    amount: amount,
    status: "draft" as "draft" | "sent" | "completed",
    dueDate: undefined as Date | undefined,
  });

  // Smart default reminder suggestions based on template type
  const getDefaultReminderDays = (type: string): number => {
    const defaults: Record<string, number> = {
      "invoice": 7,        // Follow up in 7 days for payment
      "quotation": 3,      // Follow up in 3 days for quote response
      "proposal": 5,       // Follow up in 5 days for proposal feedback
      "nda": 7,           // Follow up in 7 days for signature
      "service-agreement": 7, // Follow up in 7 days for agreement
    };
    return defaults[type] || 5;
  };

  const getDefaultReminderMessage = (type: string): string => {
    const messages: Record<string, string> = {
      "invoice": "Follow up on payment status",
      "quotation": "Check if client reviewed the quote",
      "proposal": "Follow up on proposal feedback",
      "nda": "Check if NDA has been signed",
      "service-agreement": "Follow up on agreement signature",
    };
    return messages[type] || "Follow up on this document";
  };

  const [reminderData, setReminderData] = useState({
    enabled: false,
    date: undefined as Date | undefined,
    message: "",
  });

  const [loading, setLoading] = useState(false);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [activeDocumentCount, setActiveDocumentCount] = useState(0);

  // Load active document count on mount
  useEffect(() => {
    const loadCount = async () => {
      const data = await fetchDocumentsByStatus();
      if (data) {
        setActiveDocumentCount(data.active.length + data.overdue.length);
      }
    };
    if (open) {
      loadCount();
    }
  }, [open, fetchDocumentsByStatus]);

  // Set smart default when reminder is enabled
  const handleReminderToggle = () => {
    const newEnabled = !reminderData.enabled;
    if (newEnabled && !reminderData.date) {
      // Set default date based on template type
      const defaultDays = getDefaultReminderDays(templateType);
      const defaultDate = new Date();
      defaultDate.setDate(defaultDate.getDate() + defaultDays);
      
      setReminderData({
        enabled: newEnabled,
        date: defaultDate,
        message: getDefaultReminderMessage(templateType),
      });
    } else {
      setReminderData({ ...reminderData, enabled: newEnabled });
    }
  };

  const handleSave = async () => {
    // Check if user can track more documents
    if (!canTrackMoreDocuments(user, activeDocumentCount)) {
      setShowUpgradePrompt(true);
      return;
    }

    setLoading(true);

    try {
      // Create tracked document
      const document = await createDocument({
        templateType,
        title,
        clientName: trackingData.clientName || undefined,
        amount: trackingData.amount || undefined,
        status: trackingData.status,
        dueDate: trackingData.dueDate?.toISOString(),
        metadata: documentNumber ? { documentNumber } : undefined,
      });

      if (!document) {
        throw new Error("Failed to create tracked document");
      }

      // Create reminder if enabled
      if (reminderData.enabled && reminderData.date) {
        await createReminder({
          documentId: document.id,
          reminderDate: reminderData.date.toISOString(),
          message: reminderData.message || undefined,
        });
      }

      toast({
        title: "Document tracked!",
        description: "Your document has been added to tracking.",
      });

      onOpenChange(false);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to track document. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = () => {
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">Track This Document</DialogTitle>
          <DialogDescription className="space-y-3">
            <p>Add this document to your tracking system to manage follow-ups and status updates.</p>
            <div className="bg-primary/5 border border-primary/20 rounded-lg p-3 mt-3">
              <p className="text-sm font-medium text-primary mb-2">Why track this document?</p>
              <ul className="space-y-1">
                {getTemplateBenefits(templateType).map((benefit, index) => (
                  <li key={index} className="text-xs text-muted-foreground flex items-center gap-2">
                    <CheckCircle2 className="h-3 w-3 text-green-600 flex-shrink-0" />
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Document Info */}
          <div className="space-y-4">
            <div>
              <Label htmlFor="title">Document Title</Label>
              <Input id="title" value={title} disabled className="bg-muted" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="clientName">Client Name (Optional)</Label>
                <Input
                  id="clientName"
                  placeholder="Enter client name"
                  value={trackingData.clientName}
                  onChange={(e) =>
                    setTrackingData({ ...trackingData, clientName: e.target.value })
                  }
                />
              </div>

              <div>
                <Label htmlFor="amount">Amount (Optional)</Label>
                <Input
                  id="amount"
                  placeholder="e.g., $5,000"
                  value={trackingData.amount}
                  onChange={(e) =>
                    setTrackingData({ ...trackingData, amount: e.target.value })
                  }
                />
              </div>
            </div>
          </div>

          {/* Status */}
          <div>
            <Label htmlFor="status">Current Status</Label>
            <Select
              value={trackingData.status}
              onValueChange={(value: "draft" | "sent" | "completed") =>
                setTrackingData({ ...trackingData, status: value })
              }
            >
              <SelectTrigger id="status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="draft">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4" />
                    <span>Draft</span>
                  </div>
                </SelectItem>
                <SelectItem value="sent">
                  <div className="flex items-center gap-2">
                    <Send className="h-4 w-4" />
                    <span>Sent</span>
                  </div>
                </SelectItem>
                <SelectItem value="completed">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Completed</span>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Due Date */}
          <div>
            <Label>Due Date (Optional)</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-start text-left font-normal"
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {trackingData.dueDate ? (
                    format(trackingData.dueDate, "PPP")
                  ) : (
                    <span>Pick a date</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={trackingData.dueDate}
                  onSelect={(date) =>
                    setTrackingData({ ...trackingData, dueDate: date })
                  }
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Reminder Section */}
          <div className="border-t pt-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <Label htmlFor="reminder-toggle">Set a Follow-up Reminder</Label>
                {!reminderData.enabled && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Suggested: {getDefaultReminderDays(templateType)} days
                  </p>
                )}
              </div>
              <Button
                variant={reminderData.enabled ? "default" : "outline"}
                size="sm"
                onClick={handleReminderToggle}
              >
                {reminderData.enabled ? "Enabled" : "Disabled"}
              </Button>
            </div>

            {reminderData.enabled && (
              <div className="space-y-4 pl-4 border-l-2 border-primary/20">
                <div>
                  <Label>Reminder Date</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {reminderData.date ? (
                          format(reminderData.date, "PPP")
                        ) : (
                          <span>Pick a date</span>
                        )}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={reminderData.date}
                        onSelect={(date) =>
                          setReminderData({ ...reminderData, date })
                        }
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>

                <div>
                  <Label htmlFor="reminder-message">Reminder Message (Optional)</Label>
                  <Textarea
                    id="reminder-message"
                    placeholder="e.g., Follow up on proposal approval"
                    value={reminderData.message}
                    onChange={(e) =>
                      setReminderData({ ...reminderData, message: e.target.value })
                    }
                    rows={3}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={handleSkip} disabled={loading}>
            Skip for Now
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? "Saving..." : "Track Document"}
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Tracking Upgrade Prompt */}
      <TrackingUpgradePrompt
        open={showUpgradePrompt}
        onOpenChange={setShowUpgradePrompt}
        reason="documents"
        currentCount={activeDocumentCount}
        limit={10}
      />
    </Dialog>
  );
}
