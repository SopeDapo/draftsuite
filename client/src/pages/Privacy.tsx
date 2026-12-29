import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export default function Privacy() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      <main className="flex-1 container mx-auto px-4 py-16 max-w-4xl">
        <article className="prose prose-slate lg:prose-lg max-w-none">
          <h1 className="text-4xl font-serif font-bold text-primary mb-8 border-b pb-4">
            Privacy Policy
          </h1>
          
          <p className="text-sm text-muted-foreground mb-8">
            <strong>Last Updated:</strong> April 1, 2026
          </p>

          <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded-lg p-6 mb-8">
            <p className="text-green-900 dark:text-green-100 font-semibold mb-2">Privacy-First Philosophy</p>
            <p className="text-green-800 dark:text-green-200 leading-relaxed">
              Browser-local PDF tools process selected files on your device. When you explicitly use a cloud feature,
              such as emailing a document, the required document content is transmitted to ClientDocs infrastructure.
            </p>
          </div>

          <section className="mb-12"><h2 className="text-3xl font-serif font-bold text-primary mb-4">Electronic signatures</h2><p>Free Self Sign processes your PDF and signature fields only in your browser, without uploading or storing them on ClientDocs. Request Signatures stores source and completed PDFs privately to deliver the signing workflow. Recipient names and email addresses, consent, field values, delivery and completion times, and document hashes are retained as signing evidence while the account is active. Secure guest links expire. Account deletion removes active signing records and schedules removal of stored files; backup retention follows the deployed storage policy.</p></section>
          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">1. Information We Collect</h2>
            
            <h3 className="text-xl font-semibold text-primary mb-3">1.1 Information You Provide</h3>
            <p className="text-muted-foreground leading-relaxed">
              When you create an account using Google OAuth, we collect:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li><strong>Google Account Information:</strong> Name, email address, and profile picture from your Google account</li>
              <li><strong>Subscription Information:</strong> Your chosen plan (Free or Pro) and payment details (processed by PayPal or cryptocurrency payment processors)</li>
            </ul>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">1.2 Workspace Documents and Requests</h3>
            <p className="text-muted-foreground leading-relaxed">
              Authenticated workspaces store canonical editable document content and the workflow data needed for persistence, sharing, and retrieval, including:
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li><strong>Document Title:</strong> The name you give to tracked documents</li>
              <li><strong>Client Name:</strong> The client associated with the document (if provided)</li>
              <li><strong>Status:</strong> Draft, Sent, Completed, or Overdue</li>
              <li><strong>Due Date:</strong> When the document is due (if set)</li>
              <li><strong>Reminder Information:</strong> Reminder dates and messages you set</li>
              <li><strong>Template Type:</strong> Which template was used (quotation, invoice, receipt)</li>
            </ul>
            <div className="bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4 mt-4">
              <p className="text-blue-900 dark:text-blue-100 text-sm">
                <strong>Important:</strong> Tracking normally stores metadata. Cloud features may process document content
                when you explicitly submit it for that purpose.
              </p>
            </div>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">1.3 Automatically Collected Information</h3>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li><strong>Usage Data:</strong> Pages visited, features used, time spent on the Service</li>
              <li><strong>Device Information:</strong> Browser type, operating system, IP address</li>
              <li><strong>Cookies:</strong> Session cookies for authentication and preferences</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">2. How We Use Your Information</h2>
            <p className="text-muted-foreground leading-relaxed">We use the information we collect to:</p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Provide, maintain, and improve the Service</li>
              <li>Process your subscription and payments</li>
              <li>Enable document tracking and reminder features</li>
              <li>Send you service-related emails (account updates, security alerts)</li>
              <li>Respond to your support requests</li>
              <li>Analyze usage patterns to improve the Service</li>
              <li>Detect and prevent fraud or abuse</li>
              <li>Comply with legal obligations</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">3. What We DON'T Do With Your Data</h2>
            <div className="bg-slate-100 dark:bg-slate-900 border rounded-lg p-6">
              <p className="text-muted-foreground leading-relaxed font-semibold mb-4">We will NEVER:</p>
              <ul className="list-disc pl-6 space-y-2 text-muted-foreground">
                <li>Use your document or uploaded request-file content for advertising or AI training</li>
                <li>Access private request files except to operate, secure, support, or comply with law for the service</li>
                <li>Sell your personal information to third parties</li>
                <li>Share your data with advertisers</li>
                <li>Use your data for marketing purposes without your consent</li>
                <li>Train AI models on your document content</li>
              </ul>
            </div>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">4. How We Protect Your Information</h2>
            
            <h3 className="text-xl font-semibold text-primary mb-3">4.1 Client-Side Processing</h3>
            <p className="text-muted-foreground leading-relaxed">
              Document generation and local PDF tools run in your browser. Files used only with those tools are not
              uploaded. Cloud actions such as email transmit the content needed to provide the requested service.
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">4.2 Local Storage</h3>
            <p className="text-muted-foreground leading-relaxed">
              Draft documents are stored in your browser's local storage, not on our servers. If you clear your browser 
              cache, your drafts will be deleted. We recommend exporting important documents to PDF.
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">4.3 Encryption & Security</h3>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>All data transmission uses HTTPS encryption</li>
              <li>Database connections are encrypted</li>
              <li>Email/password credentials are stored only as salted password hashes; Google OAuth is also available</li>
              <li>Session tokens are securely managed</li>
              <li>Regular security audits and updates</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">5. Third-Party Services</h2>
            <p className="text-muted-foreground leading-relaxed">
              We use the following third-party services:
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">5.1 Google OAuth</h3>
            <p className="text-muted-foreground leading-relaxed">
              For authentication. Google's Privacy Policy applies: 
              <a href="https://policies.google.com/privacy" className="text-primary hover:underline ml-1">
                https://policies.google.com/privacy
              </a>
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">5.2 PayPal</h3>
            <p className="text-muted-foreground leading-relaxed">
              For payment processing (Pro subscriptions). We do not store your payment information. 
              PayPal's Privacy Policy applies: 
              <a href="https://www.paypal.com/privacy" className="text-primary hover:underline ml-1">
                https://www.paypal.com/privacy
              </a>
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">5.3 Cryptocurrency Payments</h3>
            <p className="text-muted-foreground leading-relaxed">
              For USDT (BEP20) payments, we collect your transaction hash for verification purposes. 
              Cryptocurrency transactions are processed on the Binance Smart Chain and are subject to blockchain 
              network policies. We do not store your wallet private keys or have access to your cryptocurrency wallets.
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">5.4 Hosting Provider</h3>
            <p className="text-muted-foreground leading-relaxed">
              Our servers store account and workflow records. Document content may be processed when you explicitly use
              a server-dependent feature such as document email delivery.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">6. Data Retention</h2>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li><strong>Account Data:</strong> Retained while your account is active</li>
              <li><strong>Documents and Request Files:</strong> Retained while your account is active, until you delete the associated record, or as legally required</li>
              <li><strong>Workspace Documents:</strong> Authenticated documents are stored server-side; local browser recovery copies may also exist until browser data is cleared</li>
              <li><strong>Deleted Accounts:</strong> Active records are removed through the in-product deletion action. Backup-copy retention depends on the deployed provider and is disclosed operationally; contact privacy@clientdocs.app for deployment-specific details.</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">7. Your Rights & Choices</h2>
            
            <h3 className="text-xl font-semibold text-primary mb-3">7.1 Access & Export</h3>
            <p className="text-muted-foreground leading-relaxed">
              You can download a JSON export of core account and workflow records through Business Profile settings. Generated documents can be exported individually, and uploaded request files remain available through authorized request downloads.
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">7.2 Correction & Deletion</h3>
            <p className="text-muted-foreground leading-relaxed">
              You can update or delete your information through your account settings. To delete your account entirely, 
              contact us at privacy@clientdocs.app.
            </p>

            <h3 className="text-xl font-semibold text-primary mb-3 mt-6">7.3 Marketing Communications</h3>
            <p className="text-muted-foreground leading-relaxed">
              You can opt out of marketing emails by clicking "unsubscribe" in any marketing email. You will still 
              receive essential service-related emails (account updates, security alerts).
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">8. Children's Privacy</h2>
            <p className="text-muted-foreground leading-relaxed">
              ClientDocs is not intended for children under 13 years of age. We do not knowingly collect personal 
              information from children under 13. If you believe we have collected information from a child under 13, 
              please contact us immediately.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">9. International Users</h2>
            <p className="text-muted-foreground leading-relaxed">
              ClientDocs is operated in the United States. If you are accessing the Service from outside the United States, 
              your information may be transferred to, stored, and processed in the United States. By using the Service, 
              you consent to this transfer.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              <strong>GDPR Compliance:</strong> For users in the European Union, we comply with GDPR requirements. 
              You have the right to access, correct, delete, or port your data. Contact us at privacy@clientdocs.app 
              to exercise these rights.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">10. California Privacy Rights</h2>
            <p className="text-muted-foreground leading-relaxed">
              California residents have specific rights under the California Consumer Privacy Act (CCPA):
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Right to know what personal information we collect and how it's used</li>
              <li>Right to delete personal information</li>
              <li>Right to opt-out of the sale of personal information (we don't sell your data)</li>
              <li>Right to non-discrimination for exercising your privacy rights</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              To exercise these rights, contact us at privacy@clientdocs.app.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">11. Changes to This Policy</h2>
            <p className="text-muted-foreground leading-relaxed">
              We may update this Privacy Policy from time to time. We will notify you of any material changes by email 
              or through a notice on the Service. Your continued use of the Service after such changes constitutes your 
              acceptance of the updated Privacy Policy.
            </p>
          </section>

          <section className="mb-12">
            <h2 className="text-3xl font-serif font-bold text-primary mb-4">12. Contact Us</h2>
            <p className="text-muted-foreground leading-relaxed">
              If you have any questions about this Privacy Policy or our privacy practices, please contact us:
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              <strong>Email:</strong> <a href="mailto:privacy@clientdocs.app" className="text-primary hover:underline">privacy@clientdocs.app</a><br />
              <strong>Website:</strong> <a href="https://clientdocs.app" className="text-primary hover:underline">https://clientdocs.app</a>
            </p>
          </section>

          <div className="bg-primary/5 border border-primary/20 rounded-lg p-6 mt-12">
            <p className="text-sm text-muted-foreground">
              By using ClientDocs, you acknowledge that you have read and understood this Privacy Policy and agree to 
              the collection and use of your information as described herein.
            </p>
          </div>
        </article>
      </main>

      <Footer />
    </div>
  );
}

