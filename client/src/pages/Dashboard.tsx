import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Plus, Clock, FilePlus, Scissors, Stamp, LayoutDashboard } from "lucide-react";
import { Link } from "wouter";

export default function Dashboard() {
  // Mock data for recent drafts
  const drafts = [
    { id: "1", title: "Project Alpha Proposal", type: "Proposal", date: "2 hours ago" },
    { id: "2", title: "Standard NDA - Client X", type: "NDA", date: "Yesterday" },
    { id: "3", title: "Invoice #2024-042", type: "Invoice", date: "3 days ago" },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-serif font-bold text-primary flex items-center gap-3">
              <LayoutDashboard className="h-8 w-8 text-primary/40" /> Dashboard
            </h1>
            <p className="text-muted-foreground mt-1 text-sm md:text-base">Welcome back. Your documents are stored safely on this device.</p>
          </div>
          <Link href="/generator">
            <Button className="gap-2">
              <Plus className="h-4 w-4" /> Create New
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <QuickActionCard 
            icon={<FilePlus className="h-6 w-6" />}
            title="Proposal"
            desc="Generate a new proposal"
            link="/generator"
          />
          <QuickActionCard 
            icon={<Scissors className="h-6 w-6" />}
            title="Split PDF"
            desc="Extract pages from PDF"
            link="/pdf-tools"
          />
          <QuickActionCard 
            icon={<Stamp className="h-6 w-6" />}
            title="Watermark"
            desc="Secure your documents"
            link="/pdf-tools"
          />
        </div>

        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-serif font-bold text-primary flex items-center gap-2">
              <Clock className="h-5 w-5 text-muted-foreground" /> Recent Drafts
            </h2>
            <Button variant="ghost" size="sm" className="text-muted-foreground">View All</Button>
          </div>

          {drafts.length > 0 ? (
            <div className="grid gap-4">
              {drafts.map((draft) => (
                <Card key={draft.id} className="hover:border-primary/30 transition-colors cursor-pointer group">
                  <CardContent className="p-4 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded bg-secondary flex items-center justify-center text-primary/60 group-hover:bg-primary/10 group-hover:text-primary transition-colors">
                        <FileText className="h-5 w-5" />
                      </div>
                      <div>
                        <h4 className="font-medium text-primary">{draft.title}</h4>
                        <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                          <span>{draft.type}</span>
                          <span>•</span>
                          <span>{draft.date}</span>
                        </div>
                      </div>
                    </div>
                    <Button variant="ghost" size="sm">Edit</Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="border-dashed py-12">
              <CardContent className="flex flex-col items-center text-center">
                <FileText className="h-12 w-12 text-muted-foreground/20 mb-4" />
                <p className="text-muted-foreground">No drafts found. Start by creating a new document.</p>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

function QuickActionCard({ icon, title, desc, link }: { icon: React.ReactNode, title: string, desc: string, link: string }) {
  return (
    <Link href={link}>
      <Card className="hover:shadow-md transition-all cursor-pointer border-border/50 group">
        <CardHeader className="flex flex-row items-center gap-4 pb-2">
          <div className="p-2 rounded-lg bg-primary/5 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
            {icon}
          </div>
          <div>
            <CardTitle className="text-base font-serif">{title}</CardTitle>
            <p className="text-xs text-muted-foreground">{desc}</p>
          </div>
        </CardHeader>
      </Card>
    </Link>
  );
}
