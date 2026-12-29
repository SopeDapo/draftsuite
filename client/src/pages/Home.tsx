import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import {
  HeroSection,
  FeaturesSection,
  DocumentTrackingSection,
  PDFToolsSection,
  TemplatesSection,
  FAQSection,
  PricingPreviewSection,
  CTASection,
} from "@/components/home";

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      {/* Hero Section */}
      <HeroSection />

      {/* Features Grid */}
      <FeaturesSection />

      {/* Document Tracking Section */}
      <DocumentTrackingSection />

      {/* PDF Tools Section */}
      <PDFToolsSection />

      {/* Templates Preview Section */}
      <TemplatesSection />

      {/* Pricing Preview Section */}
      <PricingPreviewSection />

      {/* FAQ Section */}
      <FAQSection />

      {/* CTA Section */}
      <CTASection />

      <Footer />
    </div>
  );
}
