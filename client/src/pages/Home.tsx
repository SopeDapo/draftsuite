import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { FileText, Shield, Zap, Sparkles, CheckCircle2 } from "lucide-react";
import heroBg from "@/assets/hero-bg.png";
import { Card, CardContent } from "@/components/ui/card";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      {/* Hero Section */}
      <section className="relative pt-20 pb-32 overflow-hidden">
        <div className="absolute inset-0 z-[-1]">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-background" />
          <img 
            src={heroBg} 
            alt="Abstract background" 
            className="w-full h-full object-cover opacity-10"
          />
        </div>
        
        <div className="container mx-auto px-4 text-center">
          <div className="inline-flex items-center rounded-full border border-primary/10 bg-secondary/50 px-3 py-1 text-sm font-medium text-primary mb-8 backdrop-blur-sm animate-in fade-in slide-in-from-bottom-4 duration-500">
            <span className="flex h-2 w-2 rounded-full bg-primary mr-2"></span>
            Privacy-First Document Toolkit
          </div>
          
          <h1 className="text-4xl md:text-6xl lg:text-7xl font-serif font-bold tracking-tight text-primary mb-6 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-100 max-w-4xl mx-auto leading-tight">
            Create Professional Documents <br className="hidden md:block" />
            <span className="text-primary/70">Without The Complexity.</span>
          </h1>
          
          <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto animate-in fade-in slide-in-from-bottom-8 duration-700 delay-200">
            DraftSuite is the fastest way to generate proposals, contracts, and invoices. 
            All processing happens in your browser—your data never leaves your device.
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 animate-in fade-in slide-in-from-bottom-8 duration-700 delay-300">
            <Link href="/generator">
              <Button size="lg" className="h-12 px-8 text-base shadow-lg hover:shadow-xl transition-all duration-300">
                Start Generating <Sparkles className="ml-2 h-4 w-4" />
              </Button>
            </Link>
            <Link href="/pdf-tools">
              <Button variant="outline" size="lg" className="h-12 px-8 text-base bg-background/50 backdrop-blur-sm">
                PDF Tools
              </Button>
            </Link>
          </div>

          <div className="mt-16 flex justify-center gap-8 text-muted-foreground/60 animate-in fade-in duration-1000 delay-500">
             <div className="flex items-center gap-2 text-sm"><CheckCircle2 className="h-4 w-4" /> No Signup Required</div>
             <div className="flex items-center gap-2 text-sm"><CheckCircle2 className="h-4 w-4" /> Client-Side Privacy</div>
             <div className="flex items-center gap-2 text-sm"><CheckCircle2 className="h-4 w-4" /> Professional Templates</div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-24 bg-secondary/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">Everything you need to look professional</h2>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              DraftSuite combines powerful document generation with essential PDF utilities in one cohesive workspace.
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8">
            <FeatureCard 
              icon={<FileText className="h-8 w-8 text-primary" />}
              title="Proposal Generator"
              description="Create stunning proposals, quotes, and invoices using our professional templates. Customize branding and export instantly."
              link="/generator"
            />
            <FeatureCard 
              icon={<Zap className="h-8 w-8 text-primary" />}
              title="Instant PDF Tools"
              description="Merge, split, and watermark your PDFs securely in your browser. No file uploads, no wait times."
              link="/pdf-tools"
            />
            <FeatureCard 
              icon={<Shield className="h-8 w-8 text-primary" />}
              title="Privacy First"
              description="Your sensitive business data stays on your device. We don't store your documents or client information."
              link="/privacy"
            />
          </div>
        </div>
      </section>

      {/* Templates Preview Section */}
      <section className="py-24 overflow-hidden">
        <div className="container mx-auto px-4">
           <div className="flex flex-col md:flex-row items-center gap-16">
             <div className="md:w-1/2 space-y-6">
                <div className="inline-block px-3 py-1 rounded-full bg-primary/5 text-primary text-sm font-medium">Templates</div>
                <h2 className="text-3xl md:text-4xl font-serif font-bold text-primary leading-tight">
                  Designed to Win Business.
                </h2>
                <p className="text-muted-foreground text-lg">
                  Our templates are crafted by design professionals to ensure your proposals and contracts look as good as your work. Clean typography, consistent spacing, and clear hierarchy.
                </p>
                <ul className="space-y-3 mt-4">
                  {['Business Proposals', 'Service Agreements / SLAs', 'Invoices & Quotes', 'Non-Disclosure Agreements'].map((item) => (
                    <li key={item} className="flex items-center text-primary/80 font-medium">
                      <div className="h-1.5 w-1.5 rounded-full bg-primary mr-3"></div>
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="pt-4">
                  <Link href="/generator">
                    <Button variant="outline" className="gap-2">
                      View Templates <FileText className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
             </div>
             <div className="md:w-1/2 relative">
                <div className="absolute inset-0 bg-gradient-to-tr from-primary/5 to-transparent rounded-2xl transform rotate-3"></div>
                <div className="relative bg-white border shadow-2xl rounded-lg p-6 md:p-10 aspect-[3/4] md:aspect-[4/3] flex flex-col">
                   <div className="h-4 w-1/3 bg-slate-100 rounded mb-8"></div>
                   <div className="h-8 w-2/3 bg-slate-800 rounded mb-4"></div>
                   <div className="h-4 w-full bg-slate-100 rounded mb-2"></div>
                   <div className="h-4 w-full bg-slate-100 rounded mb-2"></div>
                   <div className="h-4 w-4/5 bg-slate-100 rounded mb-8"></div>
                   
                   <div className="grid grid-cols-2 gap-4 mb-8">
                     <div className="h-24 bg-slate-50 rounded border border-slate-100"></div>
                     <div className="h-24 bg-slate-50 rounded border border-slate-100"></div>
                   </div>

                   <div className="mt-auto flex justify-between items-center pt-8 border-t border-slate-100">
                     <div className="h-8 w-24 bg-slate-100 rounded"></div>
                     <div className="h-8 w-8 rounded-full bg-primary/10"></div>
                   </div>
                </div>
             </div>
           </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

function FeatureCard({ icon, title, description, link }: { icon: React.ReactNode, title: string, description: string, link: string }) {
  return (
    <Card className="border-none shadow-md hover:shadow-xl transition-all duration-300 group bg-background">
      <CardContent className="pt-8 px-8 pb-8">
        <div className="mb-6 p-3 bg-primary/5 rounded-xl w-fit group-hover:bg-primary/10 transition-colors">
          {icon}
        </div>
        <h3 className="text-xl font-serif font-bold text-primary mb-3">{title}</h3>
        <p className="text-muted-foreground leading-relaxed mb-6">
          {description}
        </p>
        <Link href={link} className="text-sm font-medium text-primary hover:underline underline-offset-4 flex items-center">
          Learn more <span className="ml-1 transition-transform group-hover:translate-x-1">&rarr;</span>
        </Link>
      </CardContent>
    </Card>
  );
}
