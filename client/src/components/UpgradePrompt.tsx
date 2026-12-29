import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Crown, Check } from "lucide-react";
import { Link } from "wouter";

interface UpgradePromptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  description?: string;
  feature?: string;
  isExportLimit?: boolean;
  remainingExports?: number;
  onContinueWithWatermark?: () => void;
}

export function UpgradePrompt({
  open,
  onOpenChange,
  title = "Upgrade to Pro",
  description = "Unlock all features and remove limitations",
  feature,
  isExportLimit = false,
  remainingExports = 0,
  onContinueWithWatermark,
}: UpgradePromptProps) {
  // If this is an export limit prompt, use aggressive conversion copy
  const isBlocked = isExportLimit && remainingExports === 0;
  
  const exportLimitTitle = isBlocked 
    ? "You've Used All 3 Free Exports"
    : `${remainingExports} Free Export${remainingExports === 1 ? '' : 's'} Remaining`;
    
  const exportLimitDescription = isBlocked
    ? "Upgrade to Pro to send this document without a watermark. Your clients deserve professional documents."
    : `You have ${remainingExports} free export${remainingExports === 1 ? '' : 's'} left. Upgrade now to remove watermarks and send unlimited professional documents.`;
  
  const proFeatures = isExportLimit ? [
    "Unlimited exports - no watermarks, ever",
    "Email professional documents to clients",
    "Track when clients view your documents",
    "Client management & organization",
    "All PDF tools included",
    "Priority support",
  ] : [
    "All 5 professional templates",
    "Unlimited PDF exports",
    "Unlimited document tracking",
    "Unlimited follow-up reminders",
    "Email documents to clients",
    "Email follow-up reminders",
    "Client grouping & organization",
    "Progress insights & metrics",
    "All PDF tools (Split, Watermark, Sign)",
    "No watermarks on exports",
    "Priority support",
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Crown className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-center text-xl">
            {isExportLimit ? exportLimitTitle : title}
          </DialogTitle>
          <DialogDescription className="text-center text-base">
            {isExportLimit ? (
              exportLimitDescription
            ) : feature ? (
              <span className="font-medium text-foreground">
                "{feature}" requires a Pro subscription
              </span>
            ) : (
              description
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-4">
          {proFeatures.map((feat, index) => (
            <div key={index} className="flex items-center gap-3">
              <div className="flex-shrink-0 w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center">
                <Check className="h-3 w-3 text-primary" />
              </div>
              <span className="text-sm">{feat}</span>
            </div>
          ))}
        </div>

        <DialogFooter className="flex-col sm:flex-col gap-2">
          <Link href="/checkout">
            <Button className="w-full" size="lg">
              <Crown className="mr-2 h-4 w-4" />
              {isExportLimit ? "Upgrade Now - $10/month" : "Upgrade to Pro"}
            </Button>
          </Link>
          {isBlocked && onContinueWithWatermark ? (
            <Button
              variant="outline"
              onClick={() => {
                onContinueWithWatermark();
                onOpenChange(false);
              }}
              className="w-full"
            >
              Continue with Watermark
            </Button>
          ) : (
            <Button
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="w-full"
            >
              Maybe Later
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
