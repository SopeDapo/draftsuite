import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { FileText, Files } from "lucide-react";

export function Navbar() {
  const [location] = useLocation();

  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-2">
          <div className="bg-primary text-primary-foreground p-1.5 rounded-md">
            <FileText className="h-5 w-5" />
          </div>
          <span className="font-serif text-xl font-bold tracking-tight">DraftSuite</span>
        </Link>

        <div className="hidden md:flex items-center space-x-6 text-sm font-medium">
          <Link href="/generator" className={`transition-colors hover:text-primary ${location === "/generator" ? "text-primary" : "text-muted-foreground"}`}>
            Proposal Generator
          </Link>
          <Link href="/pdf-tools" className={`transition-colors hover:text-primary ${location === "/pdf-tools" ? "text-primary" : "text-muted-foreground"}`}>
            PDF Toolkit
          </Link>
          <Link href="/pricing" className={`transition-colors hover:text-primary ${location === "/pricing" ? "text-primary" : "text-muted-foreground"}`}>
            Pricing
          </Link>
        </div>

        <div className="flex items-center space-x-4">
          <Link href="/login" className="text-sm font-medium text-muted-foreground hover:text-primary hidden sm:block">
            Log in
          </Link>
          <Link href="/generator">
            <Button size="sm" className="font-medium">
              Get Started
            </Button>
          </Link>
        </div>
      </div>
    </nav>
  );
}
