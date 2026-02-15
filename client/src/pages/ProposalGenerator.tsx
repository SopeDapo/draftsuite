import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, Download, Save, Plus, Trash2, Upload } from "lucide-react";
import { useState, useRef } from "react";
import { useLocation } from "wouter";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useToast } from "@/hooks/use-toast";

type ProposalData = {
  title: string;
  id: string;
  date: string;
  preparedFor: string;
  preparedBy: string;
  executiveSummary: string;
  services: string[];
};

export default function ProposalGenerator() {
  const [template, setTemplate] = useState<string>("proposal");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const previewRef = useRef<HTMLDivElement>(null);

  const [data, setData] = useState<ProposalData>({
    title: "Website Redesign & Development",
    id: "PROP-2024-001",
    date: new Date().toLocaleDateString(),
    preparedFor: "Acme Corp\n123 Business Rd\nNew York, NY 10001",
    preparedBy: "DraftSuite Studio\ncontact@draftsuite.com\n(555) 123-4567",
    executiveSummary: "Thank you for the opportunity to submit this proposal. We understand that Acme Corp is looking to modernize its digital presence to better reflect its market position. Our approach focuses on user-centric design, performance optimization, and scalable architecture.",
    services: [
      "UX Research & Strategy",
      "UI Design & Prototyping",
      "Frontend Development (React/Next.js)",
      "CMS Integration",
      "SEO Optimization"
    ]
  });

  const [logo, setLogo] = useState<string | null>(null);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setLogo(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleServiceChange = (index: number, value: string) => {
    const newServices = [...data.services];
    newServices[index] = value;
    setData({ ...data, services: newServices });
  };

  const addService = () => {
    setData({ ...data, services: [...data.services, "New Service Item"] });
  };

  const removeService = (index: number) => {
    const newServices = [...data.services];
    newServices.splice(index, 1);
    setData({ ...data, services: newServices });
  };

  const exportPDF = async () => {
    if (!previewRef.current) return;

    try {
      toast({
        title: "Generating PDF...",
        description: "Please wait while we prepare your document.",
      });

      const element = previewRef.current;
      const canvas = await html2canvas(element, {
        scale: 2,
        logging: false,
        useCORS: true
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`${data.title.replace(/\s+/g, '-').toLowerCase()}.pdf`);

      toast({
        title: "Success!",
        description: "Your proposal has been downloaded.",
      });
    } catch (error) {
      console.error("PDF Export Error:", error);
      toast({
        title: "Error",
        description: "Failed to generate PDF. Please try again.",
        variant: "destructive"
      });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background font-sans">
      <Navbar />
      
      <main className="flex-1 container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
             <h1 className="text-3xl font-serif font-bold text-primary">Document Generator</h1>
             <p className="text-muted-foreground mt-1">Create professional documents in minutes.</p>
          </div>
          <div className="flex gap-3">
             <Button variant="outline" className="gap-2" onClick={() => toast({ title: "Saved", description: "Draft saved locally." })}>
               <Save className="h-4 w-4" /> Save Draft
             </Button>
             <Button className="gap-2" onClick={exportPDF}>
               <Download className="h-4 w-4" /> Export PDF
             </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sidebar / Controls */}
          <div className="lg:col-span-3 space-y-6">
             <Card>
               <CardContent className="p-4 pt-6">
                 <h3 className="font-semibold mb-4 text-sm uppercase tracking-wider text-muted-foreground">Select Template</h3>
                 <div className="space-y-2">
                   {['Business Proposal', 'Service Agreement', 'Invoice', 'NDA'].map((t) => (
                     <button
                       key={t}
                       onClick={() => setTemplate(t.toLowerCase().replace(' ', '-'))}
                       className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                         template === t.toLowerCase().replace(' ', '-') 
                           ? "bg-primary text-primary-foreground" 
                           : "hover:bg-secondary text-foreground"
                       }`}
                     >
                       {t}
                     </button>
                   ))}
                 </div>
               </CardContent>
             </Card>

             <Card>
               <CardContent className="p-4 pt-6">
                 <h3 className="font-semibold mb-4 text-sm uppercase tracking-wider text-muted-foreground">Document Settings</h3>
                 <div className="space-y-4">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">Document ID</label>
                      <input 
                        type="text" 
                        value={data.id} 
                        onChange={(e) => setData({...data, id: e.target.value})}
                        className="w-full text-sm border rounded px-2 py-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">Date</label>
                      <input 
                        type="text" 
                        value={data.date} 
                        onChange={(e) => setData({...data, date: e.target.value})}
                        className="w-full text-sm border rounded px-2 py-1"
                      />
                    </div>
                 </div>
               </CardContent>
             </Card>
          </div>

          {/* Editor Area */}
          <div className="lg:col-span-9">
            <div className="bg-muted/30 p-4 md:p-8 rounded-xl overflow-auto">
              {/* A4 Paper Aspect Ratio Container */}
              <div 
                ref={previewRef}
                className="bg-white shadow-lg mx-auto p-8 md:p-16 min-h-[1123px] w-full max-w-[794px] relative text-slate-800"
                style={{ aspectRatio: '210/297' }}
              >
                
                {/* Header */}
                <div className="flex justify-between items-start border-b border-gray-200 pb-8 mb-12">
                  <div className="relative group">
                    {logo ? (
                      <div className="relative w-32 h-auto group">
                        <img src={logo} alt="Company Logo" className="max-w-full max-h-20 object-contain" />
                        <button 
                          onClick={() => setLogo(null)}
                          className="absolute -top-2 -right-2 bg-destructive text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <label className="w-32 h-16 bg-gray-50 hover:bg-gray-100 rounded flex flex-col items-center justify-center text-xs text-muted-foreground border border-dashed border-gray-300 cursor-pointer transition-colors">
                        <Upload className="h-4 w-4 mb-1" />
                        Upload Logo
                        <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} />
                      </label>
                    )}
                  </div>
                  <div className="text-right">
                    <h2 className="text-3xl font-serif font-bold text-primary tracking-tight uppercase">PROPOSAL</h2>
                    <p className="text-sm text-muted-foreground mt-2 font-mono">{data.id}</p>
                    <p className="text-sm text-muted-foreground font-mono">{data.date}</p>
                  </div>
                </div>

                {/* Content */}
                <div className="space-y-10">
                  <div>
                    <input 
                      type="text" 
                      value={data.title}
                      onChange={(e) => setData({...data, title: e.target.value})}
                      className="w-full text-4xl font-serif font-bold text-primary border-none p-0 focus:ring-0 placeholder:text-gray-300 bg-transparent"
                      placeholder="Project Title"
                    />
                  </div>
                  
                  <div className="grid grid-cols-2 gap-12 py-4">
                    <div>
                      <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Prepared For</label>
                      <textarea 
                        className="w-full resize-none border-none p-0 text-sm leading-relaxed focus:ring-0 bg-transparent text-gray-700" 
                        rows={4}
                        value={data.preparedFor}
                        onChange={(e) => setData({...data, preparedFor: e.target.value})}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Prepared By</label>
                      <textarea 
                        className="w-full resize-none border-none p-0 text-sm leading-relaxed focus:ring-0 bg-transparent text-gray-700" 
                        rows={4}
                        value={data.preparedBy}
                        onChange={(e) => setData({...data, preparedBy: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="pt-4">
                    <h3 className="text-lg font-serif font-bold text-primary mb-4 border-b border-gray-100 pb-2">Executive Summary</h3>
                    <textarea 
                      className="w-full resize-none border-none p-0 text-sm leading-relaxed focus:ring-0 bg-transparent text-gray-600 min-h-[100px]" 
                      value={data.executiveSummary}
                      onChange={(e) => setData({...data, executiveSummary: e.target.value})}
                    />
                  </div>
                  
                  <div className="pt-4">
                    <div className="flex items-center justify-between mb-4 border-b border-gray-100 pb-2">
                      <h3 className="text-lg font-serif font-bold text-primary">Scope of Services</h3>
                      <Button variant="ghost" size="sm" onClick={addService} className="h-6 w-6 p-0 rounded-full hover:bg-gray-100">
                        <Plus className="h-4 w-4 text-primary" />
                      </Button>
                    </div>
                    <ul className="space-y-3">
                       {data.services.map((service, index) => (
                         <li key={index} className="flex items-start group">
                           <div className="h-1.5 w-1.5 rounded-full bg-primary mt-2 mr-3 flex-shrink-0"></div>
                           <div className="flex-1">
                             <input 
                               type="text"
                               value={service}
                               onChange={(e) => handleServiceChange(index, e.target.value)}
                               className="w-full border-none p-0 text-sm focus:ring-0 bg-transparent text-gray-600"
                             />
                           </div>
                           <button 
                             onClick={() => removeService(index)}
                             className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-destructive transition-opacity ml-2"
                           >
                             <Trash2 className="h-3.5 w-3.5" />
                           </button>
                         </li>
                       ))}
                    </ul>
                  </div>
                </div>

                {/* Footer of the PDF page */}
                <div className="absolute bottom-16 left-16 right-16 border-t border-gray-100 pt-8 flex justify-between items-center text-xs text-gray-400">
                  <span>{data.preparedBy.split('\n')[0]}</span>
                  <span>Page 1 of 1</span>
                </div>

              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
