import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Sparkles, CheckCircle2 } from "lucide-react";
import heroBg from "@/assets/hero-bg.png";

export function HeroSection() {
  return (
    <section className="relative pt-12 pb-16 md:pt-16 md:pb-20 overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 z-[-1]">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background" />
        <img 
          src={heroBg} 
          alt="Abstract background" 
          className="w-full h-full object-cover opacity-10"
        />
      </div>
      
      <div className="container mx-auto px-4 md:px-6 max-w-7xl text-center">
        {/* Badge */}
        <div className="inline-flex items-center rounded-full border border-primary/10 bg-secondary/50 px-3 py-1 text-sm font-medium text-primary mb-6 md:mb-8 backdrop-blur-sm animate-in fade-in slide-in-from-bottom-4 duration-500">
          <span className="flex h-2 w-2 rounded-full bg-primary mr-2 animate-pulse"></span>
          Privacy-First Document & Workflow Toolkit
        </div>
        
        {/* Main Heading */}
        <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-serif font-bold tracking-tight text-primary mb-3 md:mb-4 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100 max-w-4xl mx-auto leading-tight">
          Stop Losing Deals to <br className="hidden sm:block" />
          <span className="text-primary/70">Scattered Client Paperwork</span>
        </h1>
        
        {/* Subheading */}
        <p className="text-base sm:text-lg md:text-xl text-muted-foreground mb-6 md:mb-8 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200 leading-relaxed">
          Collect client files, create quotations and invoices, and record payments.
          Track document status, organize client work, and export polished PDFs.
        </p>
        
        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 md:gap-4 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300 mb-8 md:mb-12">
          <Link href="/generator">
            <Button size="lg" className="w-full sm:w-auto h-11 md:h-12 px-6 md:px-8 text-sm md:text-base shadow-lg hover:shadow-xl transition-all duration-300">
              Start Free <Sparkles className="ml-2 h-4 w-4" />
            </Button>
          </Link>
          <Link href="/documents">
            <Button variant="outline" size="lg" className="w-full sm:w-auto h-11 md:h-12 px-6 md:px-8 text-sm md:text-base bg-background/50 backdrop-blur-sm">
              Track Documents
            </Button>
          </Link>
        </div>

        {/* Trust Indicators */}
        <div className="flex flex-col sm:flex-row justify-center items-center gap-4 sm:gap-6 md:gap-8 text-muted-foreground/60 animate-in fade-in duration-1000 delay-500">
          <div className="flex items-center gap-2 text-xs md:text-sm">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" /> 
            Free to Start
          </div>
          <div className="flex items-center gap-2 text-xs md:text-sm">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" /> 
            Clear Privacy Controls
          </div>
          <div className="flex items-center gap-2 text-xs md:text-sm">
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" /> 
            Professional Templates
          </div>
        </div>
      </div>
    </section>
  );
}
