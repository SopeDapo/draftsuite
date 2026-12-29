import { DashboardLayout } from "../components/layout/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, Download, Save, Plus, Trash2, Upload, Crown, Lock, Mail } from "lucide-react";
import { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";


import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { useDraftStorage } from "@/hooks/useDraftStorage";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { UpgradePrompt } from "@/components/UpgradePrompt";
import { SendDocumentEmailDialog } from "@/components/SendDocumentEmailDialog";
import { ServiceAgreement } from "@/components/templates/ServiceAgreement";
import { NDA } from "@/components/templates/NDA";
import { Invoice } from "@/components/templates/Invoice";
import { Quotation } from "@/components/templates/Quotation";
import { Receipt } from "@/components/templates/Receipt";
import { 
  TemplateType, 
  TemplateData, 
  ProposalData,
  TEMPLATES, 
  getDefaultTemplateData,
  isLegacyTemplateType
} from "@/types/templates";
import { canAccessTemplate, shouldAddWatermark, getRemainingFreeExports, getTemplateAllowance } from "@/lib/featureGating";
import { formatCurrency, formatCurrencyForPDF, convertCurrencySymbolsForPDF } from "@/lib/currencyFormatter";
import { useBusinessProfile } from "@/hooks/useBusinessProfile";
import { applyBusinessProfile } from "@/lib/businessProfilePrefill";
import { calculateBillingTotals } from "@shared/billing";


export default function ProposalGenerator() {
  const [template, setTemplate] = useState<TemplateType>("invoice");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();
  const { subscription, logExport, getTemplateUsage } = useSubscription();
  const previewRef = useRef<HTMLDivElement>(null);
  const { save: saveDraftToStorage, get: getDraft } = useDraftStorage();
  const [currentDraftId, setCurrentDraftId] = useState<string | undefined>();
  const [currentDocumentId, setCurrentDocumentId] = useState<string | undefined>();
  const documentIdRef = useRef<string | undefined>(undefined);
  const saveAbortRef = useRef<AbortController | null>(null);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving" | "error">("saved");
  const [readyToSave, setReadyToSave] = useState(false);
  const { profile, loading: profileLoading } = useBusinessProfile();
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string>("");
  const [showEmailDialog, setShowEmailDialog] = useState(false);
  const [lastExportedPdf, setLastExportedPdf] = useState<string | null>(null);
  const [lastExportedTitle, setLastExportedTitle] = useState<string>("");
  const [lastTrackingToken, setLastTrackingToken] = useState<string | null>(null);

  const [data, setData] = useState<TemplateData>(getDefaultTemplateData("invoice"));
  const isLegacyDocument = isLegacyTemplateType(template);
  
  // Server documents are canonical; local drafts remain available as recovery/migration input.
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const draftId = urlParams.get('draft');
    const documentId = urlParams.get('document');

    if (documentId) {
      fetch(`/api/documents/${documentId}`, { credentials: "include" })
        .then(async (response) => { if (!response.ok) throw new Error(); return response.json(); })
        .then((document) => {
          setTemplate(document.templateType as TemplateType);
          setIsPaidInvoice(document.templateType === "invoice" && document.status === "paid");
          const content = document.content || getDefaultTemplateData(document.templateType as TemplateType);
          const { logo: storedLogo, ...editableContent } = content;
          setData(editableContent as TemplateData); setLogo(storedLogo || null);
          documentIdRef.current = document.id; setCurrentDocumentId(document.id); setReadyToSave(true);
          if (document.templateType === 'invoice' && editableContent.invoiceNumber) checkInvoicePaymentStatus(editableContent.invoiceNumber);
        })
        .catch(() => toast({ title: "Document unavailable", description: "It may have been deleted or belongs to another account.", variant: "destructive" }));
      return;
    }
    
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
          title: "Local recovery draft loaded",
          description: `Loaded "${draft.title}". Saving will migrate it to your account.`,
        });
        setReadyToSave(true);
        
        // Check if invoice is paid
        if (draft.type === 'invoice' && (draft.data as any).invoiceNumber) {
          checkInvoicePaymentStatus((draft.data as any).invoiceNumber);
        }
      }
      return;
    }
    if (!profileLoading) {
      const requested = urlParams.get("template");
      const selected: TemplateType = requested === "quotation" ? "quotation" : requested === "invoice" ? "invoice" : "invoice";
      const base = profile ? applyBusinessProfile(selected, getDefaultTemplateData(selected), profile) : getDefaultTemplateData(selected);
      setTemplate(selected); setLogo(profile?.logo || null);
      const clientId = urlParams.get("client");
      if (clientId) {
        fetch(`/api/clients/${encodeURIComponent(clientId)}`, { credentials: "include" }).then(async response => {
          if (!response.ok) throw new Error("Client unavailable"); const { client } = await response.json();
          setData(selected === "quotation" ? { ...(base as any), clientName: client.name, clientAddress: client.address || "" } : { ...(base as any), billTo: client.name, billToAddress: client.address || "" });
        }).catch(() => { setData(base); toast({ title: "Client unavailable", description: "The selected client could not be loaded.", variant: "destructive" }); }).finally(() => setReadyToSave(true));
      } else { setData(base); setReadyToSave(true); }
    }
  }, [getDraft, toast, profile, profileLoading]);

  // Check if invoice is marked as paid
  const checkInvoicePaymentStatus = async (invoiceNumber: string) => {
    try {
      const response = await fetch(`/api/documents/payment-status?invoiceNumber=${encodeURIComponent(invoiceNumber)}`, {
        credentials: 'include',
      });
      
      if (response.ok) {
        const { isPaid, paymentData: pData } = await response.json();
        setIsPaidInvoice(isPaid);
        setPaymentData(pData);
        
        if (isPaid) {
          toast({
            title: "⚠️ Paid Invoice",
            description: "This invoice has been marked as paid and cannot be edited.",
            variant: "destructive",
          });
        }
      }
    } catch (error) {
      console.error('Error checking payment status:', error);
    }
  };

  const [logo, setLogo] = useState<string | null>(null);
  const [isPaidInvoice, setIsPaidInvoice] = useState(false);
  const [paymentData, setPaymentData] = useState<any>(null);
  const [markAsPaidOnGenerate, setMarkAsPaidOnGenerate] = useState(false);
  const [generatedPaymentMethod, setGeneratedPaymentMethod] = useState("Bank Transfer");
  const [generatedPaymentReference, setGeneratedPaymentReference] = useState("");
  const [generatedPaymentDate, setGeneratedPaymentDate] = useState(new Date().toISOString().split('T')[0]);

  // Handle template switching
  const handleTemplateChange = (newTemplate: TemplateType) => {
    if(isLegacyTemplateType(newTemplate)) return; // Historical templates cannot be reset into a new document.
    // Check if user has access to this template
    if (!canAccessTemplate(user, newTemplate)) {
      setUpgradeReason(`${TEMPLATES.find(t => t.id === newTemplate)?.name} template`);
      setShowUpgradePrompt(true);
      return;
    }

    setIsPaidInvoice(false); setPaymentData(null);
    setTemplate(newTemplate);
    setData(getDefaultTemplateData(newTemplate));
    setCurrentDraftId(undefined);
    documentIdRef.current = undefined;
    setCurrentDocumentId(undefined);
    setData(profile ? applyBusinessProfile(newTemplate, getDefaultTemplateData(newTemplate), profile) : getDefaultTemplateData(newTemplate));
    setLogo(profile?.logo || null);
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


  const handleSaveDraft = useCallback(async (showToast = true) => {
    if (isLegacyDocument) { if (showToast) toast({ title: "Historical document", description: "Legacy documents are read-only and can only be viewed or exported." }); return; }
    saveAbortRef.current?.abort();
    const controller = new AbortController();
    saveAbortRef.current = controller;
    setSaveStatus("saving");
    try {
      // Keep a recoverable browser copy, but the authenticated API is the source of truth.
      const draft = saveDraftToStorage({
        id: currentDraftId,
        title: (data as any).title || (data as any).agreementId || (data as any).invoiceNumber || (data as any).quoteNumber || "Document",
        type: template,
        data: { ...data, logo },
      });
      setCurrentDraftId(draft.id);
      const title = 'title' in data ? data.title : 'invoiceNumber' in data ? `Invoice ${data.invoiceNumber}` : 'quoteNumber' in data ? `Quote ${data.quoteNumber}` : 'receiptNumber' in data ? `Receipt ${data.receiptNumber}` : 'agreementId' in data ? `${TEMPLATES.find((item) => item.id === template)?.name} ${data.agreementId}` : "Document";
      const clientName = 'billTo' in data ? data.billTo : 'clientName' in data ? data.clientName : 'receivingParty' in data ? data.receivingParty : 'preparedFor' in data ? data.preparedFor.split('\\n')[0] : undefined;
      const payload = { templateType: template, title, clientName, status: "draft", content: { ...data, logo }, metadata: {} };
      const id = documentIdRef.current;
      const response = await fetch(id ? `/api/documents/${id}` : "/api/documents", {
        method: id ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify(payload), signal: controller.signal,
      });
      if (!response.ok) throw new Error("Server save failed");
      const saved = await response.json();
      documentIdRef.current = saved.id; setCurrentDocumentId(saved.id); setSaveStatus("saved");
      if (!id && saved.content) { const { logo: savedLogo, ...savedContent } = saved.content; setData(savedContent as TemplateData); if (savedLogo) setLogo(savedLogo); }
      if (!id) window.history.replaceState({}, "", `/generator?document=${saved.id}`);
      if (showToast) toast({ title: "Document saved", description: "Your editable document is saved to your account." });
      return saved.id as string;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setSaveStatus("error");
      toast({
        title: "Save failed",
        description: "Your local recovery copy is available. Try the server save again.",
        variant: "destructive",
      });
    }
  }, [data, logo, currentDraftId, saveDraftToStorage, toast, template, isLegacyDocument]);

  useEffect(() => {
    if (!readyToSave || template === "receipt" || isLegacyDocument || isPaidInvoice) return;
    setSaveStatus("saving");
    const timer = window.setTimeout(() => { void handleSaveDraft(false); }, 1500);
    return () => window.clearTimeout(timer);
  }, [data, logo, readyToSave, handleSaveDraft, isLegacyDocument, isPaidInvoice]);

  // Handle sending document via email
  const handleSendEmail = async (recipientEmail: string, message: string): Promise<boolean> => {
    if (!lastExportedPdf) {
      toast({
        title: "No document to send",
        description: "Please export the document first.",
        variant: "destructive",
      });
      return false;
    }

    try {
      const response = await fetch("/api/email/send-document", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          recipientEmail,
          message,
          documentTitle: lastExportedTitle,
          documentType: TEMPLATES.find(t => t.id === template)?.name || template,
          pdfBase64: lastExportedPdf,
          trackingToken: lastTrackingToken,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to send email");
      }

      return true;
    } catch (error) {
      console.error("Error sending email:", error);
      return false;
    }
  };

  // Auto-track document in database when exported
  const trackDocument = async (documentData: any, templateType: string): Promise<{ id: string; trackingToken: string | null } | null> => {
    try {
      if (isLegacyTemplateType(templateType as TemplateType)) return documentIdRef.current ? { id: documentIdRef.current, trackingToken: null } : null;
      if (documentIdRef.current) {
        if (templateType === "receipt" || (templateType === "invoice" && isPaidInvoice)) return { id: documentIdRef.current, trackingToken: null };
        if (templateType === "invoice" && markAsPaidOnGenerate && generatedPaymentReference.trim()) {
          const paidResponse = await fetch(`/api/billing/invoices/${documentIdRef.current}/pay`, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ paymentMethod: generatedPaymentMethod, paymentReference: generatedPaymentReference.trim(), paidAt: new Date(generatedPaymentDate).toISOString() }) });
          if (paidResponse.ok) { const paid = await paidResponse.json(); return { id: paid.id, trackingToken: paid.trackingToken || null }; }
        }
        const response = await fetch(`/api/documents/${documentIdRef.current}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, credentials: "include",
          body: JSON.stringify({ status: "sent", content: { ...documentData, logo } }),
        });
        if (response.ok) { const updated = await response.json(); return { id: updated.id, trackingToken: updated.trackingToken || null }; }
        return null;
      }
      let title = "";
      let clientName = "";
      let amount = "";
      let dueDate = null;
      let documentNumber = "";

      if (templateType === "proposal" && "title" in documentData) {
        title = documentData.title;
        clientName = documentData.clientName;
        amount = documentData.budget;
        documentNumber = documentData.id;
      } else if (templateType === "invoice" && "invoiceNumber" in documentData) {
        title = `Invoice ${documentData.invoiceNumber}`;
        clientName = documentData.billTo;
        const subtotal = documentData.items.reduce((sum: number, item: any) => sum + item.amount, 0);
        const tax = subtotal * (documentData.taxRate / 100);
        amount = formatCurrency(subtotal + tax, documentData.currency || 'USD');
        dueDate = documentData.dueDate;
        documentNumber = documentData.invoiceNumber;
      } else if (templateType === "quotation" && "quoteNumber" in documentData) {
        title = `Quote ${documentData.quoteNumber}`;
        clientName = documentData.clientName;
        const total = documentData.items.reduce((sum: number, item: any) => sum + item.total, 0);
        amount = formatCurrency(total, documentData.currency || 'USD');
        dueDate = documentData.validUntil;
        documentNumber = documentData.quoteNumber;
      } else if (templateType === "service-agreement" && "agreementTitle" in documentData) {
        title = documentData.agreementTitle;
        clientName = documentData.clientName;
        documentNumber = documentData.agreementNumber;
      } else if (templateType === "nda" && "partyA" in documentData) {
        title = `NDA - ${documentData.partyA} & ${documentData.partyB}`;
        clientName = documentData.partyB;
        documentNumber = documentData.ndaId;
      }

      // Check if document is already tracked (prevent duplicates)
      if (documentNumber) {
        const checkResponse = await fetch(`/api/documents/check-exists?documentNumber=${encodeURIComponent(documentNumber)}&templateType=${templateType}`, {
          credentials: "include",
        });
        
        if (checkResponse.ok) {
          const { exists } = await checkResponse.json();
          if (exists) {
            console.log(`Document ${documentNumber} is already tracked, skipping duplicate creation`);
            return null; // Document already tracked, don't create duplicate
          }
        }
      }

      // Validate and convert dueDate
      let validDueDate = null;
      if (dueDate) {
        const dateObj = new Date(dueDate);
        if (!isNaN(dateObj.getTime())) {
          validDueDate = dateObj.toISOString();
        }
      }

      // Determine status and payment data for invoices marked as paid
      let documentStatus = "sent";
      let paidAt = null;
      let paymentMethod = null;
      let paymentReference = null;
      let completedAt = null;

      if (templateType === "invoice" && markAsPaidOnGenerate && generatedPaymentReference) {
        documentStatus = "paid";
        paidAt = new Date(generatedPaymentDate).toISOString();
        paymentMethod = generatedPaymentMethod;
        paymentReference = generatedPaymentReference;
        completedAt = paidAt;
      }

      const response = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateType,
          title,
          clientName,
          amount,
          status: documentStatus,
          dueDate: validDueDate,
          paidAt,
          paymentMethod,
          paymentReference,
          completedAt,
          metadata: { documentNumber },
          content: { ...documentData, logo },
        }),
        credentials: "include",
      });

      if (response.ok) {
        const newDocument = await response.json();
        return { id: newDocument.id, trackingToken: newDocument.trackingToken || null };
      }
    } catch (error) {
      console.error("Failed to track document:", error);
    }
    return null;
  };

  const exportPDF = async (forceExport = false) => {
    try {
      if(isLegacyDocument&&!documentIdRef.current)throw new Error("An existing historical document is required for legacy export");
      // Check if user has remaining free exports BEFORE generating PDF
      const currentUsage = getTemplateUsage(template);
      const remaining = getRemainingFreeExports(user, template, currentUsage);
      
      // If user is free tier and has no remaining exports, show blocking modal
      if (!forceExport && user?.subscriptionTier === "free" && remaining === 0) {
        setUpgradeReason("export limit");
        setShowUpgradePrompt(true);
        return;
      }
      if (template !== "receipt" && !isLegacyDocument && !isPaidInvoice) await handleSaveDraft(false);
      
      const [{ default: jsPDF }, { renderBillingPdf }] = await Promise.all([import("jspdf"), import("@/lib/billingPdf")]);
      const { applyPlugin } = await import("jspdf-autotable");
      applyPlugin(jsPDF);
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
        if ('receiptNumber' in data) return data.receiptNumber;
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

      // Helper to add PAID watermark to invoice
      const addPaidWatermark = (paymentData?: { paidAt: string; paymentMethod: string; paymentReference: string }) => {
        if (!paymentData) return;

        // Add diagonal PAID watermark
        pdf.setTextColor(34, 197, 94); // Green color
        pdf.setFontSize(80);
        pdf.setFont('helvetica', 'bold');
        
        // Save current state
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        
        // Add rotated PAID text in center
        pdf.saveGraphicsState();
        pdf.setGState(new (pdf as any).GState({ opacity: 0.1 }));
        
        // Rotate and position text
        const centerX = pageWidth / 2;
        const centerY = pageHeight / 2;
        pdf.text('PAID', centerX, centerY, { 
          align: 'center',
          angle: 45
        });
        
        pdf.restoreGraphicsState();
        pdf.setTextColor(0, 0, 0); // Reset to black
      };

      let yPos = 20;
      addLogo(yPos);

      // Template-specific PDF generation
      if (template === "invoice" || template === "quotation" || template === "receipt") {
        renderBillingPdf(pdf, template, { ...data, status: isPaidInvoice || markAsPaidOnGenerate ? "paid" : undefined });
      } else if (template === 'proposal' && 'title' in data) {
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
        
      } else if ((template as TemplateType) === 'invoice' && 'invoiceNumber' in data) {
        const invoiceData = data as any;
        
        // Add logo on the left if available
        if (logo) {
          addLogo(yPos);
        }
        
        // Header with Invoice title and details
        pdf.setFontSize(24);
        pdf.setFont('helvetica', 'bold');
        pdf.text('INVOICE', 105, yPos + 5, { align: 'center' });
        
        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');
        pdf.text(`Invoice #: ${invoiceData.invoiceNumber}`, 200, yPos, { align: 'right' });
        pdf.text(`Date: ${invoiceData.date}`, 200, yPos + 5, { align: 'right' });
        pdf.text(`Due: ${invoiceData.dueDate}`, 200, yPos + 10, { align: 'right' });
        
        yPos += 30;
        
        // Store starting position for both columns
        const fromStartY = yPos;
        
        // FROM section (left side) - max width 90mm to prevent overlap
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.text('FROM:', 15, yPos);
        yPos += 5;
        
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        
        // Wrap company name if too long
        const fromNameLines = pdf.splitTextToSize(invoiceData.billFrom, 90);
        fromNameLines.forEach((line: string, i: number) => {
          pdf.text(line, 15, yPos + (i * 5));
        });
        yPos += fromNameLines.length * 5;
        
        // Wrap each address line if too long
        const fromAddressLines = invoiceData.billFromAddress.split('\n');
        fromAddressLines.forEach((line: string) => {
          const wrappedLines = pdf.splitTextToSize(line, 90);
          wrappedLines.forEach((wrappedLine: string) => {
            pdf.text(wrappedLine, 15, yPos);
            yPos += 5;
          });
        });
        
        // BILL TO section (right side) - start at same Y position
        let billToYPos = fromStartY;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.text('BILL TO:', 110, billToYPos);
        billToYPos += 5;
        
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        
        // Wrap client name if too long
        const toNameLines = pdf.splitTextToSize(invoiceData.billTo, 90);
        toNameLines.forEach((line: string, i: number) => {
          pdf.text(line, 110, billToYPos + (i * 5));
        });
        billToYPos += toNameLines.length * 5;
        
        // Wrap each address line if too long
        const toAddressLines = invoiceData.billToAddress.split('\n');
        toAddressLines.forEach((line: string) => {
          const wrappedLines = pdf.splitTextToSize(line, 90);
          wrappedLines.forEach((wrappedLine: string) => {
            pdf.text(wrappedLine, 110, billToYPos);
            billToYPos += 5;
          });
        });
        
        // Use the maximum height of both sections
        yPos = Math.max(yPos, billToYPos) + 10;
        
        // Items table
        const invoiceCurrency = invoiceData.currency || 'USD';
        (pdf as any).autoTable({
          startY: yPos,
          head: [['Description', 'Qty', 'Rate', 'Amount']],
          body: invoiceData.items.map((item: any) => [
            item.description,
            item.quantity,
            formatCurrencyForPDF(item.rate, invoiceCurrency),
            formatCurrencyForPDF(item.amount, invoiceCurrency)
          ]),
          theme: 'grid',
          headStyles: { fillColor: [59, 130, 246] },
        });
        
        yPos = (pdf as any).lastAutoTable.finalY + 10;
        
        const { subtotal, discount, tax, total } = calculateBillingTotals(invoiceData.items, invoiceData.discountRate, invoiceData.taxRate);
        
        pdf.text(`Subtotal: ${formatCurrencyForPDF(subtotal, invoiceCurrency)}`, 200, yPos, { align: 'right' });
        yPos += 5;
        pdf.text(`Discount (${invoiceData.discountRate || 0}%): -${formatCurrencyForPDF(discount, invoiceCurrency)}`, 200, yPos, { align: 'right' });
        yPos += 5;
        pdf.text(`Tax (${invoiceData.taxRate}%): ${formatCurrencyForPDF(tax, invoiceCurrency)}`, 200, yPos, { align: 'right' });
        yPos += 5;
        pdf.setFont('helvetica', 'bold');
        pdf.text(`Total: ${formatCurrencyForPDF(total, invoiceCurrency)}`, 200, yPos, { align: 'right' });
        
        // Add Notes section if present
        if (invoiceData.notes && invoiceData.notes.trim()) {
          yPos += 15;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(10);
          pdf.text('NOTES', 15, yPos);
          yPos += 6;
          
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9);
          const pdfSafeNotes = convertCurrencySymbolsForPDF(invoiceData.notes, invoiceCurrency);
          const notesLines = pdf.splitTextToSize(pdfSafeNotes, 180);
          notesLines.forEach((line: string) => {
            if (yPos > 280) {
              pdf.addPage();
              yPos = 20;
            }
            pdf.text(line, 15, yPos);
            yPos += 4.5;
          });
        }

        // Add payment details if invoice is paid (from tracking) or marked as paid on generate
        const isPaidForPDF = (invoiceData.paidAt && invoiceData.paymentReference) || markAsPaidOnGenerate;
        const pdfPaymentData = markAsPaidOnGenerate ? {
          paidAt: generatedPaymentDate,
          paymentMethod: generatedPaymentMethod,
          paymentReference: generatedPaymentReference
        } : {
          paidAt: invoiceData.paidAt,
          paymentMethod: invoiceData.paymentMethod,
          paymentReference: invoiceData.paymentReference,
          paymentNotes: invoiceData.paymentNotes
        };

        if (isPaidForPDF && pdfPaymentData.paymentReference) {
          yPos += 15;
          
          // Add PAID stamp box
          pdf.setDrawColor(34, 197, 94); // Green border
          pdf.setFillColor(240, 253, 244); // Light green background
          pdf.roundedRect(15, yPos, 180, 30, 2, 2, 'FD');
          
          yPos += 7;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(12);
          pdf.setTextColor(34, 197, 94); // Green text
          pdf.text('✓ PAYMENT RECEIVED', 20, yPos);
          
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9);
          pdf.setTextColor(0, 0, 0); // Black text
          yPos += 6;
          
          const paidDate = new Date(pdfPaymentData.paidAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
          });
          pdf.text(`Payment Date: ${paidDate}`, 20, yPos);
          yPos += 5;
          pdf.text(`Payment Method: ${pdfPaymentData.paymentMethod || 'N/A'}`, 20, yPos);
          yPos += 5;
          pdf.text(`Payment Reference: ${pdfPaymentData.paymentReference}`, 20, yPos);
          yPos += 5;
          
          if (pdfPaymentData.paymentNotes && pdfPaymentData.paymentNotes.trim()) {
            const notesLines = pdf.splitTextToSize(`Notes: ${pdfPaymentData.paymentNotes}`, 170);
            notesLines.forEach((line: string, i: number) => {
              pdf.text(line, 20, yPos + (i * 4));
            });
            yPos += notesLines.length * 4 + 3;
          }
          
          // Add thank you message
          pdf.setFont('helvetica', 'italic');
          pdf.setFontSize(8);
          pdf.setTextColor(100, 100, 100); // Gray text
          pdf.text('This invoice has been paid in full. Thank you for your business!', 20, yPos);
          pdf.setTextColor(0, 0, 0); // Reset to black
          
          // Add PAID watermark
          addPaidWatermark(pdfPaymentData);
        }
        
      } else if ((template as TemplateType) === 'receipt' && 'receiptNumber' in data) {
        const receipt = data as any; const currency = receipt.currency || 'USD';
        if (logo) addLogo(yPos);
        pdf.setFont('helvetica', 'bold'); pdf.setFontSize(26); pdf.text('RECEIPT', 200, yPos + 5, { align: 'right' });
        pdf.setFontSize(10); pdf.text(receipt.receiptNumber, 200, yPos + 12, { align: 'right' }); yPos += 30;
        pdf.setFontSize(12); pdf.text(receipt.businessName || '', 15, yPos); yPos += 6; pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9);
        for (const line of pdf.splitTextToSize(receipt.businessAddress || '', 90)) { pdf.text(line, 15, yPos); yPos += 4.5; }
        yPos += 10; pdf.setFont('helvetica', 'bold'); pdf.text('RECEIVED FROM', 15, yPos); yPos += 6; pdf.setFont('helvetica', 'normal');
        for (const line of pdf.splitTextToSize(`${receipt.clientName || ''}\\n${receipt.clientAddress || ''}`, 180)) { pdf.text(line, 15, yPos); yPos += 4.5; }
        yPos += 12; pdf.setFillColor(240, 253, 244); pdf.setDrawColor(34, 197, 94); pdf.roundedRect(15, yPos, 180, 28, 2, 2, 'FD');
        pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10); pdf.text('AMOUNT PAID', 105, yPos + 8, { align: 'center' }); pdf.setFontSize(22); pdf.text(formatCurrencyForPDF(receipt.amountPaid || 0, currency), 105, yPos + 20, { align: 'center' }); yPos += 40;
        pdf.setFontSize(10); pdf.text(`Payment date: ${receipt.paymentDate || ''}`, 15, yPos); yPos += 6; pdf.text(`Payment method: ${receipt.paymentMethod || ''}`, 15, yPos); yPos += 6; pdf.text(`Reference: ${receipt.paymentReference || '—'}`, 15, yPos); yPos += 6; pdf.text(`Related invoice: ${receipt.relatedInvoiceNumber || ''}`, 15, yPos); yPos += 12;
        pdf.setFont('helvetica', 'normal'); for (const line of pdf.splitTextToSize(receipt.notes || '', 180)) { if (yPos > 280) { pdf.addPage(); yPos = 20; } pdf.text(line, 15, yPos); yPos += 4.5; }
      } else if ((template as TemplateType) === 'quotation' && 'quoteNumber' in data) {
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
        const quoteCurrency = quoteData.currency || 'USD';
        (pdf as any).autoTable({
          startY: yPos,
          head: [['Item/Service', 'Qty', 'Unit Price', 'Total']],
          body: quoteData.items.map((item: any) => [
            item.description,
            item.quantity,
            formatCurrencyForPDF(item.rate ?? item.unitPrice, quoteCurrency),
            formatCurrencyForPDF(item.amount ?? item.total, quoteCurrency)
          ]),
          theme: 'grid',
          headStyles: { fillColor: [59, 130, 246] },
        });
        
        yPos = (pdf as any).lastAutoTable.finalY + 10;
        
        const quoteTotals = calculateBillingTotals(quoteData.items.map((item: any) => ({ ...item, rate: item.rate ?? item.unitPrice })), quoteData.discountRate, quoteData.taxRate);
        
        pdf.setFontSize(14);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10); pdf.text(`Subtotal: ${formatCurrencyForPDF(quoteTotals.subtotal, quoteCurrency)}`, 200, yPos, { align: 'right' }); yPos += 5;
        pdf.text(`Discount (${quoteData.discountRate || 0}%): -${formatCurrencyForPDF(quoteTotals.discount, quoteCurrency)}`, 200, yPos, { align: 'right' }); yPos += 5;
        pdf.text(`Tax (${quoteData.taxRate || 0}%): ${formatCurrencyForPDF(quoteTotals.tax, quoteCurrency)}`, 200, yPos, { align: 'right' }); yPos += 5;
        pdf.setFontSize(14); pdf.text(`Total Quote: ${formatCurrencyForPDF(quoteTotals.total, quoteCurrency)}`, 200, yPos, { align: 'right' });
        
        // Add Notes and Terms sections if present
        yPos += 15;
        
        if (quoteData.notes && quoteData.notes.trim()) {
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(10);
          pdf.text('NOTES', 15, yPos);
          yPos += 6;
          
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9);
          const pdfSafeNotes = convertCurrencySymbolsForPDF(quoteData.notes, quoteCurrency);
          const notesLines = pdf.splitTextToSize(pdfSafeNotes, 85);
          notesLines.forEach((line: string) => {
            if (yPos > 280) {
              pdf.addPage();
              yPos = 20;
            }
            pdf.text(line, 15, yPos);
            yPos += 4.5;
          });
        }
        
        if (quoteData.terms && quoteData.terms.trim()) {
          let termsYPos = (pdf as any).lastAutoTable.finalY + 25;
          pdf.setFont('helvetica', 'bold');
          pdf.setFontSize(10);
          pdf.text('TERMS & CONDITIONS', 110, termsYPos);
          termsYPos += 6;
          
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(9);
          const pdfSafeTerms = convertCurrencySymbolsForPDF(quoteData.terms, quoteCurrency);
          const termsLines = pdf.splitTextToSize(pdfSafeTerms, 85);
          termsLines.forEach((line: string) => {
            if (termsYPos > 280) {
              pdf.addPage();
              termsYPos = 20;
            }
            pdf.text(line, 110, termsYPos);
            termsYPos += 4.5;
          });
        }
      }

      // Add watermark for free users who exhausted their template allowance
      // currentUsage already declared at top of function
      if (shouldAddWatermark(user, template, currentUsage)) {
        const pageCount = pdf.getNumberOfPages();
        pdf.setFontSize(40);
        pdf.setTextColor(200, 200, 200);
        
        for (let i = 1; i <= pageCount; i++) {
          pdf.setPage(i);
          pdf.saveGraphicsState();
          pdf.setGState(new (pdf as any).GState({ opacity: 0.1 }));
          pdf.text('CLIENTDOCS FREE', 105, 150, {
            align: 'center',
            angle: 45,
          });
          pdf.restoreGraphicsState();
        }
      }

      const filename = `${getFilename().replace(/\s+/g, '-').toLowerCase()}.pdf`;
      
      // Save PDF to file
      pdf.save(filename);

      // Capture PDF as base64 for potential email sending
      const pdfBase64 = pdf.output('dataurlstring');
      setLastExportedPdf(pdfBase64);
      setLastExportedTitle(getFilename());

      // Log export for tracking
      await logExport(template);

      // Auto-track document in database for follow-ups
      const tracked = await trackDocument(data, template);
      if (tracked?.trackingToken) {
        setLastTrackingToken(tracked.trackingToken);
      } else {
        setLastTrackingToken(null);
      }

      const newUsage = currentUsage + 1;
      const remainingAfterExport = getRemainingFreeExports(user, template, newUsage);
      const allowance = getTemplateAllowance(template);
      
      let exportMessage = "Your document has been exported as PDF.";
      if (user?.subscriptionTier === "free") {
        if (remainingAfterExport > 0) {
          exportMessage = `Exported! You have ${remainingAfterExport} free ${template} exports remaining (${newUsage}/${allowance} used).`;
        } else if (newUsage === allowance) {
          exportMessage = `Exported! You've used all ${allowance} free ${template} exports. Future exports will have watermarks.`;
        } else {
          exportMessage = `Exported with watermark. Upgrade to Pro for watermark-free exports.`;
        }
      }

      toast({
        title: "Success!",
        description: exportMessage,
        action: (
          <ToastAction altText="Send to client" onClick={() => setShowEmailDialog(true)}>
            Send to Client
          </ToastAction>
        ),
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
    <DashboardLayout>
      <div className="space-y-6">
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
                    {(() => {
                      const currentUsage = getTemplateUsage(template);
                      const remaining = getRemainingFreeExports(user, template, currentUsage);
                      const allowance = getTemplateAllowance(template);
                      if (remaining > 0) {
                        return `${remaining} free ${template} exports remaining (${currentUsage}/${allowance} used)`;
                      }
                      return `All free ${template} exports used. Watermarks will be applied.`;
                    })()}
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

        {/* Paid Invoice Warning Banner */}
        {isPaidInvoice && (
          <Card className="border-green-500 bg-green-50 dark:bg-green-950">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-green-500 flex items-center justify-center">
                <Lock className="h-5 w-5 text-white" />
              </div>
              <div className="flex-1">
                <p className="font-semibold text-green-900 dark:text-green-100">✓ PAID INVOICE - READ ONLY</p>
                <p className="text-sm text-green-700 dark:text-green-300">
                  This invoice has been marked as paid on {paymentData?.paidAt ? new Date(paymentData.paidAt).toLocaleDateString() : 'N/A'}. 
                  Editing is disabled to prevent fraud. Reference: {paymentData?.paymentReference || 'N/A'}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
             <h1 className="text-3xl font-serif font-bold text-primary">Billing Document Generator</h1>
             <p className="text-muted-foreground mt-1">Create quotations and invoices. Receipts come from paid invoices.</p>
          </div>
          <div className="flex gap-3">
             <span className={`self-center text-sm ${saveStatus === "error" ? "text-destructive" : "text-muted-foreground"}`} aria-live="polite">
               {saveStatus === "saving" ? "Saving…" : saveStatus === "error" ? "Save error" : "Saved"}
             </span>
             <Button 
               variant="outline" 
               className="gap-2" 
               onClick={() => void handleSaveDraft(true)}
               disabled={isPaidInvoice || template === "receipt" || isLegacyDocument}
               title={isLegacyDocument ? "Historical legacy documents are read-only" : isPaidInvoice ? "Cannot edit paid invoice" : "Save as draft"}
             >
               <Save className="h-4 w-4" /> Save Draft
             </Button>
             <Button 
               className="gap-2" 
               onClick={() => exportPDF()}
               disabled={isPaidInvoice}
               title={isPaidInvoice ? "Cannot export - invoice is locked" : "Export to PDF"}
             >
               <Download className="h-4 w-4" /> Export PDF
             </Button>
          </div>
        </div>

        {isLegacyDocument && <Card className="mb-6 border-amber-300 bg-amber-50 dark:bg-amber-950/20"><CardContent className="p-4"><strong>Historical document — read-only</strong><p className="text-sm text-muted-foreground">This legacy document remains available to view and export, but it cannot be edited, duplicated, or created again.</p></CardContent></Card>}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Sidebar / Controls */}
          <div className="lg:col-span-3 space-y-6">
             <Card>
               <CardContent className="p-4 pt-6">
                 <h3 className="font-semibold mb-1 text-sm uppercase tracking-wider text-muted-foreground">Billing Documents</h3>
                 <p className="text-xs text-muted-foreground mb-4">Create a quotation or invoice. Receipts are generated from paid invoices.</p>
                <div className="space-y-2">
                  {TEMPLATES.filter((t) => ["quotation", "invoice"].includes(t.id) || t.id === template).map((t) => {
                    const hasAccess = canAccessTemplate(user, t.id);
                    return (
                      <button
                        key={t.id}
                        disabled={isLegacyTemplateType(t.id)}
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
                         template === 'receipt' ? 'Receipt #' :
                         'Document ID'}
                      </label>
                      <input 
                        type="text" 
                        value={'id' in data ? data.id : 
                               'agreementId' in data ? data.agreementId : 
                               'invoiceNumber' in data ? data.invoiceNumber : 
                               'quoteNumber' in data ? data.quoteNumber :
                               'receiptNumber' in data ? data.receiptNumber : ''}
                        onChange={(e) => {
                          if ('id' in data) setData({...data, id: e.target.value} as any);
                          else if ('agreementId' in data) setData({...data, agreementId: e.target.value} as any);
                          else if ('invoiceNumber' in data) setData({...data, invoiceNumber: e.target.value} as any);
                          else if ('quoteNumber' in data) setData({...data, quoteNumber: e.target.value} as any);
                        }}
                        disabled={isPaidInvoice || template === "receipt" || isLegacyDocument}
                        className="w-full text-sm border rounded px-2 py-1 disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">Date</label>
                      <input 
                        type="text" 
                        value={'date' in data ? data.date : 'paymentDate' in data ? data.paymentDate : ''}
                        onChange={(e) => { if ('date' in data) setData({...data, date: e.target.value} as any); }}
                        disabled={isPaidInvoice || template === "receipt" || isLegacyDocument}
                        className="w-full text-sm border rounded px-2 py-1 disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </div>

                    {/* Mark as Paid option for invoices */}
                    {template === 'invoice' && !isPaidInvoice && (
                      <>
                        <div className="pt-2 border-t">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={markAsPaidOnGenerate}
                              onChange={(e) => setMarkAsPaidOnGenerate(e.target.checked)}
                              className="w-4 h-4 rounded border-gray-300"
                            />
                            <span className="text-sm font-medium text-green-700 dark:text-green-400">
                              Mark as Paid (Payment Acknowledgment)
                            </span>
                          </label>
                          <p className="text-xs text-muted-foreground mt-1 ml-6">
                            Generate invoice with "PAID" status for payments received via other channels
                          </p>
                        </div>

                        {markAsPaidOnGenerate && (
                          <div className="space-y-3 pl-6 border-l-2 border-green-500/30">
                            <div>
                              <label className="text-xs font-medium text-muted-foreground block mb-1">
                                Payment Date
                              </label>
                              <input
                                type="date"
                                value={generatedPaymentDate}
                                onChange={(e) => setGeneratedPaymentDate(e.target.value)}
                                max={new Date().toISOString().split('T')[0]}
                                className="w-full text-sm border rounded px-2 py-1"
                              />
                            </div>
                            <div>
                              <label className="text-xs font-medium text-muted-foreground block mb-1">
                                Payment Method
                              </label>
                              <select
                                value={generatedPaymentMethod}
                                onChange={(e) => setGeneratedPaymentMethod(e.target.value)}
                                className="w-full text-sm border rounded px-2 py-1"
                              >
                                <option value="Bank Transfer">Bank Transfer</option>
                                <option value="Cash">Cash</option>
                                <option value="Credit Card">Credit Card</option>
                                <option value="Debit Card">Debit Card</option>
                                <option value="PayPal">PayPal</option>
                                <option value="Mobile Money">Mobile Money</option>
                                <option value="Cryptocurrency">Cryptocurrency</option>
                                <option value="Check">Check</option>
                                <option value="Other">Other</option>
                              </select>
                            </div>
                            <div>
                              <label className="text-xs font-medium text-muted-foreground block mb-1">
                                Payment Reference / Receipt #
                              </label>
                              <input
                                type="text"
                                value={generatedPaymentReference}
                                onChange={(e) => setGeneratedPaymentReference(e.target.value)}
                                placeholder="e.g., TXN-2026-001234"
                                className="w-full text-sm border rounded px-2 py-1"
                              />
                            </div>
                          </div>
                        )}
                      </>
                    )}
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
                inert={isLegacyDocument || isPaidInvoice || template === "receipt" || undefined}
                className={`bg-white shadow-lg mx-auto min-h-[1123px] w-full max-w-[794px] relative ${isLegacyDocument ? "pointer-events-none" : ""}`}
                style={{ aspectRatio: '210/297' }}
              >
                {/* Logo Upload Section (shared across all templates) */}
                {!isPaidInvoice && template !== "receipt" && (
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
                )}

                {/* PAID Watermark for paid invoices */}
                {isPaidInvoice && template === "invoice" && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                    <div className="text-green-500 text-[120px] font-bold opacity-10 rotate-[-45deg] select-none">
                      PAID
                    </div>
                  </div>
                )}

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
                    onDataChange={isPaidInvoice ? () => {} : setData as any}
                    logo={logo}
                    isPaid={isPaidInvoice || markAsPaidOnGenerate}
                    paymentData={isPaidInvoice ? paymentData : (markAsPaidOnGenerate ? {
                      paymentMethod: generatedPaymentMethod,
                      paymentReference: generatedPaymentReference,
                      paidAt: generatedPaymentDate
                    } : undefined)}
                  />
                )}
                
                {template === "quotation" && (
                  <Quotation 
                    data={data as any} 
                    onDataChange={setData as any}
                    logo={logo}
                  />
                )}
                {template === "receipt" && <Receipt data={data as any} logo={logo} />}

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
      </div>

      {/* Upgrade Prompt Modal */}
      <UpgradePrompt
        open={showUpgradePrompt}
        onOpenChange={setShowUpgradePrompt}
        feature={upgradeReason === "export limit" ? undefined : upgradeReason}
        isExportLimit={upgradeReason === "export limit"}
        remainingExports={getRemainingFreeExports(user, template, getTemplateUsage(template))}
        onContinueWithWatermark={() => exportPDF(true)}
      />

      {/* Send Document Email Dialog */}
      <SendDocumentEmailDialog
        open={showEmailDialog}
        onOpenChange={setShowEmailDialog}
        documentTitle={lastExportedTitle}
        documentType={TEMPLATES.find(t => t.id === template)?.name || template}
        onSend={handleSendEmail}
      />
    </DashboardLayout>
  );
}
