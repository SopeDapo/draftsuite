import { PdfToolShell } from "@/components/pdf-tools/PdfToolShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FilePlus, Scissors, Stamp } from "lucide-react";
import { Link } from "wouter";

const tools = [
  { title: "Sign PDF", description: "Add your signature, initials, text, dates and checkboxes locally.", icon: FilePlus, href: "/pdf/sign" },
  { title: "Merge PDFs", description: "Combine PDFs into one document while preserving page order and dimensions.", icon: FilePlus, href: "/pdf-tools/merge" },
  { title: "Extract PDF Pages", description: "Create one PDF containing the pages you select.", icon: Scissors, href: "/pdf-tools/extract" },
  { title: "Add Watermark", description: "Add a diagonal text watermark to every page.", icon: Stamp, href: "/pdf-tools/watermark" },
];

export default function PdfToolsIndex() {
  return <PdfToolShell title="Free PDF Tools" description="Merge PDFs, extract pages, add a watermark, or sign PDFs privately in your browser." canonicalPath="/pdf-tools">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {tools.map(tool => { const Icon = tool.icon; return <Card key={tool.href} className="hover:border-primary/30 transition-colors"><CardContent className="p-6"><div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4"><Icon className="h-6 w-6 text-primary" /></div><h2 className="text-lg font-semibold">{tool.title}</h2><p className="text-sm text-muted-foreground my-3">{tool.description}</p><Link href={tool.href}><Button variant="outline" size="sm">Open Tool</Button></Link></CardContent></Card>; })}
    </div>
  </PdfToolShell>;
}
