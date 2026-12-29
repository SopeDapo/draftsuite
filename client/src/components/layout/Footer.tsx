import { FileText, Twitter, Linkedin, Github } from "lucide-react";
import { Link } from "wouter";

export function Footer() {
  return (
    <footer className="bg-primary text-primary-foreground py-12 border-t border-white/10">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-4">
            <div className="flex items-center space-x-2">
              <div className="bg-white text-primary p-1.5 rounded-md">
                <FileText className="h-5 w-5" />
              </div>
              <span className="font-serif text-xl font-bold tracking-tight">ClientDocs</span>
            </div>
            <p className="text-primary-foreground/70 text-sm leading-relaxed max-w-xs">
              Professional client documents for freelancers and small businesses. Privacy-first, fast, and simple.
            </p>
          </div>

          <div>
            <h4 className="font-serif font-semibold mb-4 text-white">Product</h4>
            <ul className="space-y-2 text-sm text-primary-foreground/70">
              <li><Link href="/generator" className="hover:text-white transition-colors">Billing Documents</Link></li>
              <li><Link href="/pdf-tools" className="hover:text-white transition-colors">PDF Toolkit</Link></li>
              <li><Link href="/pricing" className="hover:text-white transition-colors">Pricing</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif font-semibold mb-4 text-white">Company</h4>
            <ul className="space-y-2 text-sm text-primary-foreground/70">
              <li><Link href="/about" className="hover:text-white transition-colors">About Us</Link></li>
              <li><Link href="/contact" className="hover:text-white transition-colors">Contact</Link></li>
              <li><Link href="/pricing" className="hover:text-white transition-colors">Pricing</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="font-serif font-semibold mb-4 text-white">Legal</h4>
            <ul className="space-y-2 text-sm text-primary-foreground/70">
              <li><Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-white transition-colors">Terms of Service</Link></li>
              <li><Link href="/contact" className="hover:text-white transition-colors">Support</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center text-sm text-primary-foreground/50">
          <p>&copy; {new Date().getFullYear()} ClientDocs. All rights reserved.</p>
          <div className="flex space-x-6 mt-4 md:mt-0">
            <a href="#" className="hover:text-white transition-colors"><Twitter className="h-4 w-4" /></a>
            <a href="#" className="hover:text-white transition-colors"><Linkedin className="h-4 w-4" /></a>
            <a href="#" className="hover:text-white transition-colors"><Github className="h-4 w-4" /></a>
          </div>
        </div>
      </div>
    </footer>
  );
}
