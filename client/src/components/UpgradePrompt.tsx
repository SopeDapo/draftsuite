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
}

export function UpgradePrompt({
  open,
  onOpenChange,
  title = "Upgrade to Pro",
  description = "Unlock all features and remove limitations",
  feature,
}: UpgradePromptProps) {
  const proFeatures = [
    "All 5 document templates",
    "Unlimited PDF exports",
    "No watermarks",
    "PDF split & watermark tools",
    "Priority support",
    "Custom branding",
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
            <Crown className="h-6 w-6 text-primary" />
          </div>
          <DialogTitle className="text-center text-xl">{title}</DialogTitle>
          <DialogDescription className="text-center">
            {feature ? (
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
          <Link href="/pricing">
            <Button className="w-full" size="lg">
              <Crown className="mr-2 h-4 w-4" />
              Upgrade to Pro
            </Button>
          </Link>
          <Button
            variant="ghost"
            onClick={() => onOpenChange(false)}
            className="w-full"
          >
            Maybe Later
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
