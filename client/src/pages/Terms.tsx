import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export default function Terms() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      <main className="flex-1 container mx-auto px-4 py-16 max-w-4xl">
        <article className="prose prose-slate lg:prose-lg max-w-none">
          <h1 className="text-4xl font-serif font-bold text-primary mb-8 border-b pb-4">
            Terms of Service
          </h1>
          
          <p className="text-sm text-muted-foreground mb-8">
            <strong>Last Updated:</strong> April 1, 2026
          </p>

          <p className="text-muted-foreground leading-relaxed">
            Welcome to ClientDocs. By accessing or using our service, you agree to be bound by these Terms of Service. 
            Please read them carefully.
          </p>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">1. Acceptance of Terms</h2>
            <p className="text-muted-foreground leading-relaxed">
              By creating an account, accessing, or using ClientDocs ("Service"), you agree to comply with and be bound 
              by these Terms of Service ("Terms"). If you do not agree to these Terms, you may not use the Service.
            </p>
            <p className="text-muted-foreground leading-relaxed">
              We reserve the right to modify these Terms at any time. We will notify users of any material changes via 
              email or through the Service. Your continued use of the Service after such modifications constitutes your 
              acceptance of the updated Terms.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">2. Description of Service</h2>
            <p className="text-muted-foreground leading-relaxed">
              ClientDocs is a privacy-first document generation and tracking platform that allows users to:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Create professional business documents (invoices, proposals, contracts, etc.)</li>
              <li>Track document status and set follow-up reminders</li>
              <li>Process PDF files (merge, split, watermark)</li>
              <li>Store drafts locally in their browser</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              All document processing happens client-side in your browser. We do not store, access, or transmit your 
              document content to our servers.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">3. User Accounts</h2>
            <h3 className="text-xl font-semibold text-primary mb-3">3.1 Account Creation</h3>
            <p className="text-muted-foreground leading-relaxed">
              To use certain features of the Service, you must create an account using Google OAuth. You are responsible 
              for maintaining the confidentiality of your account credentials and for all activities that occur under your account.
            </p>
            
            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">3.2 Account Responsibilities</h3>
            <p className="text-muted-foreground leading-relaxed">You agree to:</p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Provide accurate, current, and complete information</li>
              <li>Maintain and promptly update your account information</li>
              <li>Notify us immediately of any unauthorized use of your account</li>
              <li>Not share your account with others</li>
              <li>Use the Service only for lawful purposes</li>
            </ul>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">3.3 Account Termination</h3>
            <p className="text-muted-foreground leading-relaxed">
              We reserve the right to suspend or terminate your account at any time for violation of these Terms, 
              fraudulent activity, or any other reason we deem necessary to protect the Service or other users.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">4. Subscription Plans & Billing</h2>
            
            <h3 className="text-xl font-semibold text-primary mb-3">4.1 Free and Pro Plans</h3>
            <p className="text-muted-foreground leading-relaxed">
              ClientDocs offers both Free and Pro subscription plans. The features and limitations of each plan are 
              clearly outlined on our Pricing page. We reserve the right to modify plan features and pricing with 
              30 days notice to existing subscribers.
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">4.2 Payment Terms</h3>
            <p className="text-muted-foreground leading-relaxed">
              Pro subscriptions are billed monthly or annually in advance. By subscribing to a Pro plan, you authorize 
              us to charge your payment method on a recurring basis. All fees are in USD and are non-refundable except 
              as required by law.
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">4.3 No Refund Policy</h3>
            <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg p-6 my-6">
              <p className="text-amber-900 dark:text-amber-100 font-semibold mb-2">Important: No Refunds</p>
              <p className="text-amber-800 dark:text-amber-200 leading-relaxed">
                All payments are final and non-refundable. We do not provide refunds or credits for partial months 
                of service, upgrade/downgrade refunds, or refunds for months unused with an active subscription. 
                You may cancel your subscription at any time, but you will not receive a refund for the current billing period.
              </p>
            </div>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">4.4 Cancellation</h3>
            <p className="text-muted-foreground leading-relaxed">
              You may cancel your Pro subscription at any time from your account settings. Upon cancellation, you will 
              retain Pro access until the end of your current billing period, after which your account will revert to 
              the Free plan.
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">4.5 Failed Payments</h3>
            <p className="text-muted-foreground leading-relaxed">
              If a payment fails, we will attempt to charge your payment method again. If payment continues to fail, 
              your Pro subscription will be downgraded to the Free plan, and you may lose access to Pro features.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">5. Acceptable Use</h2>
            <p className="text-muted-foreground leading-relaxed">You agree NOT to:</p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Use the Service for any illegal or unauthorized purpose</li>
              <li>Violate any laws in your jurisdiction</li>
              <li>Infringe on the intellectual property rights of others</li>
              <li>Transmit any viruses, malware, or harmful code</li>
              <li>Attempt to gain unauthorized access to the Service or other users' accounts</li>
              <li>Use automated systems (bots, scrapers) to access the Service</li>
              <li>Reverse engineer, decompile, or disassemble any part of the Service</li>
              <li>Resell or redistribute the Service without our written permission</li>
              <li>Create fraudulent documents or use the Service for fraudulent purposes</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">6. Intellectual Property</h2>
            
            <h3 className="text-xl font-semibold text-primary mb-3">6.1 Our Rights</h3>
            <p className="text-muted-foreground leading-relaxed">
              The Service, including all content, features, functionality, software, and design, is owned by ClientDocs 
              and is protected by international copyright, trademark, and other intellectual property laws.
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">6.2 Your Rights</h3>
            <p className="text-muted-foreground leading-relaxed">
              You retain all rights to the documents you create using the Service. We do not claim ownership of your 
              content. However, you grant us a limited license to store metadata (document titles, statuses, dates) 
              necessary to provide the tracking features of the Service.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">7. Privacy & Data</h2>
            <p className="text-muted-foreground leading-relaxed">
              Your privacy is important to us. Our Privacy Policy explains how we collect, use, and protect your information. 
              By using the Service, you agree to our Privacy Policy.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              <strong>Key Privacy Points:</strong>
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Document content is processed client-side and never sent to our servers</li>
              <li>We only store metadata necessary for tracking features (titles, statuses, dates)</li>
              <li>Drafts are stored in your browser's local storage, not on our servers</li>
              <li>We use Google OAuth for authentication</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">8. Disclaimers & Limitations</h2>
            
            <h3 className="text-xl font-semibold text-primary mb-3">8.1 Service "As Is"</h3>
            <div className="bg-slate-100 dark:bg-slate-900 border rounded-lg p-6 my-6">
              <p className="text-muted-foreground leading-relaxed uppercase font-semibold mb-2">
                Disclaimer of Warranties
              </p>
              <p className="text-muted-foreground leading-relaxed">
                THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR 
                IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, 
                OR NON-INFRINGEMENT. WE DO NOT WARRANT THAT THE SERVICE WILL BE UNINTERRUPTED, ERROR-FREE, OR SECURE.
              </p>
            </div>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">8.2 Legal Documents</h3>
            <p className="text-muted-foreground leading-relaxed">
              ClientDocs provides templates and tools for creating business documents. However, we are not a law firm 
              and do not provide legal advice. You are solely responsible for ensuring that documents you create comply 
              with applicable laws and regulations. We recommend consulting with a qualified attorney for legal matters.
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">8.3 Limitation of Liability</h3>
            <div className="bg-slate-100 dark:bg-slate-900 border rounded-lg p-6 my-6">
              <p className="text-muted-foreground leading-relaxed uppercase font-semibold mb-2">
                Limitation of Liability
              </p>
              <p className="text-muted-foreground leading-relaxed">
                TO THE MAXIMUM EXTENT PERMITTED BY LAW, CLIENTDOCS SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, 
                SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS OR REVENUES, WHETHER INCURRED 
                DIRECTLY OR INDIRECTLY, OR ANY LOSS OF DATA, USE, GOODWILL, OR OTHER INTANGIBLE LOSSES RESULTING FROM 
                YOUR USE OF THE SERVICE.
              </p>
              <p className="text-muted-foreground leading-relaxed mt-4">
                IN NO EVENT SHALL OUR TOTAL LIABILITY EXCEED THE AMOUNT YOU PAID US IN THE TWELVE (12) MONTHS PRECEDING 
                THE CLAIM, OR $100 USD, WHICHEVER IS GREATER.
              </p>
            </div>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">9. Indemnification</h2>
            <p className="text-muted-foreground leading-relaxed">
              You agree to indemnify, defend, and hold harmless ClientDocs, its officers, directors, employees, and 
              agents from any claims, liabilities, damages, losses, and expenses (including reasonable attorneys' fees) 
              arising out of or in any way connected with your use of the Service, your violation of these Terms, or 
              your violation of any rights of another party.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">10. Governing Law</h2>
            <p className="text-muted-foreground leading-relaxed">
              These Terms shall be governed by and construed in accordance with the laws of the United States and the 
              State of Delaware, without regard to its conflict of law provisions. Any disputes arising from these Terms 
              or the Service shall be resolved in the courts located in Delaware.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">11. Changes to Service</h2>
            <p className="text-muted-foreground leading-relaxed">
              We reserve the right to modify, suspend, or discontinue the Service (or any part thereof) at any time, 
              with or without notice. We will not be liable to you or any third party for any modification, suspension, 
              or discontinuation of the Service.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">12. Severability</h2>
            <p className="text-muted-foreground leading-relaxed">
              If any provision of these Terms is found to be invalid or unenforceable, the remaining provisions will 
              continue in full force and effect.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">13. Contact Information</h2>
            <p className="text-muted-foreground leading-relaxed">
              If you have any questions about these Terms, please contact us at:
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              <strong>Email:</strong> <a href="mailto:legal@clientdocs.app" className="text-primary hover:underline">legal@clientdocs.app</a><br />
              <strong>Website:</strong> <a href="https://clientdocs.app" className="text-primary hover:underline">https://clientdocs.app</a>
            </p>
          </section>

          <div className="bg-primary/5 border border-primary/20 rounded-lg p-6 mt-12">
            <p className="text-sm text-muted-foreground">
              By using ClientDocs, you acknowledge that you have read, understood, and agree to be bound by these Terms of Service.
            </p>
          </div>
        </article>
      </main>

      <Footer />
    </div>
  );
}
