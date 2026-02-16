import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, Download, Save, Plus, Trash2, Upload, Crown, Lock } from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import jsPDF from "jspdf";
import "jspdf-autotable";
import { useToast } from "@/hooks/use-toast";
import { useDraftStorage, useAutoSave } from "@/hooks/useDraftStorage";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { UpgradePrompt } from "@/components/UpgradePrompt";
import { ServiceAgreement } from "@/components/templates/ServiceAgreement";
import { NDA } from "@/components/templates/NDA";
import { Invoice } from "@/components/templates/Invoice";
import { Quotation } from "@/components/templates/Quotation";
import { 
  TemplateType, 
  TemplateData, 
  ProposalData,
  TEMPLATES, 
  getDefaultTemplateData 
} from "@/types/templates";
import { canAccessTemplate, canExportToday, getRemainingExports, shouldAddWatermark } from "@/lib/featureGating";

export default function ProposalGenerator() {
  const [template, setTemplate] = useState<TemplateType>("proposal");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const { subscription, logExport } = useSubscription();
  const previewRef = useRef<HTMLDivElement>(null);
  const { save: saveDraftToStorage, get: getDraft } = useDraftStorage();
  const [currentDraftId, setCurrentDraftId] = useState<string | undefined>();
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string>("");

  const [data, setData] = useState<TemplateData>(getDefaultTemplateData("proposal"));
  
  // Load draft from URL parameter
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const draftId = urlParams.get('draft');
    
    if (draftId) {
      const draft = getDraft(draftId);
      if (draft && draft.data) {
        setTemplate(draft.type as TemplateType);
        setData(draft.data as TemplateData);
        setCurrentDraftId(draft.id);
        if ((draft.data as any).logo) {
          setLogo((draft.data as any).logo);
        }
        toast({
          title: "Draft loaded",
          description: `Loaded "${draft.title}"`,
        });
      }
    }
  }, [getDraft, toast]);

  const [logo, setLogo] = useState<string | null>(null);

  // Handle template switching
  const handleTemplateChange = (newTemplate: TemplateType) => {
    // Check if user has access to this template
    if (!canAccessTemplate(user, newTemplate)) {
      setUpgradeReason(`${TEMPLATES.find(t => t.id === newTemplate)?.name} template`);
      setShowUpgradePrompt(true);
      return;
    }

    setTemplate(newTemplate);
    setData(getDefaultTemplateData(newTemplate));
    setCurrentDraftId(undefined);
    setLogo(null);
  };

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


  // Save draft to localStorage
  const handleSaveDraft = useCallback(() => {
    try {
      const draft = saveDraftToStorage({
        id: currentDraftId,
        title: (data as any).title || (data as any).agreementId || (data as any).invoiceNumber || (data as any).quoteNumber || "Document",
        type: template,
        data: { ...data, logo },
      });
      setCurrentDraftId(draft.id);
      toast({
        title: "Draft saved",
        description: "Your document has been saved locally.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to save draft. Please try again.",
        variant: "destructive",
      });
    }
  }, [data, logo, currentDraftId, saveDraftToStorage, toast]);

  // Auto-save every 30 seconds
  useAutoSave({ data, logo }, handleSaveDraft, 30000);

  const exportPDF = async () => {
    // Check export limits for free users
    if (subscription && !canExportToday(user, subscription.exportsToday)) {
      const remaining = getRemainingExports(user, subscription.exportsToday);
      setUpgradeReason("Daily export limit reached");
      setShowUpgradePrompt(true);
      toast({
        title: "Export limit reached",
        description: `You've used all ${subscription.exportsToday} exports today. Upgrade to Pro for unlimited exports.`,
        variant: "destructive",
      });
      return;
    }

    try {
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      // Get filename
      const getFilename = () => {
        if ('title' in data) return data.title;
        if ('agreementId' in data) return data.agreementId;
        if ('invoiceNumber' in data) return data.invoiceNumber;
        if ('quoteNumber' in data) return data.quoteNumber;
        return 'document';
      };

      // Helper to add logo with proper sizing
      const addLogo = (yPosition: number) => {
        if (logo) {
          try {
            // Create image to get dimensions
            const img = new Image();
            img.src = logo;
            const aspectRatio = img.width / img.height;
            const maxWidth = 35;
            const maxHeight = 12;
            
            let width = maxWidth;
            let height = maxWidth / aspectRatio;
            
            if (height > maxHeight) {
              height = maxHeight;
              width = maxHeight * aspectRatio;
            }
            
            pdf.addImage(logo, 'PNG', 15, yPosition, width, height);
          } catch (e) {
            console.warn('Could not add logo to PDF');
          }
        }
      };

      let yPos = 20;
      addLogo(yPos);

      // Template-specific PDF generation
      if (template === 'proposal' && 'title' in data) {
        const proposalData = data as ProposalData;
        
        // Header
        pdf.setFontSize(24);
        pdf.setFont('helvetica', 'bold');
        pdf.text('BUSINESS PROPOSAL', 200, yPos, { align: 'right' });
        
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');
        pdf.text(proposalData.id, 200, yPos + 7, { align: 'right' });
        pdf.text(proposalData.date, 200, yPos + 12, { align: 'right' });
        
        yPos += 25;
        pdf.line(15, yPos, 195, yPos);
        yPos += 10;
        
        // Title
        pdf.setFontSize(20);
        pdf.setFont('helvetica', 'bold');
        const titleLines = pdf.splitTextToSize(proposalData.title, 170);
        pdf.text(titleLines, 15, yPos);
        yPos += titleLines.length * 8 + 10;
        
        // Prepared For/By
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'bold');
        pdf.text('PREPARED FOR', 15, yPos);
        pdf.text('PREPARED BY', 110, yPos);
        yPos += 5;
        
        pdf.setFont('helvetica', 'normal');
        const forLines = proposalData.preparedFor.split('\n');
        const byLines = proposalData.preparedBy.split('\n');
        
        forLines.forEach((line, i) => {
          pdf.text(line, 15, yPos + (i * 5));
        });
        byLines.forEach((line, i) => {
          pdf.text(line, 110, yPos + (i * 5));
        });
        yPos += Math.max(forLines.length, byLines.length) * 5 + 10;
        
        // Executive Summary
        pdf.setFont('helvetica', 'bold');
        pdf.text('EXECUTIVE SUMMARY', 15, yPos);
        yPos += 7;
        
        pdf.setFont('helvetica', 'normal');
        const summaryLines = pdf.splitTextToSize(proposalData.executiveSummary, 170);
        pdf.text(summaryLines, 15, yPos);
        yPos += summaryLines.length * 5 + 10;
        
        // Services
        pdf.setFont('helvetica', 'bold');
        pdf.text('SCOPE OF SERVICES', 15, yPos);
        yPos += 7;
        
        pdf.setFont('helvetica', 'normal');
        proposalData.services.forEach((service) => {
          if (yPos > 270) {
            pdf.addPage();
            yPos = 20;
          }
          pdf.circle(17, yPos - 1, 1, 'F');
          const serviceLines = pdf.splitTextToSize(service, 165);
          pdf.text(serviceLines, 22, yPos);
          yPos += serviceLines.length * 5 + 3;
        });
      } else if (template === 'service-agreement' && 'agreementId' in data) {
        const slaData = data as any;
        
        pdf.setFontSize(20);
        pdf.setFont('helvetica', 'bold');
        pdf.text('SERVICE AGREEMENT', 200, yPos, { align: 'right' });
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');
        pdf.text(slaData.agreementId, 200, yPos + 7, { align: 'right' });
        pdf.text(slaData.date, 200, yPos + 12, { align: 'right' });
        
        yPos += 25;
        pdf.line(15, yPos, 195, yPos);
        yPos += 10;
        
        pdf.setFontSize(12);
        pdf.setFont('helvetica', 'bold');
        pdf.text('AGREEMENT BETWEEN', 15, yPos);
        yPos += 10;
        
        pdf.setFontSize(10);
        pdf.text('Service Provider:', 15, yPos);
        pdf.text('Client:', 110, yPos);
        yPos += 5;
        
        pdf.setFont('helvetica', 'normal');
        pdf.text(slaData.providerName, 15, yPos);
        pdf.text(slaData.clientName, 110, yPos);
        yPos += 5;
        
        const providerLines = slaData.providerAddress.split('\n');
        const clientLines = slaData.clientAddress.split('\n');
        providerLines.forEach((line: string, i: number) => {
          pdf.text(line, 15, yPos + (i * 4));
        });
        clientLines.forEach((line: string, i: number) => {
          pdf.text(line, 110, yPos + (i * 4));
        });
        yPos += Math.max(providerLines.length, clientLines.length) * 4 + 10;
        
        pdf.setFont('helvetica', 'bold');
        pdf.text('SCOPE OF SERVICES', 15, yPos);
        yPos += 7;
        pdf.setFont('helvetica', 'normal');
        const serviceLines = pdf.splitTextToSize(slaData.serviceDescription, 170);
        pdf.text(serviceLines, 15, yPos);
        yPos += serviceLines.length * 5 + 10;
        
        pdf.setFont('helvetica', 'bold');
        pdf.text('TERMS & CONDITIONS', 15, yPos);
        yPos += 7;
        pdf.setFont('helvetica', 'normal');
        slaData.terms.forEach((term: string, i: number) => {
          if (yPos > 270) {
            pdf.addPage();
            yPos = 20;
          }
          pdf.text(`${i + 1}. ${term}`, 15, yPos);
          yPos += 7;
        });
        
        yPos += 5;
        pdf.text(`Duration: ${slaData.duration}`, 15, yPos);
        yPos += 5;
        pdf.text(`Compensation: ${slaData.compensation}`, 15, yPos);
        
      } else if (template === 'nda' && 'agreementId' in data) {
        const ndaData = data as any;
        
        pdf.setFontSize(20);
        pdf.setFont('helvetica', 'bold');
        pdf.text('NON-DISCLOSURE AGREEMENT', 200, yPos, { align: 'right' });
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');
        pdf.text(ndaData.agreementId, 200, yPos + 7, { align: 'right' });
        pdf.text(ndaData.date, 200, yPos + 12, { align: 'right' });
        
        yPos += 25;
        pdf.line(15, yPos, 195, yPos);
        yPos += 10;
        
        pdf.setFontSize(12);
        pdf.setFont('helvetica', 'bold');
        pdf.text('AGREEMENT BETWEEN', 15, yPos);
        yPos += 10;
        
        pdf.setFontSize(10);
        pdf.text('Disclosing Party:', 15, yPos);
        pdf.text('Receiving Party:', 110, yPos);
        yPos += 5;
        
        pdf.setFont('helvetica', 'normal');
        pdf.text(ndaData.disclosingParty, 15, yPos);
        pdf.text(ndaData.receivingParty, 110, yPos);
        yPos += 10;
        
        pdf.setFont('helvetica', 'bold');
        pdf.text('PURPOSE', 15, yPos);
        yPos += 7;
        pdf.setFont('helvetica', 'normal');
        const purposeLines = pdf.splitTextToSize(ndaData.purpose, 170);
        pdf.text(purposeLines, 15, yPos);
        yPos += purposeLines.length * 5 + 10;
        
        pdf.setFont('helvetica', 'bold');
        pdf.text('CONFIDENTIAL INFORMATION', 15, yPos);
        yPos += 7;
        pdf.setFont('helvetica', 'normal');
        ndaData.confidentialInfo.forEach((info: string, i: number) => {
          if (yPos > 270) {
            pdf.addPage();
            yPos = 20;
          }
          pdf.text(`${i + 1}. ${info}`, 15, yPos);
          yPos += 7;
        });
        
        yPos += 5;
        pdf.text(`Duration: ${ndaData.duration}`, 15, yPos);
        
      } else if (template === 'invoice' && 'invoiceNumber' in data) {
        const invoiceData = data as any;
        
        pdf.setFontSize(24);
        pdf.setFont('helvetica', 'bold');
        pdf.text('INVOICE', 15, yPos + 5);
        
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`Invoice #: ${invoiceData.invoiceNumber}`, 200, yPos, { align: 'right' });
        pdf.text(`Date: ${invoiceData.date}`, 200, yPos + 5, { align: 'right' });
        pdf.text(`Due: ${invoiceData.dueDate}`, 200, yPos + 10, { align: 'right' });
        
        yPos += 25;
        
        pdf.setFont('helvetica', 'bold');
        pdf.text('FROM:', 15, yPos);
        pdf.text('BILL TO:', 110, yPos);
        yPos += 5;
        
        pdf.setFont('helvetica', 'normal');
        pdf.text(invoiceData.billFrom, 15, yPos);
        pdf.text(invoiceData.billTo, 110, yPos);
        yPos += 5;
        
        const fromLines = invoiceData.billFromAddress.split('\n');
        const toLines = invoiceData.billToAddress.split('\n');
        fromLines.forEach((line: string, i: number) => {
          pdf.text(line, 15, yPos + (i * 4));
        });
        toLines.forEach((line: string, i: number) => {
          pdf.text(line, 110, yPos + (i * 4));
        });
        yPos += Math.max(fromLines.length, toLines.length) * 4 + 15;
        
        // Items table
        (pdf as any).autoTable({
          startY: yPos,
          head: [['Description', 'Qty', 'Rate', 'Amount']],
          body: invoiceData.items.map((item: any) => [
            item.description,
            item.quantity,
            `$${item.rate.toFixed(2)}`,
            `$${item.amount.toFixed(2)}`
          ]),
          theme: 'grid',
          headStyles: { fillColor: [59, 130, 246] },
        });
        
        yPos = (pdf as any).lastAutoTable.finalY + 10;
        
        const subtotal = invoiceData.items.reduce((sum: number, item: any) => sum + item.amount, 0);
        const tax = subtotal * (invoiceData.taxRate / 100);
        const total = subtotal + tax;
        
        pdf.text(`Subtotal: $${subtotal.toFixed(2)}`, 200, yPos, { align: 'right' });
        yPos += 5;
        pdf.text(`Tax (${invoiceData.taxRate}%): $${tax.toFixed(2)}`, 200, yPos, { align: 'right' });
        yPos += 5;
        pdf.setFont('helvetica', 'bold');
        pdf.text(`Total: $${total.toFixed(2)}`, 200, yPos, { align: 'right' });
        
      } else if (template === 'quotation' && 'quoteNumber' in data) {
        const quoteData = data as any;
        
        pdf.setFontSize(24);
        pdf.setFont('helvetica', 'bold');
        pdf.text('QUOTATION', 200, yPos + 5, { align: 'right' });
        
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`Quote #: ${quoteData.quoteNumber}`, 200, yPos + 12, { align: 'right' });
        pdf.text(`Date: ${quoteData.date}`, 200, yPos + 17, { align: 'right' });
        pdf.text(`Valid Until: ${quoteData.validUntil}`, 200, yPos + 22, { align: 'right' });
        
        yPos += 30;
        
        pdf.setFont('helvetica', 'bold');
        pdf.text('FROM:', 15, yPos);
        yPos += 5;
        pdf.setFont('helvetica', 'normal');
        pdf.text(quoteData.companyName, 15, yPos);
        yPos += 15;
        
        pdf.setFont('helvetica', 'bold');
        pdf.text('PREPARED FOR:', 15, yPos);
        yPos += 5;
        pdf.setFont('helvetica', 'normal');
        pdf.text(quoteData.clientName, 15, yPos);
        yPos += 15;
        
        // Items table
        (pdf as any).autoTable({
          startY: yPos,
          head: [['Item/Service', 'Qty', 'Unit Price', 'Total']],
          body: quoteData.items.map((item: any) => [
            item.description,
            item.quantity,
            `$${item.unitPrice.toFixed(2)}`,
            `$${item.total.toFixed(2)}`
          ]),
          theme: 'grid',
          headStyles: { fillColor: [59, 130, 246] },
        });
        
        yPos = (pdf as any).lastAutoTable.finalY + 10;
        
        const grandTotal = quoteData.items.reduce((sum: number, item: any) => sum + item.total, 0);
        
        pdf.setFontSize(14);
        pdf.setFont('helvetica', 'bold');
        pdf.text(`Total Quote: $${grandTotal.toFixed(2)}`, 200, yPos, { align: 'right' });
      }

      // Add watermark for free users
      if (shouldAddWatermark(user)) {
        const pageCount = pdf.getNumberOfPages();
        pdf.setFontSize(40);
        pdf.setTextColor(200, 200, 200);
        
        for (let i = 1; i <= pageCount; i++) {
          pdf.setPage(i);
          pdf.saveGraphicsState();
          pdf.setGState(new (pdf as any).GState({ opacity: 0.1 }));
          pdf.text('DRAFTSUITE FREE', 105, 150, {
            align: 'center',
            angle: 45,
          });
          pdf.restoreGraphicsState();
        }
      }

      pdf.save(`${getFilename().replace(/\s+/g, '-').toLowerCase()}.pdf`);

      // Log export for tracking
      await logExport(template);

      const remaining = getRemainingExports(user, (subscription?.exportsToday || 0) + 1);
      const exportMessage = remaining === -1 
        ? "Your document has been exported as PDF."
        : `Exported! You have ${remaining} exports remaining today.`;

      toast({
        title: "Success!",
        description: exportMessage,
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
        {/* Subscription Status Banner */}
        {subscription && subscription.tier === "free" && (
          <Card className="mb-6 border-primary/20 bg-primary/5">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <Crown className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium text-sm">Free Plan</p>
                  <p className="text-xs text-muted-foreground">
                    {getRemainingExports(user, subscription.exportsToday)} exports remaining today
                  </p>
                </div>
              </div>
              <Button size="sm" onClick={() => setShowUpgradePrompt(true)}>
                <Crown className="mr-2 h-4 w-4" />
                Upgrade to Pro
              </Button>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
             <h1 className="text-3xl font-serif font-bold text-primary">Document Generator</h1>
             <p className="text-muted-foreground mt-1">Create professional documents in minutes.</p>
          </div>
          <div className="flex gap-3">
             <Button variant="outline" className="gap-2" onClick={handleSaveDraft}>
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
                  {TEMPLATES.map((t) => {
                    const hasAccess = canAccessTemplate(user, t.id);
                    return (
                      <button
                        key={t.id}
                        onClick={() => handleTemplateChange(t.id)}
                        className={`w-full text-left px-3 py-2 rounded-md text-sm font-medium transition-colors relative ${
                          template === t.id
                            ? "bg-primary text-primary-foreground" 
                            : hasAccess
                            ? "hover:bg-secondary text-foreground"
                            : "opacity-60 cursor-not-allowed"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <div className="font-medium flex items-center gap-2">
                              {t.name}
                              {!hasAccess && <Lock className="h-3 w-3" />}
                            </div>
                            <div className="text-xs opacity-75">{t.description}</div>
                          </div>
                          {!hasAccess && (
                            <Crown className="h-4 w-4 text-primary" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
               </CardContent>
             </Card>

             <Card>
               <CardContent className="p-4 pt-6">
                 <h3 className="font-semibold mb-4 text-sm uppercase tracking-wider text-muted-foreground">Document Settings</h3>
                 <div className="space-y-4">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">
                        {template === 'invoice' ? 'Invoice #' : 
                         template === 'quotation' ? 'Quote #' : 
                         'Document ID'}
                      </label>
                      <input 
                        type="text" 
                        value={'id' in data ? data.id : 
                               'agreementId' in data ? data.agreementId : 
                               'invoiceNumber' in data ? data.invoiceNumber : 
                               'quoteNumber' in data ? data.quoteNumber : ''}
                        onChange={(e) => {
                          if ('id' in data) setData({...data, id: e.target.value} as any);
                          else if ('agreementId' in data) setData({...data, agreementId: e.target.value} as any);
                          else if ('invoiceNumber' in data) setData({...data, invoiceNumber: e.target.value} as any);
                          else if ('quoteNumber' in data) setData({...data, quoteNumber: e.target.value} as any);
                        }}
                        className="w-full text-sm border rounded px-2 py-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">Date</label>
                      <input 
                        type="text" 
                        value={data.date}
                        onChange={(e) => setData({...data, date: e.target.value} as any)}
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
                className="bg-white shadow-lg mx-auto min-h-[1123px] w-full max-w-[794px] relative"
                style={{ aspectRatio: '210/297' }}
              >
                {/* Logo Upload Section (shared across all templates) */}
                <div className="absolute top-4 left-4 z-10">
                  {logo ? (
                    <div className="relative group">
                      <img src={logo} alt="Logo" className="max-w-[120px] max-h-16 object-contain bg-white/80 p-2 rounded" />
                      <button 
                        onClick={() => setLogo(null)}
                        className="absolute -top-2 -right-2 bg-destructive text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <label className="w-24 h-12 bg-gray-100 hover:bg-gray-200 rounded flex flex-col items-center justify-center text-xs text-gray-600 border border-dashed border-gray-400 cursor-pointer transition-colors">
                      <Upload className="h-3 w-3 mb-1" />
                      Logo
                      <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} />
                    </label>
                  )}
                </div>

                {/* Conditional Template Rendering */}
                {template === "service-agreement" && (
                  <ServiceAgreement 
                    data={data as any} 
                    onDataChange={setData as any}
                    logo={logo}
                  />
                )}
                
                {template === "nda" && (
                  <NDA 
                    data={data as any} 
                    onDataChange={setData as any}
                    logo={logo}
                  />
                )}
                
                {template === "invoice" && (
                  <Invoice 
                    data={data as any} 
                    onDataChange={setData as any}
                    logo={logo}
                  />
                )}
                
                {template === "quotation" && (
                  <Quotation 
                    data={data as any} 
                    onDataChange={setData as any}
                    logo={logo}
                  />
                )}

                {/* Business Proposal Template (inline - original) */}
                {template === "proposal" && (
                  <div className="p-8 md:p-16 text-slate-800">
                    <div className="flex justify-between items-start border-b border-gray-200 pb-8 mb-12 mt-12">
                      <div className="w-32"></div>
                      <div className="text-right">
                        <h2 className="text-3xl font-serif font-bold text-primary tracking-tight uppercase">PROPOSAL</h2>
                        <p className="text-sm text-muted-foreground mt-2 font-mono">{(data as ProposalData).id}</p>
                        <p className="text-sm text-muted-foreground font-mono">{(data as ProposalData).date}</p>
                      </div>
                    </div>

                    <div className="space-y-10">
                      <div>
                        <input 
                          type="text" 
                          value={(data as ProposalData).title}
                          onChange={(e) => setData({...data, title: e.target.value} as any)}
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
                            value={(data as ProposalData).preparedFor}
                            onChange={(e) => setData({...data, preparedFor: e.target.value} as any)}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Prepared By</label>
                          <textarea 
                            className="w-full resize-none border-none p-0 text-sm leading-relaxed focus:ring-0 bg-transparent text-gray-700" 
                            rows={4}
                            value={(data as ProposalData).preparedBy}
                            onChange={(e) => setData({...data, preparedBy: e.target.value} as any)}
                          />
                        </div>
                      </div>

                      <div className="pt-4">
                        <h3 className="text-lg font-serif font-bold text-primary mb-4 border-b border-gray-100 pb-2">Executive Summary</h3>
                        <textarea 
                          className="w-full resize-none border-none p-0 text-sm leading-relaxed focus:ring-0 bg-transparent text-gray-600 min-h-[100px]" 
                          value={(data as ProposalData).executiveSummary}
                          onChange={(e) => setData({...data, executiveSummary: e.target.value} as any)}
                        />
                      </div>
                      
                      <div className="pt-4">
                        <div className="flex items-center justify-between mb-4 border-b border-gray-100 pb-2">
                          <h3 className="text-lg font-serif font-bold text-primary">Scope of Services</h3>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => setData({...data, services: [...(data as ProposalData).services, "New Service"]} as any)} 
                            className="h-6 w-6 p-0 rounded-full hover:bg-gray-100"
                          >
                            <Plus className="h-4 w-4 text-primary" />
                          </Button>
                        </div>
                        <ul className="space-y-3">
                           {(data as ProposalData).services.map((service, index) => (
                             <li key={index} className="flex items-start group">
                               <div className="h-1.5 w-1.5 rounded-full bg-primary mt-2 mr-3 flex-shrink-0"></div>
                               <div className="flex-1">
                                 <input 
                                   type="text"
                                   value={service}
                                   onChange={(e) => {
                                     const newServices = [...(data as ProposalData).services];
                                     newServices[index] = e.target.value;
                                     setData({...data, services: newServices} as any);
                                   }}
                                   className="w-full border-none p-0 text-sm focus:ring-0 bg-transparent text-gray-600"
                                 />
                               </div>
                               <button 
                                 onClick={() => {
                                   const newServices = [...(data as ProposalData).services];
                                   newServices.splice(index, 1);
                                   setData({...data, services: newServices} as any);
                                 }}
                                 className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-destructive transition-opacity ml-2"
                               >
                                 <Trash2 className="h-3.5 w-3.5" />
                               </button>
                             </li>
                           ))}
                        </ul>
                      </div>
                    </div>

                    <div className="absolute bottom-16 left-16 right-16 border-t border-gray-100 pt-8 flex justify-between items-center text-xs text-gray-400">
                      <span>{(data as ProposalData).preparedBy.split('\n')[0]}</span>
                      <span>Page 1 of 1</span>
                    </div>
                  </div>
                )}

              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />

      {/* Upgrade Prompt Modal */}
      <UpgradePrompt
        open={showUpgradePrompt}
        onOpenChange={setShowUpgradePrompt}
        feature={upgradeReason}
      />
    </div>
  );
}
