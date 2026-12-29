import { useState, useEffect } from "react";
import { Link } from "wouter";
import { DashboardLayout } from "../components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FileText, AlertCircle, CheckCircle2, Clock, Send, Plus, Search, Filter, Copy, Users, Crown, PenLine } from "lucide-react";
import { useDocumentTracking, TrackedDocument } from "@/hooks/useDocumentTracking";
import { useAuth } from "@/hooks/useAuth";
import { canTrackMoreDocuments, canUseClientGrouping, getRemainingDocumentSlots, getUserTier } from "@/lib/featureGating";
import { TrackingUpgradePrompt } from "@/components/TrackingUpgradePrompt";
import { DocumentStatusCard } from "@/components/DocumentStatusCard";
import { ReminderDialog } from "@/components/ReminderDialog";
import { SendForSignatureDialog } from "@/components/SendForSignatureDialog";
import { MarkAsPaidDialog } from "@/components/MarkAsPaidDialog";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function Documents() {
  const { 
    fetchDocumentsByStatus, 
    updateDocument, 
    deleteDocument,
    createDocument
  } = useDocumentTracking();
  const { toast } = useToast();

  const [activeDocuments, setActiveDocuments] = useState<TrackedDocument[]>([]);
  const [completedDocuments, setCompletedDocuments] = useState<TrackedDocument[]>([]);
  const [overdueDocuments, setOverdueDocuments] = useState<TrackedDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedDocument, setSelectedDocument] = useState<TrackedDocument | null>(null);
  const [reminderDialogOpen, setReminderDialogOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"status" | "clients">("status");
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<"documents" | "reminders" | "client-grouping" | "insights">("documents");
  const [sendForSignatureOpen, setSendForSignatureOpen] = useState(false);
  const [documentForSignature, setDocumentForSignature] = useState<TrackedDocument | null>(null);
  const [documentPdfData, setDocumentPdfData] = useState<string | null>(null);
  const [markAsPaidDialogOpen, setMarkAsPaidDialogOpen] = useState(false);
  const [documentToMarkPaid, setDocumentToMarkPaid] = useState<TrackedDocument | null>(null);
  const { user } = useAuth();

  useEffect(() => {
    if (user) {
      loadDocuments();
    }
  }, [user]);

  const loadDocuments = async () => {
    setLoading(true);
    const data = await fetchDocumentsByStatus();
    if (data) {
      setActiveDocuments(data.active);
      setCompletedDocuments(data.completed);
      setOverdueDocuments(data.overdue);
    }
    setLoading(false);
  };

  const handleStatusChange = async (id: string, status: TrackedDocument["status"]) => {
    const result = await updateDocument(id, { status });
    if (result) {
      toast({
        title: "Status updated",
        description: `Document marked as ${status}.`,
      });
      loadDocuments();
    } else {
      toast({
        title: "Error",
        description: "Failed to update status.",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("Are you sure you want to delete this document?")) {
      const success = await deleteDocument(id);
      if (success) {
        toast({
          title: "Document deleted",
          description: "The document has been removed from tracking.",
        });
        loadDocuments();
      } else {
        toast({
          title: "Error",
          description: "Failed to delete document.",
          variant: "destructive",
        });
      }
    }
  };

  const handleSetReminder = (document: TrackedDocument) => {
    setSelectedDocument(document);
    setReminderDialogOpen(true);
  };

  const handleSendForSignature = async (document: TrackedDocument) => {
    // Check if user is Pro (signature requests are Pro-only)
    const tier = getUserTier(user);
    if (tier !== "pro") {
      toast({
        title: "Pro Feature",
        description: "Send for Signature is a Pro feature. Upgrade to send documents for electronic signature.",
        variant: "destructive",
      });
      return;
    }

    // Note: PDF data should be stored in document metadata when created from generator
    // If metadata contains pdfData, use it; otherwise, user needs to regenerate from generator
    setDocumentForSignature(document);
    const metadata = document.metadata ? JSON.parse(document.metadata) : {};
    const pdfData = metadata.pdfData || null;
    setDocumentPdfData(pdfData);
    setSendForSignatureOpen(true);
  };

  const handleDuplicate = async (document: TrackedDocument) => {
    // Check if user can track more documents
    const activeCount = activeDocuments.length + overdueDocuments.length;
    if (!canTrackMoreDocuments(user, activeCount)) {
      setUpgradeReason("documents");
      setShowUpgradePrompt(true);
      return;
    }

    const response = await fetch(`/api/documents/${document.id}/duplicate`, { method: "POST", credentials: "include" });
    const result = response.ok ? await response.json() : null;

    if (result) {
      toast({
        title: "Document duplicated",
        description: "A copy has been created as a draft.",
      });
      loadDocuments();
    } else {
      toast({
        title: "Error",
        description: "Failed to duplicate document.",
        variant: "destructive",
      });
    }
  };

  const handleMarkAsPaid = (document: TrackedDocument) => {
    setDocumentToMarkPaid(document);
    setMarkAsPaidDialogOpen(true);
  };

  const handleMarkAsPaidSubmit = async (paymentData: {
    paymentMethod: string;
    paymentReference: string;
    paymentNotes: string;
    paidAt: string;
  }) => {
    if (!documentToMarkPaid) return;

    const response = await fetch(`/api/billing/invoices/${documentToMarkPaid.id}/pay`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(paymentData) });
    const result = response.ok ? await response.json() : null;

    if (result) {
      toast({
        title: "Invoice marked as paid",
        description: `Payment recorded with reference: ${paymentData.paymentReference}`,
      });
      loadDocuments();
    } else {
      toast({
        title: "Error",
        description: "Failed to mark invoice as paid.",
        variant: "destructive",
      });
    }
  };

  const handleConvertToInvoice = async (document: TrackedDocument) => {
    const response = await fetch(`/api/billing/quotations/${document.id}/convert`, { method: "POST", credentials: "include" });
    const body = await response.json().catch(() => ({}));
    if (response.ok) { toast({ title: "Invoice created", description: `${body.title} was created without changing the quotation.` }); await loadDocuments(); window.location.href = body.templateType === "receipt" ? `/billing/receipts/${body.id}` : body.templateType === "quotation" ? `/billing/quotations/${body.id}` : `/billing/invoices/${body.id}`; }
    else toast({ title: "Conversion unavailable", description: body.error || "Could not convert quotation.", variant: "destructive" });
  };

  const handleGenerateReceipt = async (document: TrackedDocument) => {
    const response = await fetch(`/api/billing/invoices/${document.id}/receipt`, { method: "POST", credentials: "include" });
    const body = await response.json().catch(() => ({}));
    if (response.ok) { toast({ title: "Receipt generated", description: body.title }); await loadDocuments(); window.location.href = body.templateType === "receipt" ? `/billing/receipts/${body.id}` : body.templateType === "quotation" ? `/billing/quotations/${body.id}` : `/billing/invoices/${body.id}`; }
    else toast({ title: "Receipt unavailable", description: body.error || "Could not generate receipt.", variant: "destructive" });
  };

  // Filter and search documents
  const filterDocuments = (docs: TrackedDocument[]) => {
    return docs.filter(doc => {
      // Search filter
      const matchesSearch = searchQuery === "" || 
        doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (doc.clientName && doc.clientName.toLowerCase().includes(searchQuery.toLowerCase()));
      
      // Type filter
      const matchesType = filterType === "all" || doc.templateType === filterType;
      
      // Status filter (for "all" view)
      const matchesStatus = filterStatus === "all" || doc.status === filterStatus;
      
      return matchesSearch && matchesType && matchesStatus;
    });
  };

  const filteredActiveDocuments = filterDocuments(activeDocuments);
  const filteredOverdueDocuments = filterDocuments(overdueDocuments);
  const filteredCompletedDocuments = filterDocuments(completedDocuments);

  // Calculate limits for free users
  const activeCount = activeDocuments.length + overdueDocuments.length;
  const remainingSlots = getRemainingDocumentSlots(user, activeCount);
  const tier = getUserTier(user);
  const isFreeTier = tier === "free";

  // Group documents by client
  const groupByClient = () => {
    const allDocs = [...activeDocuments, ...overdueDocuments, ...completedDocuments];
    const filtered = filterDocuments(allDocs);
    
    const grouped = filtered.reduce((acc, doc) => {
      const clientName = doc.clientName || "No Client";
      if (!acc[clientName]) {
        acc[clientName] = [];
      }
      acc[clientName].push(doc);
      return acc;
    }, {} as Record<string, TrackedDocument[]>);

    // Sort clients alphabetically, but "No Client" at the end
    return Object.entries(grouped).sort(([a], [b]) => {
      if (a === "No Client") return 1;
      if (b === "No Client") return -1;
      return a.localeCompare(b);
    });
  };

  const clientGroups = groupByClient();

  const StatCard = ({ 
    title, 
    count, 
    icon: Icon, 
    color 
  }: { 
    title: string; 
    count: number; 
    icon: any; 
    color: string;
  }) => (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <Icon className={`h-4 w-4 ${color}`} />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{count}</div>
      </CardContent>
    </Card>
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary flex items-center gap-3">
              <FileText className="h-8 w-8 text-primary/40" /> Documents
            </h1>
            <p className="text-muted-foreground mt-1 text-sm md:text-base">
              Track and manage your business documents
            </p>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="mb-6 space-y-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by client name or document title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="w-full md:w-[200px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Document Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="invoice">Invoice</SelectItem>
                <SelectItem value="proposal">Proposal</SelectItem>
                <SelectItem value="quotation">Quotation</SelectItem>
                <SelectItem value="receipt">Receipt</SelectItem>
                <SelectItem value="nda">NDA</SelectItem>
                <SelectItem value="service-agreement">Service Agreement</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-full md:w-[180px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="sent">Sent</SelectItem>
                <SelectItem value="unpaid">Unpaid</SelectItem>
                <SelectItem value="paid">Paid</SelectItem>
                <SelectItem value="overdue">Overdue</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
                <SelectItem value="finalized">Finalized</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {(searchQuery || filterType !== "all" || filterStatus !== "all") && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Filtering results</span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setFilterType("all");
                  setFilterStatus("all");
                }}
                className="h-7 text-xs"
              >
                Clear filters
              </Button>
            </div>
          )}
        </div>

        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <StatCard 
            title="Active" 
            count={activeDocuments.length} 
            icon={Clock} 
            color="text-blue-600"
          />
          <StatCard 
            title="Completed" 
            count={completedDocuments.length} 
            icon={CheckCircle2} 
            color="text-green-600"
          />
          <StatCard 
            title="Overdue" 
            count={overdueDocuments.length} 
            icon={AlertCircle} 
            color="text-red-600"
          />
          <StatCard 
            title="Total" 
            count={activeDocuments.length + completedDocuments.length + overdueDocuments.length} 
            icon={FileText} 
            color="text-primary"
          />
        </div>

        {/* Limit Indicator for Free Users */}
        {isFreeTier && remainingSlots !== -1 && (
          <Card className="mb-6 border-amber-500/30 bg-amber-500/5">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-amber-500/10 flex items-center justify-center">
                  <FileText className="h-5 w-5 text-amber-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
                    {remainingSlots} of 10 document slots remaining
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                    Upgrade to Pro for unlimited document tracking
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="border-amber-500 text-amber-700 hover:bg-amber-500/10"
                onClick={() => {
                  setUpgradeReason("documents");
                  setShowUpgradePrompt(true);
                }}
              >
                Upgrade
              </Button>
            </CardContent>
          </Card>
        )}

        {/* View Mode Toggle */}
        <div className="flex gap-2 mb-4">
          <Button
            variant={viewMode === "status" ? "default" : "outline"}
            onClick={() => setViewMode("status")}
            className="gap-2"
          >
            <FileText className="h-4 w-4" />
            By Status
          </Button>
          <Button
            variant={viewMode === "clients" ? "default" : "outline"}
            onClick={() => {
              if (!canUseClientGrouping(user)) {
                setUpgradeReason("client-grouping");
                setShowUpgradePrompt(true);
                return;
              }
              setViewMode("clients");
            }}
            className="gap-2 relative"
          >
            <Users className="h-4 w-4" />
            By Client
            {!canUseClientGrouping(user) && (
              <span className="absolute -top-1 -right-1 h-5 w-5 rounded-full bg-amber-500 flex items-center justify-center">
                <Crown className="h-3 w-3 text-white" />
              </span>
            )}
          </Button>
        </div>

        {/* Document Tabs - Status View */}
        {viewMode === "status" && (
          <Tabs defaultValue="active" className="space-y-6">
            <TabsList className="grid w-full grid-cols-3 lg:w-auto">
              <TabsTrigger value="active" className="gap-2">
                <Clock className="h-4 w-4" />
                Active ({activeDocuments.length})
              </TabsTrigger>
              <TabsTrigger value="overdue" className="gap-2">
                <AlertCircle className="h-4 w-4" />
                Overdue ({overdueDocuments.length})
              </TabsTrigger>
              <TabsTrigger value="completed" className="gap-2">
                <CheckCircle2 className="h-4 w-4" />
                Completed ({completedDocuments.length})
              </TabsTrigger>
            </TabsList>

          {/* Active Documents */}
          <TabsContent value="active" className="space-y-4">
            {loading ? (
              <Card>
                <CardContent className="py-12 flex flex-col items-center">
                  <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mb-4"></div>
                  <p className="text-muted-foreground">Loading documents...</p>
                </CardContent>
              </Card>
            ) : filteredActiveDocuments.length > 0 ? (
              filteredActiveDocuments.map((doc) => (
                <DocumentStatusCard
                  key={doc.id}
                  document={doc}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDelete}
                  onSetReminder={handleSetReminder}
                  onDuplicate={handleDuplicate}
                  onSendForSignature={handleSendForSignature}
                  onMarkAsPaid={handleMarkAsPaid}
                  onConvertToInvoice={handleConvertToInvoice}
                  onGenerateReceipt={handleGenerateReceipt}
                />
              ))
            ) : (
              <Card className="border-dashed">
                <CardContent className="py-12 flex flex-col items-center text-center">
                  <Send className="h-12 w-12 text-muted-foreground/20 mb-4" />
                  <h3 className="font-medium text-lg mb-2">No active documents</h3>
                  <p className="text-sm text-muted-foreground max-w-md mb-4">
                    Start tracking your business documents to manage follow-ups and stay on top of important deadlines
                  </p>
                  <Link href="/billing/invoices/new">
                    <Button className="gap-2">
                      <Plus className="h-4 w-4" />
                      Create Your First Document
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Overdue Documents */}
          <TabsContent value="overdue" className="space-y-4">
            {loading ? (
              <Card>
                <CardContent className="py-12 flex flex-col items-center">
                  <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mb-4"></div>
                  <p className="text-muted-foreground">Loading documents...</p>
                </CardContent>
              </Card>
            ) : filteredOverdueDocuments.length > 0 ? (
              filteredOverdueDocuments.map((doc) => (
                <DocumentStatusCard
                  key={doc.id}
                  document={doc}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDelete}
                  onSetReminder={handleSetReminder}
                  onDuplicate={handleDuplicate}
                  onSendForSignature={handleSendForSignature}
                  onMarkAsPaid={handleMarkAsPaid}
                  onConvertToInvoice={handleConvertToInvoice}
                  onGenerateReceipt={handleGenerateReceipt}
                />
              ))
            ) : (
              <Card className="border-dashed border-green-500/30 bg-green-500/5">
                <CardContent className="py-12 flex flex-col items-center text-center">
                  <CheckCircle2 className="h-12 w-12 text-green-500 mb-4" />
                  <h3 className="font-medium text-lg mb-2 text-green-900 dark:text-green-100">All caught up!</h3>
                  <p className="text-sm text-green-700 dark:text-green-300 max-w-md">
                    You have no overdue documents. Keep up the great work staying on top of your business!
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Completed Documents */}
          <TabsContent value="completed" className="space-y-4">
            {loading ? (
              <Card>
                <CardContent className="py-12 flex flex-col items-center">
                  <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mb-4"></div>
                  <p className="text-muted-foreground">Loading documents...</p>
                </CardContent>
              </Card>
            ) : filteredCompletedDocuments.length > 0 ? (
              filteredCompletedDocuments.map((doc) => (
                <DocumentStatusCard
                  key={doc.id}
                  document={doc}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDelete}
                  onSetReminder={handleSetReminder}
                  onDuplicate={handleDuplicate}
                  onSendForSignature={handleSendForSignature}
                  onMarkAsPaid={handleMarkAsPaid}
                  onConvertToInvoice={handleConvertToInvoice}
                  onGenerateReceipt={handleGenerateReceipt}
                />
              ))
            ) : searchQuery || filterType !== "all" || filterStatus !== "all" ? (
              <Card className="border-dashed">
                <CardContent className="py-12 flex flex-col items-center text-center">
                  <Search className="h-12 w-12 text-muted-foreground/20 mb-4" />
                  <h3 className="font-medium text-lg mb-2">No documents found</h3>
                  <p className="text-sm text-muted-foreground max-w-md">
                    Try adjusting your search or filters
                  </p>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-dashed">
                <CardContent className="py-12 flex flex-col items-center text-center">
                  <FileText className="h-12 w-12 text-muted-foreground/20 mb-4" />
                  <h3 className="font-medium text-lg mb-2">No completed documents yet</h3>
                  <p className="text-sm text-muted-foreground max-w-md">
                    When you mark documents as completed, they'll appear here for your records
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
          </Tabs>
        )}

        {/* Client Grouping View */}
        {viewMode === "clients" && (
          <div className="space-y-6">
            {loading ? (
              <Card>
                <CardContent className="py-12 flex flex-col items-center">
                  <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mb-4"></div>
                  <p className="text-muted-foreground">Loading documents...</p>
                </CardContent>
              </Card>
            ) : clientGroups.length > 0 ? (
              clientGroups.map(([clientName, docs]) => (
                <Card key={clientName} className="overflow-hidden">
                  <CardHeader className="bg-muted/30 pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                          <Users className="h-5 w-5 text-primary" />
                        </div>
                        <div>
                          <CardTitle className="text-lg">{clientName}</CardTitle>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            {docs.length} {docs.length === 1 ? "document" : "documents"}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {docs.filter(d => d.status === "completed").length > 0 && (
                          <Badge variant="outline" className="bg-green-500/10 text-green-700 dark:text-green-300">
                            {docs.filter(d => d.status === "completed").length} completed
                          </Badge>
                        )}
                        {docs.filter(d => d.dueDate && new Date(d.dueDate) < new Date() && d.status !== "completed").length > 0 && (
                          <Badge variant="outline" className="bg-red-500/10 text-red-700 dark:text-red-300">
                            {docs.filter(d => d.dueDate && new Date(d.dueDate) < new Date() && d.status !== "completed").length} overdue
                          </Badge>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 space-y-3">
                    {docs.map((doc) => (
                      <DocumentStatusCard
                        key={doc.id}
                        document={doc}
                        onStatusChange={handleStatusChange}
                        onDelete={handleDelete}
                        onSetReminder={handleSetReminder}
                        onDuplicate={handleDuplicate}
                        onSendForSignature={handleSendForSignature}
                        onMarkAsPaid={handleMarkAsPaid}
                        onConvertToInvoice={handleConvertToInvoice}
                        onGenerateReceipt={handleGenerateReceipt}
                      />
                    ))}
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="border-dashed">
                <CardContent className="py-12 flex flex-col items-center text-center">
                  <Users className="h-12 w-12 text-muted-foreground/20 mb-4" />
                  <h3 className="font-medium text-lg mb-2">No documents found</h3>
                  <p className="text-sm text-muted-foreground max-w-md">
                    {searchQuery || filterType !== "all" || filterStatus !== "all"
                      ? "Try adjusting your search or filters"
                      : "Start tracking documents to see them grouped by client"}
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>

      {/* Reminder Dialog */}
      <ReminderDialog
        open={reminderDialogOpen}
        onOpenChange={setReminderDialogOpen}
        document={selectedDocument}
      />

      {/* Tracking Upgrade Prompt */}
      <TrackingUpgradePrompt
        open={showUpgradePrompt}
        onOpenChange={setShowUpgradePrompt}
        reason={upgradeReason}
        currentCount={activeCount}
        limit={10}
      />

      {/* Send for Signature Dialog */}
      {documentForSignature && documentPdfData && (
        <SendForSignatureDialog
          open={sendForSignatureOpen}
          onOpenChange={setSendForSignatureOpen}
          documentId={documentForSignature.id}
          documentTitle={documentForSignature.title}
          documentData={documentPdfData}
        />
      )}

      {/* Mark as Paid Dialog */}
      <MarkAsPaidDialog
        open={markAsPaidDialogOpen}
        onOpenChange={setMarkAsPaidDialogOpen}
        document={documentToMarkPaid}
        onMarkAsPaid={handleMarkAsPaidSubmit}
      />
    </DashboardLayout>
  );
}
