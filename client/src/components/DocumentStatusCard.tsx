import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  FileText, 
  MoreVertical, 
  Calendar, 
  DollarSign, 
  User, 
  Clock,
  Send,
  CheckCircle2,
  AlertCircle,
  Bell,
  Copy,
  PenLine,
  BadgeCheck,
  Download,
  Eye
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { TrackedDocument } from "@/hooks/useDocumentTracking";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "wouter";

interface DocumentStatusCardProps {
  document: TrackedDocument;
  onStatusChange: (id: string, status: TrackedDocument["status"]) => void;
  onDelete: (id: string) => void;
  onSetReminder: (document: TrackedDocument) => void;
  onDuplicate: (document: TrackedDocument) => void;
  onSendForSignature?: (document: TrackedDocument) => void;
  onMarkAsPaid?: (document: TrackedDocument) => void;
  onConvertToInvoice?: (document: TrackedDocument) => void;
  onGenerateReceipt?: (document: TrackedDocument) => void;
}

export function DocumentStatusCard({ 
  document, 
  onStatusChange, 
  onDelete,
  onSetReminder,
  onDuplicate,
  onSendForSignature,
  onMarkAsPaid
  ,onConvertToInvoice,
  onGenerateReceipt
}: DocumentStatusCardProps) {
  const getStatusIcon = (status: string) => {
    switch (status) {
      case "draft":
        return <Clock className="h-4 w-4" />;
      case "sent":
        return <Send className="h-4 w-4" />;
      case "completed":
        return <CheckCircle2 className="h-4 w-4" />;
      case "overdue":
        return <AlertCircle className="h-4 w-4" />;
      case "sent_for_signature":
        return <PenLine className="h-4 w-4" />;
      case "signed":
        return <CheckCircle2 className="h-4 w-4" />;
      case "paid":
        return <BadgeCheck className="h-4 w-4" />;
      default:
        return <FileText className="h-4 w-4" />;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "draft":
        return "bg-gray-500/10 text-gray-700 dark:text-gray-300";
      case "sent":
        return "bg-blue-500/10 text-blue-700 dark:text-blue-300";
      case "completed":
        return "bg-green-500/10 text-green-700 dark:text-green-300";
      case "overdue":
        return "bg-red-500/10 text-red-700 dark:text-red-300";
      case "sent_for_signature":
        return "bg-purple-500/10 text-purple-700 dark:text-purple-300";
      case "signed":
        return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300";
      case "paid":
        return "bg-green-500/10 text-green-700 dark:text-green-300";
      default:
        return "bg-gray-500/10 text-gray-700 dark:text-gray-300";
    }
  };

  const getTemplateLabel = (type: string) => {
    const labels: Record<string, string> = {
      "proposal": "Proposal",
      "service-agreement": "Service Agreement",
      "nda": "NDA",
      "invoice": "Invoice",
      "quotation": "Quotation",
      "receipt": "Receipt",
    };
    return labels[type] || type;
  };

  const isOverdue = document.dueDate && 
    new Date(document.dueDate) < new Date() && 
    document.status !== "completed";

  return (
    <Card className={`hover:border-primary/30 transition-colors ${isOverdue ? 'border-red-500/30' : ''}`}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 space-y-3">
            {/* Header */}
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                <FileText className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <Link href={document.templateType === "invoice" ? `/billing/invoices/${document.id}` : document.templateType === "quotation" ? `/billing/quotations/${document.id}` : document.templateType === "receipt" ? `/billing/receipts/${document.id}` : `/generator?document=${document.id}`}><h4 className="font-medium text-primary truncate hover:underline cursor-pointer">{document.title}</h4></Link>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {getTemplateLabel(document.templateType)}
                </p>
              </div>
            </div>

            {/* Status Badge */}
            <div className="flex items-center gap-2">
              <Badge className={`${getStatusColor(isOverdue ? 'overdue' : document.status)} flex items-center gap-1`}>
                {getStatusIcon(isOverdue ? 'overdue' : document.status)}
                <span className="capitalize">{isOverdue ? 'Overdue' : document.status}</span>
              </Badge>
              {isOverdue && (
                <span className="text-xs text-red-600 dark:text-red-400">
                  Due {formatDistanceToNow(new Date(document.dueDate!), { addSuffix: true })}
                </span>
              )}
            </div>

            {/* Details */}
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
              {document.clientName && (
                <div className="flex items-center gap-1">
                  <User className="h-3 w-3" />
                  <span>{document.clientName}</span>
                </div>
              )}
              {document.amount && (
                <div className="flex items-center gap-1">
                  <DollarSign className="h-3 w-3" />
                  <span>{document.amount}</span>
                </div>
              )}
              {document.dueDate && !isOverdue && (
                <div className="flex items-center gap-1">
                  <Calendar className="h-3 w-3" />
                  <span>Due {formatDistanceToNow(new Date(document.dueDate), { addSuffix: true })}</span>
                </div>
              )}
              {document.completedAt ? (
                <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Completed {formatDistanceToNow(new Date(document.completedAt), { addSuffix: true })}</span>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  <span>Updated {formatDistanceToNow(new Date(document.updatedAt), { addSuffix: true })}</span>
                </div>
              )}
              {document.viewCount > 0 && (
                <div className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                  <Eye className="h-3 w-3" />
                  <span>
                    Viewed {document.viewCount} time{document.viewCount !== 1 ? 's' : ''}
                    {document.lastViewedAt && ` • Last ${formatDistanceToNow(new Date(document.lastViewedAt), { addSuffix: true })}`}
                  </span>
                </div>
              )}
            </div>

            {/* Quick Actions */}
            {document.status !== "completed" && !["invoice", "quotation", "receipt"].includes(document.templateType) && (
              <div className="flex gap-2 mt-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onStatusChange(document.id, "completed")}
                  className="flex-1 gap-1"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  Mark Complete
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onSetReminder(document)}
                  className="flex-1 gap-1"
                >
                  <Bell className="h-3 w-3" />
                  Set Reminder
                </Button>
              </div>
            )}
          </div>

          {/* Actions Menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <MoreVertical className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <Link href={document.templateType === "invoice" ? `/billing/invoices/${document.id}` : document.templateType === "quotation" ? `/billing/quotations/${document.id}` : document.templateType === "receipt" ? `/billing/receipts/${document.id}` : `/generator?document=${document.id}`}>
                <DropdownMenuItem><PenLine className="mr-2 h-4 w-4" />{document.templateType === "receipt" ? "View Receipt" : "Open & Edit"}</DropdownMenuItem>
              </Link>
              {document.templateType !== "receipt" && <DropdownMenuItem onClick={() => onStatusChange(document.id, "draft")}>
                <Clock className="mr-2 h-4 w-4" />
                Mark as Draft
              </DropdownMenuItem>}
              {document.templateType !== "receipt" && <DropdownMenuItem onClick={() => onStatusChange(document.id, "sent")}>
                <Send className="mr-2 h-4 w-4" />
                Mark as Sent
              </DropdownMenuItem>}
              {document.templateType === "invoice" && <DropdownMenuItem onClick={() => onStatusChange(document.id, "unpaid")}>Mark as Unpaid</DropdownMenuItem>}
              {document.templateType !== "receipt" && ["invoice", "quotation"].includes(document.templateType) && <DropdownMenuItem onClick={() => onStatusChange(document.id, "cancelled")}>Cancel Document</DropdownMenuItem>}
              {!["invoice", "quotation", "receipt"].includes(document.templateType) && <DropdownMenuItem onClick={() => onStatusChange(document.id, "completed")}>
                <CheckCircle2 className="mr-2 h-4 w-4" />
                Mark as Completed
              </DropdownMenuItem>}
              {onMarkAsPaid && document.templateType === "invoice" && document.status !== "paid" && (
                <DropdownMenuItem onClick={() => onMarkAsPaid(document)}>
                  <BadgeCheck className="mr-2 h-4 w-4" />
                  Mark as Paid
                </DropdownMenuItem>
              )}
              {onConvertToInvoice && document.templateType === "quotation" && (
                <DropdownMenuItem onClick={() => onConvertToInvoice(document)}><Copy className="mr-2 h-4 w-4" />Convert to Invoice</DropdownMenuItem>
              )}
              {onGenerateReceipt && document.templateType === "invoice" && document.status === "paid" && (
                <DropdownMenuItem onClick={() => onGenerateReceipt(document)}><FileText className="mr-2 h-4 w-4" />Generate Receipt</DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              {document.metadata && (() => {
                try {
                  const metadata = JSON.parse(document.metadata);
                  if (metadata.pdfData) {
                    return (
                      <DropdownMenuItem onClick={() => {
                        // Create download link from base64 PDF data
                        const link = window.document.createElement('a');
                        link.href = metadata.pdfData;
                        link.download = `${document.title}.pdf`;
                        link.click();
                      }}>
                        <Download className="mr-2 h-4 w-4" />
                        Download PDF
                      </DropdownMenuItem>
                    );
                  }
                } catch (e) {
                  return null;
                }
                return null;
              })()}
              <DropdownMenuItem onClick={() => onSetReminder(document)}>
                <Calendar className="mr-2 h-4 w-4" />
                Set Reminder
              </DropdownMenuItem>
              {false && onSendForSignature && document.status !== "signed" && document.status !== "sent_for_signature" && (
                <DropdownMenuItem onClick={() => onSendForSignature!(document)}>
                  <PenLine className="mr-2 h-4 w-4" />
                  Send for Signature
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              {document.templateType !== "receipt" && <DropdownMenuItem onClick={() => onDuplicate(document)}>
                <Copy className="mr-2 h-4 w-4" />
                Duplicate Document
              </DropdownMenuItem>}
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                onClick={() => onDelete(document.id)}
                className="text-destructive focus:text-destructive"
              >
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </CardContent>
    </Card>
  );
}
