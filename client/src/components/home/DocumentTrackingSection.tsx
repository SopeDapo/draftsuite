import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { CheckCircle2, Clock, Bell, Users, BarChart3, Copy } from "lucide-react";

export function DocumentTrackingSection() {
  return (
    <section className="py-12 md:py-16 overflow-hidden">
      <div className="container mx-auto px-4 md:px-6 max-w-7xl">
        <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-16">
          {/* Content */}
          <div className="lg:w-1/2 space-y-4 md:space-y-6">
            <div className="inline-block px-3 py-1 rounded-full bg-primary/5 text-primary text-xs md:text-sm font-medium">
              Document Tracking & Workflow
            </div>
            
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-serif font-bold text-primary leading-tight">
              Never Lose Track of <br className="hidden sm:block" />
              Important Documents.
            </h2>
            
            <p className="text-sm md:text-base text-muted-foreground leading-relaxed">
              After creating a document, track its status, set follow-up reminders, and organize 
              by client. ClientDocs helps you stay on top of your business without the complexity 
              of a full CRM.
            </p>
            
            {/* Feature List */}
            <ul className="space-y-3 md:space-y-4 pt-2 md:pt-4">
              {[
                { icon: Clock, text: 'Track document status and email opens' },
                { icon: Bell, text: 'Set follow-up reminders with smart suggestions' },
                { icon: Users, text: 'Organize documents by client (Pro)' },
                { icon: BarChart3, text: 'View completion rates and insights (Pro)' },
                { icon: Copy, text: 'Duplicate documents for recurring work' },
              ].map((item, index) => (
                <li key={index} className="flex items-start text-sm md:text-base text-primary/80 font-medium">
                  <item.icon className="h-4 w-4 md:h-5 md:w-5 text-primary mr-3 mt-0.5 flex-shrink-0" />
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
            
            {/* CTA */}
            <div className="pt-4 md:pt-6 flex flex-col sm:flex-row gap-3">
              <Link href="/documents">
                <Button variant="default" className="w-full sm:w-auto gap-2">
                  Try Document Tracking
                </Button>
              </Link>
              <Link href="/pricing">
                <Button variant="outline" className="w-full sm:w-auto gap-2">
                  View Pro Features
                </Button>
              </Link>
            </div>
            
            {/* Free Tier Info */}
            <p className="text-xs md:text-sm text-muted-foreground pt-2">
              <span className="font-medium text-primary">Free:</span> Track up to 10 documents & 5 reminders. 
              <span className="font-medium text-primary ml-2">Pro:</span> Unlimited tracking & advanced features.
            </p>
          </div>
          
          {/* Visual/Mockup */}
          <div className="lg:w-1/2 relative">
            <div className="absolute inset-0 bg-gradient-to-tr from-primary/5 to-transparent rounded-2xl transform rotate-2"></div>
            <div className="relative bg-background border-2 shadow-2xl rounded-xl p-4 md:p-6 lg:p-8 space-y-4">
              {/* Header */}
              <div className="flex items-center justify-between pb-3 border-b">
                <h3 className="font-semibold text-sm md:text-base text-primary">Tracked Documents</h3>
                <span className="text-xs px-2 py-1 rounded-full bg-primary/10 text-primary font-medium">
                  7 of 10
                </span>
              </div>
              
              {/* Document Cards */}
              <div className="space-y-3">
                {/* Active Document */}
                <div className="p-3 md:p-4 rounded-lg border bg-card hover:shadow-md transition-shadow">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h4 className="font-medium text-xs md:text-sm text-foreground mb-1">Website Redesign Quotation</h4>
                      <p className="text-xs text-muted-foreground">Acme Corp • $12,500</p>
                    </div>
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-blue-500/10 text-blue-600">
                      Sent
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    <span>Follow-up in 2 days</span>
                  </div>
                </div>
                
                {/* Overdue Document */}
                <div className="p-3 md:p-4 rounded-lg border border-red-200 bg-red-50/50 dark:bg-red-950/20 dark:border-red-900/30">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h4 className="font-medium text-xs md:text-sm text-foreground mb-1">Q1 Invoice #2024-001</h4>
                      <p className="text-xs text-muted-foreground">TechStart Inc • $8,200</p>
                    </div>
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-500/10 text-red-600">
                      Overdue
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-red-600">
                    <Bell className="h-3 w-3" />
                    <span>Payment overdue by 3 days</span>
                  </div>
                </div>
                
                {/* Completed Document */}
                <div className="p-3 md:p-4 rounded-lg border bg-card/50 opacity-75">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <h4 className="font-medium text-xs md:text-sm text-foreground mb-1">Service Invoice</h4>
                      <p className="text-xs text-muted-foreground">Global Solutions • $25,000</p>
                    </div>
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-500/10 text-green-600">
                      <CheckCircle2 className="h-3 w-3 inline mr-1" />
                      Completed
                    </span>
                  </div>
                </div>
              </div>
              
              {/* Footer Stats */}
              <div className="pt-3 border-t flex items-center justify-between text-xs text-muted-foreground">
                <span>3 active • 1 overdue • 3 completed</span>
                <span className="font-medium text-green-600">70% completion rate</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
