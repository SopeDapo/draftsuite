import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "wouter";
import { FilePlus, Scissors, Stamp, Shield, Zap, CheckCircle2 } from "lucide-react";

export function PDFToolsSection() {
  return (
    <section className="py-12 md:py-16 overflow-hidden">
      <div className="container mx-auto px-4 md:px-6 max-w-7xl">
        <div className="flex flex-col lg:flex-row items-center gap-12 lg:gap-16">
          {/* Visual/Illustration */}
          <div className="lg:w-1/2 relative order-2 lg:order-1">
            <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent rounded-2xl transform -rotate-3"></div>
            <div className="relative bg-background border-2 shadow-2xl rounded-xl p-6 md:p-8 lg:p-10">
              {/* PDF Tools Visual */}
              <div className="space-y-6">
                {/* Merge Tool */}
                <div className="flex items-center gap-4 p-4 rounded-lg bg-primary/5 border border-primary/10">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <FilePlus className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-sm md:text-base text-foreground mb-1">Merge PDFs</h4>
                    <p className="text-xs text-muted-foreground">Combine multiple PDFs into one file</p>
                  </div>
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                </div>

                {/* Split Tool */}
                <div className="flex items-center gap-4 p-4 rounded-lg bg-secondary/50 border">
                  <div className="h-12 w-12 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                    <Scissors className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-sm md:text-base text-foreground mb-1 flex items-center gap-2">
                      Extract PDF Pages
                    </h4>
                    <p className="text-xs text-muted-foreground">Create one PDF from selected pages</p>
                  </div>
                </div>

                {/* Watermark Tool */}
                <div className="flex items-center gap-4 p-4 rounded-lg bg-secondary/50 border">
                  <div className="h-12 w-12 rounded-full bg-secondary flex items-center justify-center flex-shrink-0">
                    <Stamp className="h-6 w-6 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-sm md:text-base text-foreground mb-1 flex items-center gap-2">
                      Add Watermarks
                    </h4>
                    <p className="text-xs text-muted-foreground">Protect your documents with custom watermarks</p>
                  </div>
                </div>
              </div>

              {/* Privacy Badge */}
              <div className="mt-6 p-4 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-900/30">
                <div className="flex items-center gap-3">
                  <Shield className="h-5 w-5 text-green-600 flex-shrink-0" />
                  <div>
                    <p className="text-xs md:text-sm font-medium text-green-900 dark:text-green-100">
                      PDFs Processed Locally
                    </p>
                    <p className="text-xs text-green-700 dark:text-green-300 mt-0.5">
                      Your PDF content never leaves your browser
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="lg:w-1/2 space-y-4 md:space-y-6 order-1 lg:order-2">
            <div className="inline-block px-3 py-1 rounded-full bg-primary/5 text-primary text-xs md:text-sm font-medium">
              PDF Toolkit
            </div>
            
            <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-serif font-bold text-primary leading-tight">
              Powerful PDF Tools <br className="hidden sm:block" />
              Right in Your Browser.
            </h2>
            
            <p className="text-sm md:text-base lg:text-lg text-muted-foreground leading-relaxed">
              Process PDFs without uploading file contents to ClientDocs. Merge files, extract selected pages, sign PDFs, and add text watermarks privately in your browser.
            </p>
            
            {/* Features List */}
            <ul className="space-y-3 md:space-y-4 pt-2 md:pt-4">
              {[
                { icon: Zap, text: 'Instant processing - no uploads, no waiting' },
                { icon: Shield, text: 'PDF content never leaves your browser' },
                { icon: FilePlus, text: 'Merge PDFs in your chosen order' },
                { icon: Scissors, text: 'Extract selected pages into one PDF' },
                { icon: Stamp, text: 'Add text watermarks to every page' },
                { icon: FilePlus, text: 'Sign PDFs locally, without an account' },
              ].map((item, index) => (
                <li key={index} className="flex items-start text-sm md:text-base text-primary/80 font-medium">
                  <item.icon className="h-4 w-4 md:h-5 md:w-5 text-primary mr-3 mt-0.5 flex-shrink-0" />
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>
            
            {/* CTA */}
            <div className="pt-4 md:pt-6 flex flex-col sm:flex-row gap-3">
              <Link href="/pdf-tools">
                <Button variant="default" className="w-full sm:w-auto gap-2">
                  Try PDF Tools Free
                </Button>
              </Link>
            </div>
            
            {/* Note */}
            <p className="text-xs md:text-sm text-muted-foreground pt-2">
              No signup or upload required. Browser-safe workload limits apply.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
