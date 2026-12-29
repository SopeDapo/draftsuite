import { useState, useEffect } from "react";
import { Link } from "wouter";
import { DashboardLayout } from "../components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Bell, BellOff, Calendar, CheckCircle2, Trash2, FileText, Plus, Crown, Mail } from "lucide-react";
import { useReminders, Reminder, useDocumentTracking, TrackedDocument } from "@/hooks/useDocumentTracking";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { canAddMoreReminders, getRemainingReminderSlots, getUserTier } from "@/lib/featureGating";
import { TrackingUpgradePrompt } from "@/components/TrackingUpgradePrompt";
import { SendFollowUpEmailDialog } from "@/components/SendFollowUpEmailDialog";
import { formatDistanceToNow, format, isPast, addDays } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export default function FollowUps() {
  const { reminders, loading, fetchReminders, completeReminder, deleteReminder, createReminder } = useReminders();
  const { getDocument } = useDocumentTracking();
  const { toast } = useToast();

  const [documentsMap, setDocumentsMap] = useState<Record<string, any>>({});
  const [showContinuityDialog, setShowContinuityDialog] = useState(false);
  const [selectedDocumentForFollowUp, setSelectedDocumentForFollowUp] = useState<TrackedDocument | null>(null);
  const [newReminderDate, setNewReminderDate] = useState("");
  const [newReminderMessage, setNewReminderMessage] = useState("");
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [selectedReminderForEmail, setSelectedReminderForEmail] = useState<Reminder | null>(null);
  const { user } = useAuth();

  useEffect(() => {
    loadReminders();
  }, []);

  useEffect(() => {
    // Load document details for each reminder
    const loadDocumentDetails = async () => {
      const docs: Record<string, any> = {};
      for (const reminder of reminders) {
        if (!documentsMap[reminder.documentId]) {
          const doc = await getDocument(reminder.documentId);
          if (doc) {
            docs[reminder.documentId] = doc;
          }
        }
      }
      setDocumentsMap((prev) => ({ ...prev, ...docs }));
    };

    if (reminders.length > 0) {
      loadDocumentDetails();
    }
  }, [reminders]);

  const loadReminders = async () => {
    await fetchReminders();
  };

  const handleComplete = async (id: string, documentId: string) => {
    const success = await completeReminder(id);
    if (success) {
      toast({
        title: "Reminder completed",
        description: "The reminder has been marked as complete.",
      });
      loadReminders();
      
      // Show continuity suggestion
      const document = documentsMap[documentId];
      if (document && document.status !== "completed") {
        setSelectedDocumentForFollowUp(document);
        setNewReminderDate(format(addDays(new Date(), 3), "yyyy-MM-dd"));
        setNewReminderMessage(`Follow up on ${document.title}`);
        setShowContinuityDialog(true);
      }
    } else {
      toast({
        title: "Error",
        description: "Failed to complete reminder.",
        variant: "destructive",
      });
    }
  };

  const handleCreateFollowUp = async () => {
    if (!selectedDocumentForFollowUp || !newReminderDate) return;

    // Check if user can add more reminders
    const activeRemindersCount = pendingReminders.length;
    if (!canAddMoreReminders(user, activeRemindersCount)) {
      setShowContinuityDialog(false);
      setShowUpgradePrompt(true);
      return;
    }

    const result = await createReminder({
      documentId: selectedDocumentForFollowUp.id,
      reminderDate: new Date(newReminderDate).toISOString(),
      message: newReminderMessage,
    });

    if (result) {
      toast({
        title: "Follow-up created",
        description: "A new reminder has been set.",
      });
      setShowContinuityDialog(false);
      loadReminders();
    } else {
      toast({
        title: "Error",
        description: "Failed to create follow-up.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this reminder?")) {
      const success = await deleteReminder(id);
      if (success) {
        toast({
          title: "Reminder deleted",
          description: "The reminder has been removed.",
        });
        loadReminders();
      } else {
        toast({
          title: "Error",
          description: "Failed to delete reminder.",
          variant: "destructive",
        });
      }
    }
  };

  const pendingReminders = reminders.filter(r => !r.isCompleted);
  const completedReminders = reminders.filter(r => r.isCompleted);
  const overdueReminders = pendingReminders.filter(r => isPast(new Date(r.reminderDate)));
  const upcomingReminders = pendingReminders.filter(r => !isPast(new Date(r.reminderDate)));

  // Calculate limits for free users
  const activeRemindersCount = pendingReminders.length;
  const remainingSlots = getRemainingReminderSlots(user, activeRemindersCount);
  const tier = getUserTier(user);
  const isFreeTier = tier === "free";

  const ReminderCard = ({ reminder }: { reminder: Reminder }) => {
    const document = documentsMap[reminder.documentId];
    const isOverdue = isPast(new Date(reminder.reminderDate)) && !reminder.isCompleted;
    const reminderDate = new Date(reminder.reminderDate);

    return (
      <Card className={`hover:border-primary/30 transition-colors ${isOverdue ? 'border-red-500/30' : ''}`}>
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 space-y-3">
              {/* Document Info */}
              <div className="flex items-start gap-3">
                <div className={`h-10 w-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  isOverdue ? 'bg-red-500/10' : 'bg-primary/10'
                }`}>
                  <Bell className={`h-5 w-5 ${isOverdue ? 'text-red-600' : 'text-primary'}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="font-medium text-primary truncate">
                    {document?.title || "Loading..."}
                  </h4>
                  {reminder.message && (
                    <p className="text-sm text-muted-foreground mt-1">{reminder.message}</p>
                  )}
                </div>
              </div>

              {/* Reminder Details */}
              <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  <span>
                    {isOverdue ? "Overdue by " : "Due "}
                    {formatDistanceToNow(reminderDate, { addSuffix: true })}
                  </span>
                </div>
                {document && (
                  <div className="flex items-center gap-1">
                    <FileText className="h-3 w-3" />
                    <span>{document.templateType}</span>
                  </div>
                )}
              </div>

              {/* Status Badge */}
              {reminder.isCompleted && (
                <Badge className="bg-green-500/10 text-green-700 dark:text-green-300">
                  <CheckCircle2 className="h-3 w-3 mr-1" />
                  Completed {formatDistanceToNow(new Date(reminder.completedAt!), { addSuffix: true })}
                </Badge>
              )}
              {reminder.sentAt && !reminder.isCompleted && (
                <Badge className="bg-blue-500/10 text-blue-700 dark:text-blue-300">
                  <Mail className="h-3 w-3 mr-1" />
                  Sent {formatDistanceToNow(new Date(reminder.sentAt), { addSuffix: true })}
                </Badge>
              )}
              {isOverdue && (
                <Badge className="bg-red-500/10 text-red-700 dark:text-red-300">
                  Overdue
                </Badge>
              )}
            </div>

            {/* Actions */}
            <div className="flex gap-2">
              {!reminder.isCompleted && isOverdue && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSelectedReminderForEmail(reminder);
                    setShowEmailDialog(true);
                  }}
                  className="border-blue-500/30 text-blue-600 hover:bg-blue-500/10"
                >
                  <Mail className="h-4 w-4 mr-1" />
                  Send Email
                </Button>
              )}
              {!reminder.isCompleted && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleComplete(reminder.id, reminder.documentId)}
                >
                  <CheckCircle2 className="h-4 w-4 mr-1" />
                  Complete
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                onClick={() => handleDelete(reminder.id)}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary flex items-center gap-3">
              <Bell className="h-8 w-8 text-primary/40" /> Follow-ups
            </h1>
            <p className="text-muted-foreground mt-1 text-sm md:text-base">
              Manage your document reminders and follow-up actions
            </p>
          </div>
        </div>

        {/* Limit Indicator for Free Users */}
        {isFreeTier && remainingSlots !== -1 && (
          <Card className="mb-6 border-amber-500/30 bg-amber-500/5">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-amber-500/10 flex items-center justify-center">
                  <Bell className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
                    {remainingSlots} of 5 reminder slots remaining
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                    Upgrade to Pro for unlimited follow-up reminders
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="border-amber-500 text-amber-700 hover:bg-amber-500/10"
                onClick={() => setShowUpgradePrompt(true)}
              >
                Upgrade
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Overdue</CardTitle>
              <Bell className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{overdueReminders.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Upcoming</CardTitle>
              <Calendar className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{upcomingReminders.length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Completed</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{completedReminders.length}</div>
            </CardContent>
          </Card>
        </div>

        {/* Reminders List */}
        <div className="space-y-8">
          {/* Overdue Reminders */}
          {overdueReminders.length > 0 && (
            <div>
              <h2 className="text-xl font-serif font-bold text-red-600 mb-4 flex items-center gap-2">
                <Bell className="h-5 w-5" />
                Overdue ({overdueReminders.length})
              </h2>
              <div className="space-y-4">
                {overdueReminders.map((reminder) => (
                  <ReminderCard key={reminder.id} reminder={reminder} />
                ))}
              </div>
            </div>
          )}

          {/* Upcoming Reminders */}
          {upcomingReminders.length > 0 && (
            <div>
              <h2 className="text-xl font-serif font-bold text-primary mb-4 flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Upcoming ({upcomingReminders.length})
              </h2>
              <div className="space-y-4">
                {upcomingReminders.map((reminder) => (
                  <ReminderCard key={reminder.id} reminder={reminder} />
                ))}
              </div>
            </div>
          )}

          {/* Completed Reminders */}
          {completedReminders.length > 0 && (
            <div>
              <h2 className="text-xl font-serif font-bold text-green-600 mb-4 flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5" />
                Completed ({completedReminders.length})
              </h2>
              <div className="space-y-4">
                {completedReminders.map((reminder) => (
                  <ReminderCard key={reminder.id} reminder={reminder} />
                ))}
              </div>
            </div>
          )}

          {/* Empty State */}
          {loading ? (
            <Card>
              <CardContent className="py-12 flex flex-col items-center">
                <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mb-4"></div>
                <p className="text-muted-foreground">Loading reminders...</p>
              </CardContent>
            </Card>
          ) : reminders.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="py-12 flex flex-col items-center text-center">
                <BellOff className="h-12 w-12 text-muted-foreground/20 mb-4" />
                <h3 className="font-medium text-lg mb-2">No reminders yet</h3>
                <p className="text-sm text-muted-foreground max-w-md mb-4">
                  Stay on top of your business by setting follow-up reminders on your tracked documents
                </p>
                <Link href="/documents">
                  <Button className="gap-2">
                    <FileText className="h-4 w-4" />
                    View Documents
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      {/* Create Reminder Dialog */}
      <Dialog open={showContinuityDialog} onOpenChange={setShowContinuityDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Another Follow-up?</DialogTitle>
            <DialogDescription>
              Would you like to set another reminder for "{selectedDocumentForFollowUp?.title}"?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="reminder-date">Reminder Date</Label>
              <Input
                id="reminder-date"
                type="date"
                value={newReminderDate}
                onChange={(e) => setNewReminderDate(e.target.value)}
                min={format(new Date(), "yyyy-MM-dd")}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reminder-message">Message (Optional)</Label>
              <Textarea
                id="reminder-message"
                placeholder="Add a note for this reminder..."
                value={newReminderMessage}
                onChange={(e) => setNewReminderMessage(e.target.value)}
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowContinuityDialog(false)}>
              Skip
            </Button>
            <Button onClick={handleCreateFollowUp} className="gap-2">
              <Plus className="h-4 w-4" />
              Create Follow-up
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tracking Upgrade Prompt */}
      <TrackingUpgradePrompt
        open={showUpgradePrompt}
        onOpenChange={setShowUpgradePrompt}
        reason="reminders"
        currentCount={activeRemindersCount}
        limit={5}
      />

      {/* Send Follow-up Email Dialog */}
      <SendFollowUpEmailDialog
        open={showEmailDialog}
        onOpenChange={setShowEmailDialog}
        document={selectedReminderForEmail ? documentsMap[selectedReminderForEmail.documentId] : null}
        reminderMessage={selectedReminderForEmail?.message || undefined}
        reminderId={selectedReminderForEmail?.id}
      />
    </DashboardLayout>
  );
}
