import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import { Button } from "@/components/ui/button";
import { Check, Shield, Zap } from "lucide-react";
import { type ReactNode, useEffect } from "react";
import { Link } from "wouter";

interface PdfToolShellProps {
  title: string;
  description: string;
  canonicalPath?: string;
  children: ReactNode;
}

export function PdfToolShell({ title, description, canonicalPath, children }: PdfToolShellProps) {
  useEffect(() => {
    document.title = `${title} | ClientDocs`;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    meta.content = description;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement("link"); canonical.rel = "canonical"; document.head.appendChild(canonical); }
    canonical.href = `https://clientdocs.app${canonicalPath || window.location.pathname}`;
  }, [title, description, canonicalPath]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <main className="flex-1 container mx-auto px-4 py-12">
        <div className="space-y-6">
          <div className="text-center mb-12">
            <h1 className="text-3xl md:text-5xl font-serif font-bold text-primary mb-4">{title}</h1>
            <p className="text-muted-foreground max-w-2xl mx-auto text-lg">{description}</p>
          </div>
          <div className="max-w-4xl mx-auto">
            {children}
            <p className="mt-8 text-center text-sm text-muted-foreground">Your PDF is processed in your browser and is not uploaded to ClientDocs.</p>
            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
              <FeatureInfo icon={<Shield className="h-5 w-5 text-primary" />} title="Browser-local processing" desc="PDF contents stay on your device." />
              <FeatureInfo icon={<Zap className="h-5 w-5 text-primary" />} title="No upload wait" desc="Processing runs locally in a background worker." />
              <FeatureInfo icon={<Check className="h-5 w-5 text-primary" />} title="Original page sizes" desc="Page dimensions and orientation are preserved." />
            </div>

          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

function FeatureInfo({ icon, title, desc }: { icon: ReactNode; title: string; desc: string }) {
  return <div className="flex flex-col items-center text-center p-6 bg-secondary/20 rounded-lg border border-border/50"><div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center mb-4">{icon}</div><h3 className="font-semibold mb-2">{title}</h3><p className="text-sm text-muted-foreground">{desc}</p></div>;
}
