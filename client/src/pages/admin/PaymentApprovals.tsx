import { WorkspaceError } from '@/components/workspaceStates';
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { 
  CheckCircle, 
  XCircle, 
  Clock, 
  ExternalLink,
  User,
  Calendar,
  DollarSign,
  Hash
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDistanceToNow } from "date-fns";

interface PendingPayment {
  method?: string;
  verification?: any;
  history?: any[];
  activationDate?: string;
  expirationDate?: string;
  id: string;
  userId: string;
  userEmail: string;
  userDisplayName: string;
  paymentReference: string;
  transactionHash: string;
  plan: string;
  amount: number;
  status: string;
  createdAt: string;
}

export default function PaymentApprovals() {
  const [payments, setPayments] = useState<PendingPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPayment, setSelectedPayment] = useState<PendingPayment | null>(null);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [processing, setProcessing] = useState(false);
  const [loadError,setLoadError] = useState(false);
  const [approval,setApproval] = useState<PendingPayment|null>(null);
  const [notes,setNotes] = useState(""),[verifiedAmount,setVerifiedAmount] = useState(""),[receiptConfirmed,setReceiptConfirmed] = useState(false);
  const [showHistory,setShowHistory] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    loadPayments();
  }, [showHistory]);

  const loadPayments = async () => {
    setLoading(true);setLoadError(false);
    try {
      const response = await fetch(showHistory ? "/api/admin/all-payments" : "/api/admin/pending-payments", {
        credentials: "include",
      });

      if (!response.ok) throw Error("Unable to load payment reviews");
      setPayments(await response.json());
    } catch (error) {
      setLoadError(true);
      toast({
        title: "Error",
        description: "Failed to load pending payments",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (paymentId: string) => {
    if (!approval || !receiptConfirmed || notes.trim().length < 10) return;
    setProcessing(true);
    try {
      const response = await fetch(`/api/admin/approve-payment/${paymentId}`, {
        method: "POST",
        headers: {"Content-Type":"application/json"},
        body: JSON.stringify({notes, receiptConfirmed:true, verifiedAmount:Number(verifiedAmount), currency:"USD"}),
        credentials: "include",
      });

      if (response.ok) {
        const data = await response.json();
        toast({
          title: "Payment Approved",
          description: data.message,
        });
        setApproval(null);
        loadPayments();
      } else {
        throw new Error("Failed to approve payment");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to approve payment",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleReject = async () => {
    if (!selectedPayment) return;

    setProcessing(true);
    try {
      const response = await fetch(`/api/admin/reject-payment/${selectedPayment.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reason: rejectionReason }),
      });

      if (response.ok) {
        toast({
          title: "Payment Rejected",
          description: "The payment has been rejected",
        });
        setRejectDialogOpen(false);
        setRejectionReason("");
        setSelectedPayment(null);
        loadPayments();
      } else {
        throw new Error("Failed to reject payment");
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to reject payment",
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const openBSCScan = (txHash: string) => {
    window.open(`https://bscscan.com/tx/${txHash}`, "_blank");
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Subscription Payment Approvals</h2>
        <p className="text-muted-foreground">
          Verify actual receipt and customer ownership before approving USDT or manual PayPal payments.
        </p>
      </div>

      <Button variant="outline" onClick={()=>setShowHistory(!showHistory)}>{showHistory ? "Review pending payments" : "View payment and approval history"}</Button>
      {loadError ? <WorkspaceError description="Payment review records could not be loaded." retry={()=>void loadPayments()}/> : loading ? (
        <Card>
          <CardContent className="py-12 flex justify-center">
            <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
          </CardContent>
        </Card>
      ) : payments.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="font-semibold text-lg mb-2">No Pending Payments</h3>
            <p className="text-muted-foreground">
              No payments in this view
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {payments.map((payment) => (
            <Card key={payment.id}>
              <CardHeader>
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <CardTitle className="flex items-center gap-2">
                      <User className="h-5 w-5" />
                      {payment.userDisplayName || payment.userEmail}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {payment.userEmail}
                    </p>
                  </div>
                  <Badge variant="outline" className="gap-1">
                    <Clock className="h-3 w-3" />
                    {payment.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs text-muted-foreground">Plan</Label>
                    <div className="font-semibold capitalize">{payment.plan} ({payment.method || "legacy: reconcile first"})</div>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Amount</Label>
                    <div className="font-semibold flex items-center gap-1">
                      <DollarSign className="h-4 w-4" />
                      {payment.amount} {payment.method === "paypal" ? "USD" : "USDT"}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Submitted</Label>
                    <div className="text-sm flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatDistanceToNow(new Date(payment.createdAt), { addSuffix: true })}
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Reference</Label>
                    <div className="text-sm font-mono flex items-center gap-1">
                      <Hash className="h-3 w-3" />
                      {payment.paymentReference.slice(0, 8)}...
                    </div>
                  </div>
                </div>

                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">
                    Transaction Hash
                  </Label>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 text-xs bg-muted p-2 rounded font-mono break-all">
                      {payment.transactionHash}
                    </code>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={payment.method !== "usdt"}
                      onClick={() => openBSCScan(payment.transactionHash)}
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="text-sm break-words">
                  {payment.verification && <p>Verified: {payment.verification.verifiedAmount ?? payment.verification.amountUnits} {payment.method === "paypal" ? "USD" : "token base units"} ? Activated: {payment.verification.activationDate} ? Expires: {payment.verification.expirationDate}</p>}
                  {payment.history?.map((entry:any,i:number)=><p key={i}>{entry.action} ? {entry.at} ? {entry.actor} ? {entry.notes}</p>)}
                </div>
                <div className="flex gap-2 pt-2">
                  <Button
                    disabled={processing || payment.status !== "pending" || !payment.method}
                    onClick={() => {setApproval(payment);setNotes("");setVerifiedAmount("");setReceiptConfirmed(false);}}
                    className="flex-1 gap-2"
                  >
                    <CheckCircle className="h-4 w-4" />
                    Approve & Upgrade User
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => {
                      setSelectedPayment(payment);
                      setRejectDialogOpen(true);
                    }}
                    disabled={processing}
                    className="flex-1 gap-2"
                  >
                    <XCircle className="h-4 w-4" />
                    Reject Payment
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!approval} onOpenChange={open=>{if(!processing&&!open)setApproval(null);}}><DialogContent><DialogHeader><DialogTitle>Verify and approve payment</DialogTitle><DialogDescription>Verify actual receipt and payer association in the authorized account. A screenshot or reference alone is insufficient. USDT is independently checked on-chain.</DialogDescription></DialogHeader><div className="space-y-4"><Label htmlFor="approval-notes">Verification notes (at least 10 characters)</Label><Textarea id="approval-notes" value={notes} maxLength={2000} onChange={e=>setNotes(e.target.value)}/>{approval?.method==='paypal'&&<><Label htmlFor="verified-amount">Actual USD amount received</Label><Input id="verified-amount" type="number" min="0" step="0.01" value={verifiedAmount} onChange={e=>setVerifiedAmount(e.target.value)}/></>}<label className="flex min-h-11 items-start gap-3 text-sm"><input type="checkbox" checked={receiptConfirmed} onChange={e=>setReceiptConfirmed(e.target.checked)} className="mt-1 h-5 w-5"/>I independently verified receipt and the customer's association with the payment.</label></div><DialogFooter><Button variant="outline" disabled={processing} onClick={()=>setApproval(null)}>Cancel</Button><Button disabled={processing||!receiptConfirmed||notes.trim().length<10||(approval?.method==='paypal'&&(!verifiedAmount||Number(verifiedAmount)<=0))} onClick={()=>approval&&void handleApprove(approval.id)}>{processing?'Reviewing?':'Approve verified payment'}</Button></DialogFooter></DialogContent></Dialog>
      {/* Reject Dialog */}
      <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Payment</DialogTitle>
            <DialogDescription>
              Record a reason for rejection. The customer can view the outcome in payment history. No rejection email is currently sent.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="reason">Rejection Reason</Label>
              <Textarea
                id="reason"
                placeholder="e.g., Transaction not found on blockchain, incorrect amount, etc."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={4}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRejectDialogOpen(false);
                setRejectionReason("");
                setSelectedPayment(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={processing || !rejectionReason}
            >
              Reject Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
