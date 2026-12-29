import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { ArrowRight, Sparkles } from "lucide-react";

export function CTASection() {
  return (
    <section className="py-12 md:py-16">
      <div className="container mx-auto px-4 md:px-6 max-w-7xl">
        <div className="relative overflow-hidden rounded-2xl md:rounded-3xl bg-gradient-to-br from-primary via-primary to-primary/90 dark:from-primary/80 dark:via-primary/70 dark:to-primary/60 p-8 md:p-12 text-center">
          {/* Background Pattern */}
          <div className="absolute inset-0 opacity-10 dark:opacity-5">
            <div className="absolute inset-0" style={{
              backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)',
              backgroundSize: '32px 32px'
            }}></div>
          </div>
          
          {/* Content */}
          <div className="relative z-10 max-w-3xl mx-auto">
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-white dark:text-white mb-3 md:mb-4 leading-tight">
              Ready to Streamline Your <br className="hidden sm:block" />
              Document Workflow?
            </h2>
            
            <p className="text-sm md:text-base lg:text-lg text-white/90 dark:text-white/95 mb-6 md:mb-8 max-w-2xl mx-auto leading-relaxed">
              Start creating professional documents and tracking your business workflow today. 
              Free to start, unlimited with Pro.
            </p>
            
            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 md:gap-4">
              <Link href="/generator">
                <Button 
                  size="lg" 
                  className="w-full sm:w-auto h-11 md:h-12 px-6 md:px-8 text-sm md:text-base shadow-lg hover:shadow-xl transition-all duration-300"
                >
                  Get Started Free <Sparkles className="ml-2 h-4 w-4" />
                </Button>
              </Link>
              <Link href="/pricing">
                <Button 
                  size="lg" 
                  variant="outline"
                  className="w-full sm:w-auto h-11 md:h-12 px-6 md:px-8 text-sm md:text-base bg-background/50 backdrop-blur-sm"
                >
                  View Pricing <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
            
            {/* Trust Badge */}
            <p className="text-xs md:text-sm text-white/70 dark:text-white/80 mt-6 md:mt-8">
              No credit card required • Cancel anytime • Your data stays private
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
