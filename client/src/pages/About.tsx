import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Card, CardContent } from "@/components/ui/card";
import { Shield, Zap, Users, Heart, Target, Award } from "lucide-react";

export default function About() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      <main className="flex-1">
        {/* Hero Section */}
        <section className="py-16 md:py-24 bg-gradient-to-b from-primary/5 to-background">
          <div className="container mx-auto px-4 max-w-4xl text-center">
            <h1 className="text-4xl md:text-6xl font-serif font-bold text-primary mb-6">
              About ClientDocs
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground leading-relaxed">
              We're building the simplest way for freelancers and small businesses to create, 
              track, and manage professional client documents, without the complexity of enterprise software.
            </p>
          </div>
        </section>

        {/* Mission Section */}
        <section className="py-16 md:py-20">
          <div className="container mx-auto px-4 max-w-6xl">
            <div className="grid md:grid-cols-2 gap-12 items-center">
              <div>
                <h2 className="text-3xl md:text-4xl font-serif font-bold text-primary mb-6">
                  Our Mission
                </h2>
                <p className="text-muted-foreground leading-relaxed mb-4">
                  Every freelancer and small business owner deserves professional tools without 
                  the enterprise price tag or complexity. We believe in privacy-first software 
                  that respects your data and your time.
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  ClientDocs was built to solve a simple problem: creating professional invoices,
                  quotations, and receipts shouldn't require expensive software or complicated workflows.
                  Your document content is processed locally in your browser and never stored on our servers.
                  Account records, document tracking, reminders, and signatures are stored securely in the cloud
                  so you can run your business.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Card className="border-primary/20">
                  <CardContent className="p-6 text-center">
                    <Target className="h-8 w-8 text-primary mx-auto mb-3" />
                    <h3 className="font-semibold mb-2">Simple</h3>
                    <p className="text-sm text-muted-foreground">No learning curve, just results</p>
                  </CardContent>
                </Card>
                <Card className="border-primary/20">
                  <CardContent className="p-6 text-center">
                    <Shield className="h-8 w-8 text-primary mx-auto mb-3" />
                    <h3 className="font-semibold mb-2">Private</h3>
                    <p className="text-sm text-muted-foreground">Your data stays yours</p>
                  </CardContent>
                </Card>
                <Card className="border-primary/20">
                  <CardContent className="p-6 text-center">
                    <Zap className="h-8 w-8 text-primary mx-auto mb-3" />
                    <h3 className="font-semibold mb-2">Fast</h3>
                    <p className="text-sm text-muted-foreground">Create docs in minutes</p>
                  </CardContent>
                </Card>
                <Card className="border-primary/20">
                  <CardContent className="p-6 text-center">
                    <Heart className="h-8 w-8 text-primary mx-auto mb-3" />
                    <h3 className="font-semibold mb-2">Affordable</h3>
                    <p className="text-sm text-muted-foreground">Fair pricing for everyone</p>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </section>

        {/* Values Section */}
        <section className="py-16 md:py-20 bg-secondary/30">
          <div className="container mx-auto px-4 max-w-6xl">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-primary mb-12 text-center">
              Our Values
            </h2>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Shield className="h-8 w-8 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-3">Privacy First</h3>
                <p className="text-muted-foreground">
                  All document processing happens in your browser. We never see, store, or transmit 
                  your sensitive business documents. Your data is yours, period.
                </p>
              </div>
              <div className="text-center">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Users className="h-8 w-8 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-3">User-Centric</h3>
                <p className="text-muted-foreground">
                  We build for real people with real businesses. Every feature is designed to save 
                  you time and help you look professional without the complexity.
                </p>
              </div>
              <div className="text-center">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <Award className="h-8 w-8 text-primary" />
                </div>
                <h3 className="text-xl font-semibold mb-3">Quality Over Quantity</h3>
                <p className="text-muted-foreground">
                  We focus on doing a few things exceptionally well rather than building bloated 
                  software with features you'll never use.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Story Section */}
        <section className="py-16 md:py-20">
          <div className="container mx-auto px-4 max-w-4xl">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-primary mb-8 text-center">
              Why We Built ClientDocs
            </h2>
            <div className="prose prose-slate lg:prose-lg max-w-none">
              <p className="text-muted-foreground leading-relaxed mb-4">
                As freelancers and small business owners ourselves, we experienced the frustration 
                of expensive, bloated software that required hours of setup just to send a simple invoice. 
                We tried everything—from complex CRMs to basic templates—but nothing felt right.
              </p>
              <p className="text-muted-foreground leading-relaxed mb-4">
                The enterprise tools were overkill. The free templates looked unprofessional. And worst 
                of all, most solutions required uploading our sensitive client data to someone else's servers.
              </p>
              <p className="text-muted-foreground leading-relaxed mb-4">
                So we built ClientDocs: a privacy-first platform that generates professional documents 
                instantly, tracks what you sent, and reminds you to follow up—all without storing your 
                sensitive data on our servers.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                Today, ClientDocs helps thousands of freelancers and small businesses create professional 
                documents and stay organized without enterprise complexity or pricing.
              </p>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-16 md:py-20 bg-primary/5">
          <div className="container mx-auto px-4 max-w-3xl text-center">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-primary mb-6">
              Join Thousands of Happy Users
            </h2>
            <p className="text-lg text-muted-foreground mb-8">
              Start creating professional client documents today. Free to start, upgrade when you grow.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a href="/login" className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-11 px-8">
                Get Started Free
              </a>
              <a href="/pricing" className="inline-flex items-center justify-center rounded-md text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 border border-input bg-background hover:bg-accent hover:text-accent-foreground h-11 px-8">
                View Pricing
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
