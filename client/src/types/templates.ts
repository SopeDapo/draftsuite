// Unified template data types

export type TemplateType = "proposal" | "service-agreement" | "nda" | "invoice" | "quotation";

// Business Proposal
export interface ProposalData {
  title: string;
  id: string;
  date: string;
  preparedFor: string;
  preparedBy: string;
  executiveSummary: string;
  services: string[];
}

// Service Agreement
export interface ServiceAgreementData {
  agreementId: string;
  date: string;
  clientName: string;
  clientAddress: string;
  providerName: string;
  providerAddress: string;
  serviceDescription: string;
  terms: string[];
  duration: string;
  compensation: string;
}

// NDA
export interface NDAData {
  agreementId: string;
  date: string;
  disclosingParty: string;
  disclosingAddress: string;
  receivingParty: string;
  receivingAddress: string;
  purpose: string;
  confidentialInfo: string[];
  duration: string;
}

// Invoice
export interface InvoiceItem {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

export interface InvoiceData {
  invoiceNumber: string;
  date: string;
  dueDate: string;
  billFrom: string;
  billFromAddress: string;
  billFromEmail: string;
  billTo: string;
  billToAddress: string;
  items: InvoiceItem[];
  notes: string;
  taxRate: number;
}

// Quotation
export interface QuotationItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface QuotationData {
  quoteNumber: string;
  date: string;
  validUntil: string;
  companyName: string;
  companyAddress: string;
  companyEmail: string;
  companyPhone: string;
  clientName: string;
  clientAddress: string;
  items: QuotationItem[];
  notes: string;
  terms: string;
}

// Union type for all template data
export type TemplateData = 
  | ProposalData 
  | ServiceAgreementData 
  | NDAData 
  | InvoiceData 
  | QuotationData;

// Template metadata
export interface TemplateInfo {
  id: TemplateType;
  name: string;
  description: string;
}

export const TEMPLATES: TemplateInfo[] = [
  {
    id: "proposal",
    name: "Business Proposal",
    description: "Professional project proposal"
  },
  {
    id: "service-agreement",
    name: "Service Agreement",
    description: "Service level agreement"
  },
  {
    id: "nda",
    name: "NDA",
    description: "Non-disclosure agreement"
  },
  {
    id: "invoice",
    name: "Invoice",
    description: "Itemized billing document"
  },
  {
    id: "quotation",
    name: "Quotation",
    description: "Price quote for services"
  }
];

// Default data for each template type
export const getDefaultTemplateData = (type: TemplateType): TemplateData => {
  const today = new Date().toLocaleDateString();
  
  switch (type) {
    case "proposal":
      return {
        title: "Website Redesign & Development",
        id: "PROP-2024-001",
        date: today,
        preparedFor: "Acme Corp\n123 Business Rd\nNew York, NY 10001",
        preparedBy: "DraftSuite Studio\ncontact@draftsuite.com\n(555) 123-4567",
        executiveSummary: "Thank you for the opportunity to submit this proposal.",
        services: ["UX Research & Strategy", "UI Design & Prototyping", "Frontend Development"]
      } as ProposalData;
      
    case "service-agreement":
      return {
        agreementId: "SLA-2024-001",
        date: today,
        clientName: "Client Company",
        clientAddress: "123 Client St\nCity, State 12345",
        providerName: "Your Company",
        providerAddress: "456 Provider Ave\nCity, State 67890",
        serviceDescription: "Description of services to be provided...",
        terms: ["Service provider will deliver agreed services", "Client will provide necessary resources"],
        duration: "12 months",
        compensation: "$5,000/month"
      } as ServiceAgreementData;
      
    case "nda":
      return {
        agreementId: "NDA-2024-001",
        date: today,
        disclosingParty: "Your Company",
        disclosingAddress: "123 Your St\nCity, State 12345",
        receivingParty: "Partner Company",
        receivingAddress: "456 Partner Ave\nCity, State 67890",
        purpose: "Potential business collaboration",
        confidentialInfo: ["Business strategies and plans", "Technical specifications", "Financial information"],
        duration: "2 years from date of disclosure"
      } as NDAData;
      
    case "invoice":
      return {
        invoiceNumber: "INV-2024-001",
        date: today,
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString(),
        billFrom: "Your Company",
        billFromAddress: "123 Your St\nCity, State 12345",
        billFromEmail: "billing@yourcompany.com",
        billTo: "Client Name",
        billToAddress: "456 Client Ave\nCity, State 67890",
        items: [
          { description: "Web Design Services", quantity: 40, rate: 100, amount: 4000 },
          { description: "Development Hours", quantity: 60, rate: 120, amount: 7200 }
        ],
        notes: "Payment due within 30 days",
        taxRate: 10
      } as InvoiceData;
      
    case "quotation":
      return {
        quoteNumber: "QUO-2024-001",
        date: today,
        validUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString(),
        companyName: "Your Company",
        companyAddress: "123 Your St\nCity, State 12345",
        companyEmail: "quotes@yourcompany.com",
        companyPhone: "(555) 123-4567",
        clientName: "Client Name",
        clientAddress: "456 Client Ave\nCity, State 67890",
        items: [
          { description: "Website Design", quantity: 1, unitPrice: 5000, total: 5000 },
          { description: "Development", quantity: 1, unitPrice: 8000, total: 8000 }
        ],
        notes: "Includes 3 rounds of revisions",
        terms: "50% deposit required to begin work"
      } as QuotationData;
  }
};
