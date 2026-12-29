import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export default function Legal() {
  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      <main className="flex-1 container mx-auto px-4 py-16 max-w-4xl">
        <article className="prose prose-slate lg:prose-lg max-w-none">
          <h1 className="text-4xl font-serif font-bold text-primary mb-8 border-b pb-4">Privacy & Terms</h1>
          
          <section className="mb-12">
            <h1 className="text-3xl font-serif font-bold text-primary mb-8">Privacy Policy - ClientDocs</h1>
            <p className="text-muted-foreground leading-relaxed">
              ClientDocs combines browser-local PDF tools with optional cloud features. Files used only with local PDF
              tools stay on your device. When you explicitly email a document, its content is transmitted to ClientDocs
              infrastructure to provide that service. Account and workflow records are stored on our servers.
            </p>
            <ul className="list-disc pl-6 mt-4 space-y-2 text-muted-foreground">
              <li>Files used only with browser-local PDF tools are not uploaded to ClientDocs.</li>
              <li>Cloud actions may transmit document content; account and workflow records are stored on our servers.</li>
              <li>Drafts are saved only in your browser's local storage.</li>
              <li>PDF processing happens on your device in a background Web Worker.</li>
            </ul>
          </section>

          <section className="mb-12">
            <h2 className="text-2xl font-serif font-bold text-primary mb-4">Terms of Service</h2>
            <p className="text-muted-foreground leading-relaxed">
              Local PDF tools process selected files in your browser. Server-dependent actions may transmit the
              document content necessary to perform the action.
            </p>
            <p className="text-muted-foreground leading-relaxed">
              By using ClientDocs, you agree to use the platform for lawful business purposes. We provide the tools to generate documents, but you are responsible for the legal validity and accuracy of the content you create.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-bold text-primary mb-4">No Data Retention</h2>
            <p className="text-muted-foreground leading-relaxed">
              If you clear your browser cache or local storage, any unsaved drafts will be permanently lost. We recommend exporting your documents to PDF immediately upon completion to ensure you have a permanent copy.
            </p>
          </section>
        </article>
      </main>

      <Footer />
    </div>
  );
}
