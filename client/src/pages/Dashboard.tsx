import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText, Plus, Clock, FilePlus, Scissors, Stamp, LayoutDashboard, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

export default function Dashboard() {
  const { drafts, loading, remove } = useDraftStorage();
  const { toast } = useToast();

  const handleDeleteDraft = (id: string, title: string) => {
    if (confirm(`Delete "${title}"?`)) {
      const success = remove(id);
      if (success) {
        toast({
          title: "Draft deleted",
          description: "The draft has been removed.",
        });
      }
    }
  };

  const getTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      "proposal": "Proposal",
      "service-agreement": "Service Agreement",
      "nda": "NDA",
      "invoice": "Invoice",
      "quotation": "Quotation",
    };
    return labels[type] || type;
  };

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

          {loading ? (
            <Card className="py-12">
              <CardContent className="flex flex-col items-center text-center">
                <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mb-4"></div>
                <p className="text-muted-foreground">Loading drafts...</p>
              </CardContent>
            </Card>
          ) : drafts.length > 0 ? (
            <div className="grid gap-4">
              {drafts.slice(0, 5).map((draft) => (
                <Card key={draft.id} className="hover:border-primary/30 transition-colors group">
                  <CardContent className="p-4 flex items-center justify-between">
                    <Link href={`/generator?draft=${draft.id}`}>
                      <div className="flex items-center gap-3 flex-1 cursor-pointer">
                        <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <FileText className="h-5 w-5" />
                        </div>
                        <div>
                          <h4 className="font-medium text-primary">{draft.title}</h4>
                          <div className="flex gap-3 text-xs text-muted-foreground mt-1">
                            <span>{getTypeLabel(draft.type)}</span>
                            <span>•</span>
                            <span>{formatDistanceToNow(new Date(draft.updatedAt), { addSuffix: true })}</span>
                          </div>
                        </div>
                      </div>
                    </Link>
                    <div className="flex gap-2">
                      <Link href={`/generator?draft=${draft.id}`}>
                        <Button variant="ghost" size="sm">Edit</Button>
                      </Link>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={(e) => {
                          e.preventDefault();
                          handleDeleteDraft(draft.id, draft.title);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="border-dashed py-12">
              <CardContent className="flex flex-col items-center text-center">
                <FileText className="h-12 w-12 text-muted-foreground/20 mb-4" />
                <p className="text-muted-foreground">No drafts found. Start by creating a new document.</p>
                <Link href="/generator">
                  <Button className="mt-4">Create Your First Draft</Button>
                </Link>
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
