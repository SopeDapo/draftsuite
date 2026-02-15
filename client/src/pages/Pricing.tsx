import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Check, Sparkles } from "lucide-react";
import { Link } from "wouter";

export default function Pricing() {
  const plans = [
    {
      name: "Free",
      price: "$0",
      description: "For individuals and side projects",
      features: [
        "1 Document Template",
        "Merge PDF only",
        "Watermark auto-applied",
        "3 Exports per day",
        "Browser-based processing",
      ],
      buttonText: "Start for Free",
      variant: "outline" as const,
    },
    {
      name: "Pro",
      price: "$12",
      period: "/month",
      description: "For professionals and small teams",
      features: [
        "All Document Templates",
        "Unlimited Exports",
        "No Watermarks",
        "Split & Watermark Tools",
        "Custom Branding & Logos",
        "Priority Support",
      ],
      buttonText: "Upgrade to Pro",
      variant: "default" as const,
      highlighted: true,
    },
    {
      name: "Enterprise",
      price: "Custom",
      description: "For large organizations",
      features: [
        "Unlimited everything",
        "Team collaboration",
        "SSO & Advanced Security",
        "API Access (Coming Soon)",
        "Dedicated Account Manager",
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
          <h1 className="text-4xl md:text-6xl font-serif font-bold text-primary mb-6">Simple, Transparent Pricing</h1>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
            Choose the plan that's right for your business. Start for free and upgrade as you grow.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {plans.map((plan, index) => (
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
                <Button 
                  variant={plan.variant} 
                  className="w-full h-12 text-base"
                  size="lg"
                >
                  {plan.buttonText}
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>

        <div className="mt-24 max-w-3xl mx-auto bg-secondary/30 rounded-2xl p-8 md:p-12 text-center border border-border/50 animate-in fade-in duration-1000 delay-500">
           <h3 className="text-2xl font-serif font-bold text-primary mb-4">Privacy is not a premium feature.</h3>
           <p className="text-muted-foreground leading-relaxed">
             Regardless of your plan, DraftSuite never stores your sensitive documents. All processing is done client-side, ensuring your business data stays yours alone.
           </p>
        </div>
      </main>

      <Footer />
    </div>
  );
}
