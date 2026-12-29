import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Crown, ArrowRight } from "lucide-react";
import { Link } from "wouter";

interface TrackingUpgradePromptProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reason: "documents" | "reminders" | "client-grouping" | "insights";
  currentCount?: number;
  limit?: number;
}

export function TrackingUpgradePrompt({
  open,
  onOpenChange,
  reason,
  currentCount,
  limit,
}: TrackingUpgradePromptProps) {
  const getContent = () => {
    switch (reason) {
      case "documents":
        return {
          title: "Track Unlimited Documents",
          description: `You've reached your limit of ${limit} tracked documents. Upgrade to Pro to track unlimited documents and scale your business.`,
          benefits: [
            "Track unlimited documents",
            "Never lose sight of important deals",
            "Manage growing client relationships",
            "Stay organized as your business scales",
          ],
          cta: "Upgrade to track more documents",
        };
      case "reminders":
        return {
          title: "Never Miss a Follow-Up",
          description: `You've reached your limit of ${limit} active reminders. Upgrade to Pro for unlimited follow-ups and never miss an opportunity.`,
          benefits: [
            "Set unlimited follow-up reminders",
            "Never miss a payment or signature",
            "Automate your follow-up workflow",
            "Close more deals with timely follow-ups",
          ],
          cta: "Upgrade for unlimited reminders",
        };
      case "client-grouping":
        return {
          title: "Organize by Client",
          description: "Client grouping helps you see all documents for each client at a glance. Perfect for managing multiple client relationships.",
          benefits: [
            "Group documents by client automatically",
            "See all work for each client instantly",
            "Identify clients with overdue items",
            "Better organization for growing businesses",
          ],
          cta: "Upgrade to organize by client",
        };
      case "insights":
        return {
          title: "Get Business Insights",
          description: "Track your progress with completion rates, overdue metrics, and performance insights to improve your workflow.",
          benefits: [
            "View completion rate and progress metrics",
            "Track overdue documents automatically",
            "Understand your business performance",
            "Make data-driven workflow improvements",
          ],
          cta: "Upgrade for business insights",
        };
      default:
        return {
          title: "Upgrade to Pro",
          description: "Unlock unlimited tracking and advanced features.",
          benefits: ["Unlimited documents", "Unlimited reminders", "Advanced features"],
          cta: "Upgrade to Pro",
        };
    }
  };

  const content = getContent();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-2">
            <div className="h-12 w-12 rounded-full bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center">
              <Crown className="h-6 w-6 text-white" />
            </div>
            <DialogTitle className="text-2xl">{content.title}</DialogTitle>
          </div>
          <DialogDescription className="text-base pt-2">
            {content.description}
          </DialogDescription>
        </DialogHeader>

        <div className="py-4">
          <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
            <p className="text-sm font-medium text-primary mb-3">With Pro, you'll get:</p>
            <ul className="space-y-2">
              {content.benefits.map((benefit, index) => (
                <li key={index} className="flex items-start gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                  <span>{benefit}</span>
                </li>
              ))}
            </ul>
          </div>

          {currentCount !== undefined && limit !== undefined && (
            <div className="mt-4 p-3 bg-muted rounded-lg">
              <p className="text-sm text-muted-foreground">
                Current usage: <span className="font-medium text-foreground">{currentCount} of {limit}</span>
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="w-full sm:w-auto">
            Maybe Later
          </Button>
          <Link href="/pricing" className="w-full sm:w-auto">
            <Button className="w-full gap-2" onClick={() => onOpenChange(false)}>
              <Crown className="h-4 w-4" />
              {content.cta}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
