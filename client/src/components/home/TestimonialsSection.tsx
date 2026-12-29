import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Star } from "lucide-react";

interface Testimonial {
  name: string;
  role: string;
  company: string;
  content: string;
  rating: number;
}

const testimonials: Testimonial[] = [
  {
    name: "Sarah Martinez",
    role: "Freelance Designer",
    company: "SM Design Studio",
    content: "ClientDocs helped me close a $12K deal in my first week. The tracking feature showed me exactly when to follow up. Game-changer for my business.",
    rating: 5,
  },
  {
    name: "James Chen",
    role: "Marketing Consultant",
    company: "Chen Consulting",
    content: "I was losing deals with Google Docs proposals. ClientDocs makes me look professional for $10/month. Paid for itself with one client.",
    rating: 5,
  },
  {
    name: "Aisha Okonkwo",
    role: "Legal Consultant",
    company: "Okonkwo & Associates",
    content: "The privacy-first approach sold me. My document content is processed right in my browser, and the rest of my business records are stored securely. Professional documents at an affordable price. Exactly what I needed.",
    rating: 5,
  },
];

export function TestimonialsSection() {
  return (
    <section className="py-12 md:py-16 bg-background">
      <div className="container mx-auto px-4 md:px-6 max-w-7xl">
        {/* Section Header */}
        <div className="text-center mb-8 md:mb-12">
          <div className="inline-block px-3 py-1 rounded-full bg-primary/5 text-primary text-xs md:text-sm font-medium mb-4">
            Trusted by Professionals
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif font-bold text-primary mb-3 md:mb-4">
            Join Freelancers Who Close More Deals
          </h2>
          <p className="text-sm md:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Professionals worldwide use ClientDocs to send proposals that get signed and invoices that get paid faster.
          </p>
        </div>

        {/* Testimonials Grid */}
        <div className="grid md:grid-cols-3 gap-6 md:gap-8">
          {testimonials.map((testimonial, index) => (
            <Card key={index} className="border-none shadow-md hover:shadow-lg transition-shadow bg-secondary/30">
              <CardContent className="pt-6 px-6 pb-6">
                {/* Rating */}
                <div className="flex gap-1 mb-4">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-amber-400 text-amber-400" />
                  ))}
                </div>

                {/* Content */}
                <p className="text-sm md:text-base text-foreground leading-relaxed mb-6">
                  "{testimonial.content}"
                </p>

                {/* Author */}
                <div className="border-t border-border pt-4">
                  <p className="font-semibold text-sm text-primary">{testimonial.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {testimonial.role}
                  </p>
                  <p className="text-xs text-muted-foreground">{testimonial.company}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Trust Stats */}
        <div className="mt-12 md:mt-16 grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8 text-center">
          <div>
            <p className="text-2xl md:text-3xl font-bold text-primary mb-1">200+</p>
            <p className="text-xs md:text-sm text-muted-foreground">Proposals Sent This Week</p>
          </div>
          <div>
            <p className="text-2xl md:text-3xl font-bold text-primary mb-1">12+</p>
            <p className="text-xs md:text-sm text-muted-foreground">Countries Worldwide</p>
          </div>
          <div>
            <p className="text-2xl md:text-3xl font-bold text-primary mb-1">$10</p>
            <p className="text-xs md:text-sm text-muted-foreground">Per Month, All Features</p>
          </div>
          <div>
            <p className="text-2xl md:text-3xl font-bold text-primary mb-1">100%</p>
            <p className="text-xs md:text-sm text-muted-foreground">Privacy Guaranteed</p>
          </div>
        </div>
      </div>
    </section>
  );
}
