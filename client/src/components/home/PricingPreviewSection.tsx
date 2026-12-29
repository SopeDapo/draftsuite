import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "wouter";
import { Check, Crown, Sparkles } from "lucide-react";

export function PricingPreviewSection() {
  return (
    <section className="py-12 md:py-16 bg-secondary/30">
      <div className="container mx-auto px-4 md:px-6 max-w-7xl">
        {/* Section Header */}
        <div className="text-center mb-8 md:mb-12">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-primary mb-3 md:mb-4">
            Simple, Transparent Pricing
          </h2>
          <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Start free and upgrade when you need unlimited tracking, email capabilities, and advanced features.
          </p>
        </div>

        {/* Pricing Cards */}
        <div className="grid md:grid-cols-2 gap-6 md:gap-8 max-w-5xl mx-auto">
          {/* Free Tier */}
          <Card className="border-2 hover:shadow-lg transition-shadow">
            <CardHeader className="pb-4">
              <div className="flex items-center justify-between mb-2">
                <CardTitle className="text-xl md:text-2xl font-serif">Free</CardTitle>
                <Sparkles className="h-5 w-5 text-primary" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl md:text-4xl font-bold text-primary">$0</span>
                <span className="text-sm text-muted-foreground">forever</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">Perfect for getting started</p>
              
              <ul className="space-y-3">
                {[
                  'Quotations, invoices and receipts',
                  '100 MB account storage',
                  'Client management and document requests',
                  '10 tracked documents',
                  '5 active reminders',
                  'Free browser PDF tools',
                  'Free browser self-signing',
                  'Complete privacy',
                ].map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm">
                    <Check className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>

              <Link href="/generator" className="block">
                <Button variant="outline" className="w-full mt-4">
                  Start Free
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Pro Tier */}
          <Card className="border-2 border-primary shadow-lg relative overflow-hidden">
            {/* Popular Badge */}
            <div className="absolute top-4 right-4">
              <span className="px-3 py-1 rounded-full bg-primary text-primary-foreground text-xs font-medium">
                Most Popular
              </span>
            </div>

            <CardHeader className="pb-4">
              <div className="flex items-center justify-between mb-2">
                <CardTitle className="text-xl md:text-2xl font-serif">Pro</CardTitle>
                <Crown className="h-5 w-5 text-amber-500" />
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl md:text-4xl font-bold text-primary">$10</span>
                <span className="text-sm text-muted-foreground">/month</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">For growing businesses</p>
              
              <ul className="space-y-3">
                {[
                  'All 5 Professional templates',
                  'Unlimited exports',
                  'Unlimited tracked documents',
                  'Unlimited reminders',
                  'Email documents to clients',
                  'Email follow-up reminders',
                  'Client grouping & organization',
                  'Electronic signature requests',
                  'All PDF tools (Split, Watermark, Sign)',
                  '5 GB account storage',
                  'Automated document-request reminders',
                ].map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm">
                    <Check className="h-4 w-4 text-green-600 flex-shrink-0 mt-0.5" />
                    <span className="font-medium">{feature}</span>
                  </li>
                ))}
              </ul>

              <Link href="/pricing" className="block">
                <Button className="w-full mt-4 gap-2">
                  <Crown className="h-4 w-4" />
                  Upgrade to Pro
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>

        {/* Bottom Note */}
        <p className="text-center text-xs md:text-sm text-muted-foreground mt-8 md:mt-12">
          Browser-local PDF tools keep selected files on your device. Cloud actions such as email transmit
          the content required to provide that service. No credit card is required to start.
        </p>
      </div>
    </section>
  );
}
