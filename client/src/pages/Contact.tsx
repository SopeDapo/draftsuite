import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mail, MessageSquare, FileQuestion, Twitter, Linkedin } from "lucide-react";

export default function Contact() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      <main className="flex-1 py-16 md:py-24">
        <div className="container mx-auto px-4 max-w-5xl">
          {/* Header */}
          <div className="text-center mb-16">
            <h1 className="text-4xl md:text-6xl font-serif font-bold text-primary mb-6">
              Get in Touch
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
              Have questions? Need help? We're here to support you.
            </p>
          </div>

          {/* Contact Methods */}
          <div className="grid md:grid-cols-2 gap-8 mb-16">
            {/* Email Support */}
            <Card className="border-primary/20 hover:border-primary/40 transition-colors">
              <CardHeader>
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <Mail className="h-6 w-6 text-primary" />
                </div>
                <CardTitle>Email Support</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-4">
                  For general inquiries, support requests, or feedback, email us at:
                </p>
                <a 
                  href="mailto:support@clientdocs.app" 
                  className="text-primary font-medium hover:underline text-lg"
                >
                  support@clientdocs.app
                </a>
                <p className="text-sm text-muted-foreground mt-4">
                  Tell us what you need help with and include any relevant non-sensitive details.
                </p>
              </CardContent>
            </Card>

            {/* Help Center */}
            <Card className="border-primary/20 hover:border-primary/40 transition-colors">
              <CardHeader>
                <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mb-4">
                  <FileQuestion className="h-6 w-6 text-primary" />
                </div>
                <CardTitle>Help Center</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-muted-foreground mb-4">
                  Find answers to common questions in our documentation:
                </p>
                <a 
                  href="/docs" 
                  className="text-primary font-medium hover:underline text-lg"
                >
                  Browse Documentation
                </a>
                <p className="text-sm text-muted-foreground mt-4">
                  Guides, tutorials, and FAQs to help you get started.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Social & Community */}
          <div className="mb-16">
            <h2 className="text-2xl font-serif font-bold text-primary mb-8 text-center">
              Connect With Us
            </h2>
            <div className="grid sm:grid-cols-3 gap-6">
              <Card className="text-center hover:border-primary/40 transition-colors">
                <CardContent className="pt-6">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Twitter className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-semibold mb-2">Twitter</h3>
                  <a href="https://twitter.com/clientdocs" className="text-sm text-primary hover:underline">
                    @clientdocs
                  </a>
                </CardContent>
              </Card>

              <Card className="text-center hover:border-primary/40 transition-colors">
                <CardContent className="pt-6">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <Linkedin className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-semibold mb-2">LinkedIn</h3>
                  <a href="https://linkedin.com/company/clientdocs" className="text-sm text-primary hover:underline">
                    Follow us
                  </a>
                </CardContent>
              </Card>

              <Card className="text-center hover:border-primary/40 transition-colors">
                <CardContent className="pt-6">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                    <MessageSquare className="h-6 w-6 text-primary" />
                  </div>
                  <h3 className="font-semibold mb-2">Feedback</h3>
                  <a href="mailto:support@clientdocs.app" className="text-sm text-primary hover:underline">
                    Share ideas
                  </a>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* FAQ Section */}
          <div className="bg-secondary/30 rounded-2xl p-8 md:p-12">
            <h2 className="text-2xl font-serif font-bold text-primary mb-8 text-center">
              Frequently Asked Questions
            </h2>
            <div className="space-y-6 max-w-3xl mx-auto">
              <div>
                <h3 className="font-semibold text-lg mb-2">How quickly do you respond to support emails?</h3>
                <p className="text-muted-foreground">
                  Our support team reviews incoming requests. We do not currently guarantee a response time. 
                  For urgent issues, please mark your email as "Urgent" in the subject line.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-lg mb-2">Do you offer phone support?</h3>
                <p className="text-muted-foreground">
                  Currently, we provide support via email only. This allows us to keep our costs low and 
                  maintain affordable pricing for all users while providing detailed, documented responses.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-lg mb-2">Can I request new features?</h3>
                <p className="text-muted-foreground">
                  Absolutely! We love hearing from our users. Send feature requests to support@clientdocs.app. 
                  While we can't implement every suggestion, we carefully consider all feedback when planning updates.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-lg mb-2">How do I report a bug?</h3>
                <p className="text-muted-foreground">
                  Please email support@clientdocs.app with details about the issue, including what you were 
                  trying to do, what happened, and any error messages you saw. Screenshots are very helpful!
                </p>
              </div>
            </div>
          </div>

          {/* Business Inquiries */}
          <div className="mt-16 text-center">
            <h2 className="text-2xl font-serif font-bold text-primary mb-4">
              Business Inquiries
            </h2>
            <p className="text-muted-foreground mb-4">
              For partnerships, press inquiries, or business opportunities:
            </p>
            <a 
              href="mailto:support@clientdocs.app" 
              className="text-primary font-medium hover:underline text-lg"
            >
              support@clientdocs.app
            </a>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
