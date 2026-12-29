import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { FileText, LogOut, User, Menu, X } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/useAuth";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

export function Navbar() {
  const [location] = useLocation();
  const { user, isAuthenticated, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center space-x-2">
          <div className="bg-primary text-primary-foreground p-1.5 rounded-md">
            <FileText className="h-5 w-5" />
          </div>
          <span className="font-serif text-xl font-bold tracking-tight">ClientDocs</span>
        </Link>

        <div className="hidden md:flex items-center space-x-6 text-sm font-medium">
          {isAuthenticated ? (
            <>
              <Link href="/dashboard" className={`transition-colors hover:text-primary ${location === "/dashboard" ? "text-primary" : "text-muted-foreground"}`}>
                Dashboard
              </Link>
              <Link href="/clients" className={`transition-colors hover:text-primary ${location === "/clients" ? "text-primary" : "text-muted-foreground"}`}>
                Clients
              </Link>
              <Link href="/requests" className={`transition-colors hover:text-primary ${location === "/requests" ? "text-primary" : "text-muted-foreground"}`}>
                Document requests
              </Link>
              <Link href="/billing/invoices" className={`transition-colors hover:text-primary ${location === "/billing/invoices" ? "text-primary" : "text-muted-foreground"}`}>
                Billing
              </Link>
              <Link href="/pdf-tools" className={`transition-colors hover:text-primary ${location.startsWith("/pdf-tools") ? "text-primary" : "text-muted-foreground"}`}>
                PDF Tools
              </Link>
            </>
          ) : (
            <>
              <Link href="/" className={`transition-colors hover:text-primary ${location === "/" ? "text-primary" : "text-muted-foreground"}`}>
                Home
              </Link>
              <Link href="/pricing" className={`transition-colors hover:text-primary ${location === "/pricing" ? "text-primary" : "text-muted-foreground"}`}>
                Pricing
              </Link>
              <Link href="/about" className={`transition-colors hover:text-primary ${location === "/about" ? "text-primary" : "text-muted-foreground"}`}>
                About
              </Link>
              <Link href="/contact" className={`transition-colors hover:text-primary ${location === "/contact" ? "text-primary" : "text-muted-foreground"}`}>
                Contact
              </Link>
              <Link href="/pdf-tools" className={`transition-colors hover:text-primary ${location.startsWith("/pdf-tools") ? "text-primary" : "text-muted-foreground"}`}>
                PDF Tools
              </Link>
            </>
          )}
        </div>

        <div className="flex items-center space-x-4">
          {/* Mobile Menu */}
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild className="md:hidden">
              <Button variant="ghost" size="icon" aria-label="Open navigation">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[min(320px,90vw)] overflow-y-auto">
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  <div className="bg-primary text-primary-foreground p-1.5 rounded-md">
                    <FileText className="h-5 w-5" />
                  </div>
                  <span className="font-serif text-xl font-bold">ClientDocs</span>
                </SheetTitle>
              </SheetHeader>
              
              <div className="mt-8 flex flex-col space-y-4">
                {isAuthenticated ? (
                  <>
                    <Link href="/dashboard" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start">
                        Dashboard
                      </Button>
                    </Link>
                    <Link href="/clients" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start">
                        Clients
                      </Button>
                    </Link>
                    <Link href="/requests" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start">
                        Document requests
                      </Button>
                    </Link>
                    <Link href="/billing/invoices" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start">
                        Billing
                      </Button>
                    </Link>
                    <Link href="/pdf-tools" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start">
                        PDF Tools
                      </Button>
                    </Link>
                    <div className="border-t pt-4 mt-4">
                      <Link href="/pricing" onClick={() => setMobileMenuOpen(false)}>
                        <Button variant="ghost" className="w-full justify-start">
                          Pricing
                        </Button>
                      </Link>
                    </div>
                    {user && (
                      <div className="border-t pt-4 mt-4">
                        <div className="px-4 py-2 text-sm text-muted-foreground">
                          <p className="font-medium">{user.displayName || "User"}</p>
                          <p className="text-xs">{user.email}</p>
                        </div>
                        <Button 
                          variant="ghost" 
                          className="w-full justify-start text-red-600 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                          onClick={() => {
                            setMobileMenuOpen(false);
                            logout();
                          }}
                        >
                          <LogOut className="mr-2 h-4 w-4" />
                          Logout
                        </Button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <Link href="/" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start">
                        Home
                      </Button>
                    </Link>
                    <Link href="/pricing" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start">
                        Pricing
                      </Button>
                    </Link>
                    <Link href="/about" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start">
                        About
                      </Button>
                    </Link>
                    <Link href="/contact" onClick={() => setMobileMenuOpen(false)}>
                      <Button variant="ghost" className="w-full justify-start">
                        Contact
                      </Button>
                    </Link>
                    <Link href="/pdf-tools" onClick={() => setMobileMenuOpen(false)}><Button variant="ghost" className="w-full justify-start">PDF Tools</Button></Link>
                    <div className="border-t pt-4 mt-4">
                      <Link href="/login" onClick={() => setMobileMenuOpen(false)}>
                        <Button className="w-full">
                          Sign In
                        </Button>
                      </Link>
                    </div>
                  </>
                )}
              </div>
            </SheetContent>
          </Sheet>

          <ThemeToggle />
          
          {isAuthenticated && user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-9 w-9 rounded-full">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={user.avatar || undefined} alt={user.displayName || "User"} />
                    <AvatarFallback>
                      {user.displayName?.charAt(0).toUpperCase() || user.email?.charAt(0).toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{user.displayName || "User"}</p>
                    <p className="text-xs leading-none text-muted-foreground">{user.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => window.location.href = "/dashboard"}>
                  <User className="mr-2 h-4 w-4" />
                  Dashboard
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={logout}>
                  <LogOut className="mr-2 h-4 w-4" />
                  Logout
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link href="/login">
              <Button size="sm" className="font-medium">
                Sign In
              </Button>
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}
