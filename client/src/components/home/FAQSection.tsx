"use client";

import * as React from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const faqs = [
  {
    question: "Is my data safe?",
    answer: "Browser-local PDF tools process selected files on your device. When you explicitly use a cloud feature such as emailing a document, its content is transmitted to ClientDocs infrastructure. Account and tracking records are also stored on our servers.",
  },
  {
    question: "Can I cancel anytime?",
    answer: "Subscriptions renew manually and have no automatic recurring charges. If you cancel manual renewal, valid paid access continues through the paid-through date.",
  },
  {
    question: "What is included in the Free plan?",
    answer: "Free includes client management, document requests, ten combined saved quotations, invoices and receipts, five active reminders and 100 MB account storage. Public browser-local PDF tools have no daily usage cap. Pro costs $10 monthly or $100 annually and adds the published Pro workflows and capacity.",
  },
  {
    question: "What makes ClientDocs different?",
    answer: "We're privacy-first and affordable. Public PDF tools process selected files in your browser. Cloud workflows such as document requests, electronic signatures and document email transmit and store files as needed. Account and business records are stored on our servers. We focus on freelancers and small businesses with simple, transparent pricing at $10/month—no enterprise bloat or hidden fees.",
  },
  {
    question: "Do I need a credit card to start?",
    answer: "No credit card is required for Free. Use browser-local PDF tools anonymously, or create a free workspace for client and business document workflows.",
  },
  {
    question: "What payment methods do you accept?",
    answer: "Subscription payments use manual commercial PayPal or direct-wallet USDT on BNB Smart Chain (chain 56). Activation follows independent verification and review. Automated PayPal and Monnify are unavailable. Paid checkout is currently restricted to approved pilot accounts.",
  },
  {
    question: "Will this work for my industry?",
    answer: "Yes! Our templates work for freelancers, consultants, agencies, designers, developers, marketers, and any service-based business. Customize them to fit your needs.",
  },
];

export function FAQSection() {
  // Generate FAQ Schema for AI crawlers
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(faq => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer
      }
    }))
  };

  return (
    <section className="py-12 md:py-16 bg-secondary/30">
      <div className="container mx-auto px-4 md:px-6 max-w-4xl">
        {/* FAQ Schema for AI & Search Engines */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
        {/* Section Header */}
        <div className="text-center mb-8 md:mb-12">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-primary mb-3 md:mb-4">
            Frequently Asked Questions
          </h2>
          <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Everything you need to know about ClientDocs. Can't find what you're looking for? Email us at support@clientdocs.app
          </p>
        </div>

        {/* FAQ Accordion */}
        <Accordion type="single" collapsible className="w-full">
          {faqs.map((faq, index) => (
            <AccordionItem key={index} value={`item-${index}`}>
              <AccordionTrigger className="text-left text-base md:text-lg font-medium">
                {faq.question}
              </AccordionTrigger>
              <AccordionContent className="text-sm md:text-base text-muted-foreground leading-relaxed">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}
