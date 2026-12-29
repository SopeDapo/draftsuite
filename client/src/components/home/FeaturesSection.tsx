import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";
import { FileText, Zap, Shield, Bell, Users, TrendingUp } from "lucide-react";

interface FeatureCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  link: string;
  badge?: string;
}

function FeatureCard({ icon, title, description, link, badge }: FeatureCardProps) {
  return (
    <Card className="border-none shadow-md hover:shadow-xl transition-all duration-300 group bg-background h-full">
      <CardContent className="pt-6 md:pt-8 px-6 md:px-8 pb-6 md:pb-8">
        <div className="flex items-start justify-between mb-4 md:mb-6">
          <div className="p-2.5 md:p-3 bg-primary/5 rounded-xl w-fit group-hover:bg-primary/10 transition-colors">
            {icon}
          </div>
          {badge && (
            <span className="text-xs font-medium px-2 py-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400">
              {badge}
            </span>
          )}
        </div>
        <h3 className="text-lg md:text-xl font-serif font-bold text-primary mb-2 md:mb-3">{title}</h3>
        <p className="text-sm md:text-base text-muted-foreground leading-relaxed mb-4 md:mb-6">
          {description}
        </p>
        <Link href={link} className="text-sm font-medium text-primary hover:underline underline-offset-4 flex items-center">
          Learn more <span className="ml-1 transition-transform group-hover:translate-x-1">&rarr;</span>
        </Link>
      </CardContent>
    </Card>
  );
}

export function FeaturesSection() {
  return (
    <section className="py-12 md:py-16 bg-secondary/30">
      <div className="container mx-auto px-4 md:px-6 max-w-7xl">
        {/* Section Header */}
        <div className="text-center mb-8 md:mb-12">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-primary mb-3 md:mb-4">
            Everything You Need to Run Your Business
          </h2>
          <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            From document generation to client tracking, ClientDocs combines powerful tools 
            in one privacy-first platform.
          </p>
        </div>
        
        {/* Features Grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 md:gap-8">
          <FeatureCard 
            icon={<FileText className="h-6 w-6 md:h-8 md:w-8 text-primary" />}
            title="Quotations & Invoices"
            description="Create quotations and invoices, then generate receipts for paid invoices."
            link="/generator"
          />
          
          <FeatureCard 
            icon={<Bell className="h-6 w-6 md:h-8 md:w-8 text-primary" />}
            title="Document Tracking"
            description="Track document status, set due dates, and monitor progress. Never lose sight of important deals or pending signatures."
            link="/documents"
            badge="New"
          />
          
          <FeatureCard 
            icon={<Users className="h-6 w-6 md:h-8 md:w-8 text-primary" />}
            title="Client Management"
            description="Organize documents by client, view all work at a glance, and identify overdue items. Perfect for managing multiple relationships."
            link="/documents"
            badge="Pro"
          />
          
          <FeatureCard 
            icon={<TrendingUp className="h-6 w-6 md:h-8 md:w-8 text-primary" />}
            title="Follow-up Reminders"
            description="Set automated reminders for payments, signatures, and follow-ups. Never miss an opportunity with smart continuity suggestions."
            link="/follow-ups"
            badge="New"
          />
          
          <FeatureCard 
            icon={<Zap className="h-6 w-6 md:h-8 md:w-8 text-primary" />}
            title="PDF Toolkit"
            description="Merge, split, and watermark PDFs locally in your browser without uploading those files to ClientDocs."
            link="/pdf-tools"
          />
          
          <FeatureCard
            icon={<Shield className="h-6 w-6 md:h-8 md:w-8 text-primary" />}
            title="Privacy First"
            description="PDF tools process files in your browser. Cloud features such as email may transmit document content to ClientDocs infrastructure."
            link="/privacy"
          />
        </div>
      </div>
    </section>
  );
}
