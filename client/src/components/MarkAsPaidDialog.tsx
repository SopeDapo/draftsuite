import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TrackedDocument } from "@/hooks/useDocumentTracking";
import { DollarSign } from "lucide-react";

interface MarkAsPaidDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: TrackedDocument | null;
  onMarkAsPaid: (paymentData: {
    paymentMethod: string;
    paymentReference: string;
    paymentNotes: string;
    paidAt: string;
  }) => void;
}

export function MarkAsPaidDialog({ open, onOpenChange, document, onMarkAsPaid }: MarkAsPaidDialogProps) {
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [paidDate, setPaidDate] = useState(new Date().toISOString().split('T')[0]);

  const handleSubmit = () => {
    if (!paymentReference.trim()) {
      return;
    }

    onMarkAsPaid({
      paymentMethod,
      paymentReference: paymentReference.trim(),
      paymentNotes: paymentNotes.trim(),
      paidAt: new Date(paidDate).toISOString(),
    });

    // Reset form
    setPaymentMethod("Bank Transfer");
    setPaymentReference("");
    setPaymentNotes("");
    setPaidDate(new Date().toISOString().split('T')[0]);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-green-600" />
            Mark Invoice as Paid
          </DialogTitle>
          <DialogDescription>
            Record payment details for {document?.title}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="payment-date">Payment Date</Label>
            <Input
              id="payment-date"
              type="date"
              value={paidDate}
              onChange={(e) => setPaidDate(e.target.value)}
              max={new Date().toISOString().split('T')[0]}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment-method">Payment Method</Label>
            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
              <SelectTrigger id="payment-method">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Bank Transfer">Bank Transfer</SelectItem>
                <SelectItem value="Cash">Cash</SelectItem>
                <SelectItem value="Credit Card">Credit Card</SelectItem>
                <SelectItem value="Debit Card">Debit Card</SelectItem>
                <SelectItem value="PayPal">PayPal</SelectItem>
                <SelectItem value="Stripe">Stripe</SelectItem>
                <SelectItem value="Check">Check</SelectItem>
                <SelectItem value="Mobile Money">Mobile Money</SelectItem>
                <SelectItem value="Cryptocurrency">Cryptocurrency</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment-reference">
              Payment Reference / Receipt Number <span className="text-red-500">*</span>
            </Label>
            <Input
              id="payment-reference"
              placeholder="e.g., TXN-2026-001234"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="payment-notes">Payment Notes (Optional)</Label>
            <Textarea
              id="payment-notes"
              placeholder="Additional payment information..."
              value={paymentNotes}
              onChange={(e) => setPaymentNotes(e.target.value)}
              rows={3}
            />
          </div>

          {document?.amount && (
            <div className="bg-muted p-3 rounded-md">
              <div className="text-sm text-muted-foreground">Invoice Amount</div>
              <div className="text-lg font-semibold">{document.amount}</div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit}
            disabled={!paymentReference.trim()}
            className="bg-green-600 hover:bg-green-700"
          >
            Mark as Paid
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
