import { DashboardLayout } from "../components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { FileText, Trash2, Edit, Calendar, FolderUp, Eye, BadgeCheck } from "lucide-react";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { TEMPLATES } from "@/types/templates";
import type { Draft } from "@/lib/draftStorage";
import { useState, useEffect } from "react";
import { formatCurrency } from "@/lib/currencyFormatter";

export default function Drafts() {
  const { drafts, remove: removeDraft } = useDraftStorage();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [trackingDrafts, setTrackingDrafts] = useState<Set<string>>(new Set());
  const [paidInvoices, setPaidInvoices] = useState<Set<string>>(new Set());

  // Check payment status for all invoice drafts
  useEffect(() => {
    const checkPaidStatus = async () => {
      const paidSet = new Set<string>();
      
      for (const draft of drafts) {
        if (draft.type === 'invoice' && (draft.data as any).invoiceNumber) {
          try {
            const response = await fetch(
              `/api/documents/payment-status?invoiceNumber=${encodeURIComponent((draft.data as any).invoiceNumber)}`,
              { credentials: 'include' }
            );
            
            if (response.ok) {
              const { isPaid } = await response.json();
              if (isPaid) {
                paidSet.add(draft.id);
              }
            }
          } catch (error) {
            console.error('Error checking payment status:', error);
          }
        }
      }
      
      setPaidInvoices(paidSet);
    };
    
    if (drafts.length > 0) {
      checkPaidStatus();
    }
  }, [drafts]);

  const handleEditDraft = (draftId: string) => {
    setLocation(`/generator?draft=${draftId}`);
  };

  const handleDeleteDraft = (draftId: string, title: string) => {
    removeDraft(draftId);
    toast({
      title: "Draft deleted",
      description: `"${title}" has been removed.`,
    });
  };

  const getTemplateName = (templateType: string) => {
    const template = TEMPLATES.find(t => t.id === templateType);
    return template?.name || templateType;
  };

  const handleTrackDocument = async (draft: Draft) => {
    setTrackingDrafts(prev => new Set(prev).add(draft.id));

    try {
      const documentData = draft.data;
      let title = "";
      let clientName = "";
      let amount = "";
      let dueDate = null;
      let documentNumber = "";

      if (draft.type === "proposal" && "title" in documentData) {
        title = documentData.title;
        clientName = documentData.clientName;
        amount = documentData.budget;
        documentNumber = documentData.id;
      } else if (draft.type === "invoice" && "invoiceNumber" in documentData) {
        title = `Invoice ${documentData.invoiceNumber}`;
        clientName = documentData.billTo;
        const subtotal = documentData.items?.reduce((sum: number, item: any) => sum + item.amount, 0) || 0;
        const tax = subtotal * ((documentData.taxRate || 0) / 100);
        amount = formatCurrency(subtotal + tax, documentData.currency || 'USD');
        dueDate = documentData.dueDate;
        documentNumber = documentData.invoiceNumber;
      } else if (draft.type === "quotation" && "quoteNumber" in documentData) {
        title = `Quote ${documentData.quoteNumber}`;
        clientName = documentData.clientName;
        const total = documentData.items?.reduce((sum: number, item: any) => sum + item.total, 0) || 0;
        amount = formatCurrency(total, documentData.currency || 'USD');
        dueDate = documentData.validUntil;
        documentNumber = documentData.quoteNumber;
      } else if (draft.type === "service-agreement" && "agreementTitle" in documentData) {
        title = documentData.agreementTitle;
        clientName = documentData.clientName;
        documentNumber = documentData.agreementNumber;
      } else if (draft.type === "nda" && "partyA" in documentData) {
        title = `NDA - ${documentData.partyA} & ${documentData.partyB}`;
        clientName = documentData.partyB;
        documentNumber = documentData.ndaId;
      }

      // Validate and convert dueDate
      let validDueDate = null;
      if (dueDate) {
        const dateObj = new Date(dueDate);
        if (!isNaN(dateObj.getTime())) {
          validDueDate = dateObj.toISOString();
        }
      }

      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateType: draft.type,
          title,
          clientName,
          amount,
          status: "draft",
          dueDate: validDueDate,
          metadata: JSON.stringify({ documentNumber }),
        }),
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to track document");
      }

      toast({
        title: "Document tracked!",
        description: `"${draft.title}" is now being tracked. You can view it in Documents and set follow-up reminders.`,
      });
    } catch (error) {
      console.error("Failed to track document:", error);
      toast({
        title: "Error",
        description: "Failed to track document. Please try again.",
        variant: "destructive",
      });
    } finally {
      setTrackingDrafts(prev => {
        const next = new Set(prev);
        next.delete(draft.id);
        return next;
      });
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary">Saved Drafts</h1>
            <p className="text-muted-foreground mt-2">
              Access and manage your saved document drafts
            </p>
          </div>
          <Button onClick={() => setLocation('/generator')}>
            <FileText className="mr-2 h-4 w-4" />
            New Document
          </Button>
        </div>

        {drafts.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-16">
              <FileText className="h-16 w-16 text-muted-foreground/50 mb-4" />
              <h3 className="text-lg font-semibold mb-2">No drafts saved yet</h3>
              <p className="text-sm text-muted-foreground mb-6 text-center max-w-md">
                When you save a document draft in the generator, it will appear here for easy access.
              </p>
              <Button onClick={() => setLocation('/generator')}>
                Create Your First Draft
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {drafts.map((draft) => (
              <Card key={draft.id} className="hover:shadow-lg transition-shadow">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <div className="text-xs text-muted-foreground">
                          {getTemplateName(draft.type)}
                        </div>
                        {paidInvoices.has(draft.id) && (
                          <Badge variant="outline" className="text-xs bg-green-50 text-green-700 border-green-300">
                            <BadgeCheck className="h-3 w-3 mr-1" />
                            Paid
                          </Badge>
                        )}
                      </div>
                      <CardTitle className="text-lg line-clamp-2">
                        {draft.title}
                      </CardTitle>
                    </div>
                    <div className="ml-2">
                      <FileText className="h-5 w-5 text-primary/60" />
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-xs text-muted-foreground mb-4">
                    <Calendar className="h-3 w-3 mr-1" />
                    {new Date(draft.updatedAt).toLocaleDateString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                  <div className="flex gap-2">
                    {paidInvoices.has(draft.id) ? (
                      <Button
                        variant="default"
                        size="sm"
                        className="flex-1 bg-green-600 hover:bg-green-700"
                        onClick={() => handleEditDraft(draft.id)}
                      >
                        <Eye className="h-3 w-3 mr-1" />
                        View (Paid)
                      </Button>
                    ) : (
                      <Button
                        variant="default"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleEditDraft(draft.id)}
                      >
                        <Edit className="h-3 w-3 mr-1" />
                        Edit
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleTrackDocument(draft)}
                      disabled={trackingDrafts.has(draft.id)}
                      title="Track this document for follow-ups"
                    >
                      <FolderUp className="h-3 w-3" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleDeleteDraft(draft.id, draft.title)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {drafts.length > 0 && (
          <div className="text-center text-sm text-muted-foreground pt-4">
            {drafts.length} {drafts.length === 1 ? 'draft' : 'drafts'} saved locally in your browser
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
