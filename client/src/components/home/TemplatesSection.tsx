import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { FileText } from "lucide-react";

export function TemplatesSection() {
  return (
    <section className="py-12 md:py-16 bg-secondary/30 overflow-hidden">
      <div className="container mx-auto px-4 md:px-6 max-w-7xl">
        <div className="flex flex-col lg:flex-row-reverse items-center gap-12 lg:gap-16">
          {/* Content */}
          <div className="lg:w-1/2 space-y-4 md:space-y-6">
            <div className="inline-block px-3 py-1 rounded-full bg-primary/5 text-primary text-xs md:text-sm font-medium">
              Professional Templates
            </div>
            
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-serif font-bold text-primary leading-tight">
              Designed to Win Business.
            </h2>
            
            <p className="text-sm md:text-base lg:text-lg text-muted-foreground leading-relaxed">
              Create polished quotations, invoices, and payment receipts that look as good as your work. Clean typography, consistent spacing, and
              clear hierarchy make your documents stand out.
            </p>
            
            {/* Template List */}
            <ul className="space-y-3 pt-2 md:pt-4">
              {[
                { name: 'Invoices & Quotations', badge: '1 Free Each' },
                { name: 'Payment Receipts', badge: 'Included' },
                { name: 'Quotations', badge: 'Available' },
                { name: 'Invoices', badge: 'Pro' },

              ].map((item) => (
                <li key={item.name} className="flex items-center justify-between text-sm md:text-base text-primary/80 font-medium">
                  <div className="flex items-center">
                    <div className="h-1.5 w-1.5 rounded-full bg-primary mr-3"></div>
                    {item.name}
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    item.badge.includes('Free')
                      ? 'bg-green-500/10 text-green-600' 
                      : 'bg-amber-500/10 text-amber-600'
                  }`}>
                    {item.badge}
                  </span>
                </li>
              ))}
            </ul>
            
            {/* CTA */}
            <div className="pt-4 md:pt-6">
              <Link href="/generator">
                <Button variant="default" className="gap-2">
                  View All Templates <FileText className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
          
          {/* Template Preview Mockup */}
          <div className="lg:w-1/2 relative">
            <div className="absolute inset-0 bg-gradient-to-tr from-primary/5 to-transparent rounded-2xl transform -rotate-2"></div>
            <div className="relative bg-white dark:bg-slate-900 border-2 shadow-2xl rounded-xl p-6 md:p-8 lg:p-10 aspect-[3/4] md:aspect-[4/3] flex flex-col">
              {/* Template Header */}
              <div className="h-3 md:h-4 w-1/3 bg-slate-100 dark:bg-slate-800 rounded mb-6 md:mb-8"></div>
              
              {/* Title */}
              <div className="h-6 md:h-8 w-2/3 bg-slate-800 dark:bg-slate-200 rounded mb-3 md:mb-4"></div>
              
              {/* Subtitle Lines */}
              <div className="space-y-2 mb-6 md:mb-8">
                <div className="h-3 md:h-4 w-full bg-slate-100 dark:bg-slate-800 rounded"></div>
                <div className="h-3 md:h-4 w-full bg-slate-100 dark:bg-slate-800 rounded"></div>
                <div className="h-3 md:h-4 w-4/5 bg-slate-100 dark:bg-slate-800 rounded"></div>
              </div>
              
              {/* Content Blocks */}
              <div className="grid grid-cols-2 gap-3 md:gap-4 mb-6 md:mb-8">
                <div className="h-20 md:h-24 bg-slate-50 dark:bg-slate-800/50 rounded border border-slate-100 dark:border-slate-700"></div>
                <div className="h-20 md:h-24 bg-slate-50 dark:bg-slate-800/50 rounded border border-slate-100 dark:border-slate-700"></div>
              </div>

              {/* Footer */}
              <div className="mt-auto flex justify-between items-center pt-6 md:pt-8 border-t border-slate-100 dark:border-slate-800">
                <div className="h-6 md:h-8 w-20 md:w-24 bg-slate-100 dark:bg-slate-800 rounded"></div>
                <div className="h-6 md:h-8 w-6 md:w-8 rounded-full bg-primary/10"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
