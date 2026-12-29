import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Check, Sparkles, Globe } from "lucide-react";
import { Link } from "wouter";
import { useCurrency } from "@/hooks/useCurrency";
import { formatPrice, CURRENCIES } from "@shared/pricing";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function Pricing() {
  const currency = CURRENCIES.USD;

  const plans = [
    {
      name: "Free",
      price: formatPrice(0, currency),
      description: "Start collecting documents and managing billing",
      features: [
        "Quotations, invoices and receipts",
        "100 MB account storage",
        "Track up to 10 documents",
        "5 active follow-up reminders",
        "Client management and document requests",
        "Free browser PDF utilities",
        "Browser-based processing (privacy-first)",
      ],
      buttonText: "Start for Free",
      buttonLink: "/login",
      variant: "outline" as const,
    },
    {
      name: "Pro",
      price: formatPrice(currency.monthlyPrice, currency),
      period: "/month",
      yearlyPrice: new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(currency.yearlyPrice / 12),
      yearlyTotal: `${formatPrice(currency.yearlyPrice, currency)}/year`,
      description: "More capacity, electronic signatures and email workflows",
      features: [
        "Everything in Free, plus:",
        "Unlimited saved billing document count",
        "Email professional documents to clients",
        "5 GB account storage",
        "Electronic signature requests",
        "Automated document-request reminders",
        "Free browser PDF utilities remain available to everyone",
      ],
      buttonText: "Upgrade to Pro",
      buttonLink: "/checkout",
      variant: "default" as const,
      highlighted: true,
    },
    {
      name: "Enterprise",
      price: "Custom",
      description: "For large organizations",
      features: [
        "Everything in Pro",
        "Team collaboration",
        "SSO & Advanced Security",
        "API Access",
        "Custom integrations",
        "Dedicated account manager",
        "Custom SLA",
      ],
      buttonText: "Contact Sales",
      variant: "outline" as const,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />

      <main className="flex-1 container mx-auto px-4 py-16 md:py-24">
        <div className="text-center mb-16 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <h1 className="text-4xl md:text-6xl font-serif font-bold text-primary mb-6">
            Professional Documents.<br className="hidden sm:block" />
            <span className="text-primary/70">Affordable Pricing.</span>
          </h1>
          <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Start free with ten saved business documents. Upgrade to Pro for more document capacity,
            electronic signature requests and email delivery. <strong className="text-primary">Simple, transparent pricing at $10/month.</strong>
          </p>
        </div>

        <p className="text-center mb-8">All subscription prices are in USD. Manual renewal; no automatic charges.</p>
        <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
          {plans.slice(0,2).map((plan, index) => (
            <Card
              key={plan.name}
              className={`relative flex flex-col border-2 transition-all duration-300 hover:shadow-xl ${
                plan.highlighted
                  ? "border-primary shadow-lg scale-105 z-10"
                  : "border-border/50 hover:border-primary/20"
              } animate-in fade-in slide-in-from-bottom-8 duration-700 delay-${index * 100}`}
            >
              {plan.highlighted && (
                <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground px-4 py-1 rounded-full text-xs font-bold uppercase tracking-wider flex items-center gap-1 shadow-md">
                  <Sparkles className="h-3 w-3" /> Most Popular
                </div>
              )}

              <CardHeader className="pt-10">
                <CardTitle className="font-serif text-2xl">{plan.name}</CardTitle>
                <CardDescription className="text-muted-foreground">{plan.description}</CardDescription>
              </CardHeader>

              <CardContent className="flex-1">
                <div className="mb-8">
                  <span className="text-4xl font-bold text-primary">{plan.price}</span>
                  {plan.period && <span className="text-muted-foreground ml-1">{plan.period}</span>}
                  {(plan as any).yearlyPrice && (
                    <div className="mt-2 text-sm text-muted-foreground">
                      or <span className="font-semibold text-primary">{(plan as any).yearlyPrice}/month</span> billed annually
                      <div className="text-xs mt-1">({(plan as any).yearlyTotal} - Save 17%)</div>
                    </div>
                  )}
                </div>

                <ul className="space-y-4">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-3 text-sm text-primary/80">
                      <div className="h-5 w-5 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Check className="h-3 w-3 text-primary" />
                      </div>
                      {feature}
                    </li>
                  ))}
                </ul>
              </CardContent>

              <CardFooter className="pb-10">
                {plan.buttonLink ? (
                  <Link href={plan.buttonLink} className="w-full">
                    <Button
                      variant={plan.variant}
                      className="w-full h-12 text-base"
                      size="lg"
                    >
                      {plan.buttonText}
                    </Button>
                  </Link>
                ) : (
                  <Button
                    variant={plan.variant}
                    className="w-full h-12 text-base"
                    size="lg"
                  >
                    {plan.buttonText}
                  </Button>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>

        {/* Competitive Comparison */}
        <div className="mt-20 max-w-5xl mx-auto">
          <h2 className="text-3xl font-serif font-bold text-center text-primary mb-12">Why choose ClientDocs?</h2>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-secondary/20 rounded-xl p-6 border border-border/50">
              <div className="text-4xl font-bold text-primary mb-2">$10</div>
              <div className="text-sm font-semibold text-primary/80 mb-2">Pro Monthly (USD)</div>
              <p className="text-xs text-muted-foreground">Simple, transparent pricing with no hidden fees or enterprise bloat</p>
            </div>
            <div className="bg-secondary/20 rounded-xl p-6 border border-border/50">
              <div className="text-4xl font-bold text-primary mb-2">10</div>
              <div className="text-sm font-semibold text-primary/80 mb-2">Saved Documents on Free</div>
              <p className="text-xs text-muted-foreground">Create quotations, invoices and receipts within the combined Free allowance.</p>
            </div>
            <div className="bg-secondary/20 rounded-xl p-6 border border-border/50">
              <div className="text-4xl font-bold text-primary mb-2">100%</div>
              <div className="text-sm font-semibold text-primary/80 mb-2">Privacy-first processing</div>
              <p className="text-xs text-muted-foreground">
                PDF content is processed in your browser; account records and tracking data are stored
                securely on our servers.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-16 max-w-3xl mx-auto bg-secondary/30 rounded-2xl p-8 md:p-12 text-center border border-border/50 animate-in fade-in duration-1000 delay-500">
           <h3 className="text-2xl font-serif font-bold text-primary mb-4">Privacy is not a premium feature.</h3>
           <p className="text-muted-foreground leading-relaxed">
             Browser-local PDF tools keep selected files on your device. Cloud actions such as email
             transmit the document content needed to provide the requested service. Account and workflow
             records are stored on our servers.
           </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
