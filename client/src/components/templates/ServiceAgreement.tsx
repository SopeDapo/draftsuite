import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ServiceAgreementData {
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

interface ServiceAgreementProps {
  data: ServiceAgreementData;
  onDataChange: (data: ServiceAgreementData) => void;
  logo?: string | null;
}

export function ServiceAgreement({ data, onDataChange, logo }: ServiceAgreementProps) {
  const handleTermChange = (index: number, value: string) => {
    const newTerms = [...data.terms];
    newTerms[index] = value;
    onDataChange({ ...data, terms: newTerms });
  };

  const addTerm = () => {
    onDataChange({ ...data, terms: [...data.terms, "New term or condition"] });
  };

  const removeTerm = (index: number) => {
    const newTerms = [...data.terms];
    newTerms.splice(index, 1);
    onDataChange({ ...data, terms: newTerms });
  };

  return (
    <div className="bg-white shadow-lg mx-auto p-8 md:p-16 min-h-[1123px] w-full max-w-[794px] text-slate-800">
      {/* Header */}
      <div className="flex justify-between items-start border-b-2 border-gray-800 pb-6 mb-8">
        {logo && (
          <img src={logo} alt="Logo" className="max-w-[120px] max-h-16 object-contain" />
        )}
        <div className="text-right">
          <h1 className="text-3xl font-serif font-bold text-gray-800 uppercase tracking-wide">
            Service Agreement
          </h1>
          <p className="text-sm text-gray-600 mt-2 font-mono">{data.agreementId}</p>
          <p className="text-sm text-gray-600 font-mono">{data.date}</p>
        </div>
      </div>

      {/* Parties Section */}
      <div className="mb-8">
        <h2 className="text-lg font-serif font-bold text-gray-800 mb-4 uppercase tracking-wide">
          Agreement Between
        </h2>
        
        <div className="grid grid-cols-2 gap-8 mb-6">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
              Service Provider
            </label>
            <input
              type="text"
              value={data.providerName}
              onChange={(e) => onDataChange({ ...data, providerName: e.target.value })}
              className="w-full border-b border-gray-300 pb-1 text-sm font-medium focus:outline-none focus:border-gray-600 bg-transparent"
              placeholder="Provider Name"
            />
            <textarea
              className="w-full resize-none border-none p-0 text-xs leading-relaxed focus:ring-0 bg-transparent text-gray-600 mt-2"
              rows={3}
              value={data.providerAddress}
              onChange={(e) => onDataChange({ ...data, providerAddress: e.target.value })}
              placeholder="Provider Address"
            />
          </div>
          
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
              Client
            </label>
            <input
              type="text"
              value={data.clientName}
              onChange={(e) => onDataChange({ ...data, clientName: e.target.value })}
              className="w-full border-b border-gray-300 pb-1 text-sm font-medium focus:outline-none focus:border-gray-600 bg-transparent"
              placeholder="Client Name"
            />
            <textarea
              className="w-full resize-none border-none p-0 text-xs leading-relaxed focus:ring-0 bg-transparent text-gray-600 mt-2"
              rows={3}
              value={data.clientAddress}
              onChange={(e) => onDataChange({ ...data, clientAddress: e.target.value })}
              placeholder="Client Address"
            />
          </div>
        </div>
      </div>

      {/* Service Description */}
      <div className="mb-8">
        <h2 className="text-lg font-serif font-bold text-gray-800 mb-3 uppercase tracking-wide">
          Scope of Services
        </h2>
        <textarea
          className="w-full resize-none border border-gray-200 rounded p-3 text-sm leading-relaxed focus:ring-1 focus:ring-gray-400 focus:border-gray-400 bg-white min-h-[120px]"
          value={data.serviceDescription}
          onChange={(e) => onDataChange({ ...data, serviceDescription: e.target.value })}
          placeholder="Describe the services to be provided..."
        />
      </div>

      {/* Terms and Conditions */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-serif font-bold text-gray-800 uppercase tracking-wide">
            Terms & Conditions
          </h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={addTerm}
            className="h-7 w-7 p-0 rounded-full hover:bg-gray-100"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="space-y-3">
          {data.terms.map((term, index) => (
            <div key={index} className="flex items-start group">
              <span className="text-gray-600 font-medium mr-3 mt-1 text-sm">{index + 1}.</span>
              <div className="flex-1">
                <textarea
                  value={term}
                  onChange={(e) => handleTermChange(index, e.target.value)}
                  className="w-full resize-none border-none p-0 text-sm leading-relaxed focus:ring-0 bg-transparent text-gray-700"
                  rows={2}
                />
              </div>
              <button
                onClick={() => removeTerm(index)}
                className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-600 transition-opacity ml-2 mt-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Duration and Compensation */}
      <div className="grid grid-cols-2 gap-8 mb-12">
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
            Agreement Duration
          </label>
          <input
            type="text"
            value={data.duration}
            onChange={(e) => onDataChange({ ...data, duration: e.target.value })}
            className="w-full border-b border-gray-300 pb-1 text-sm focus:outline-none focus:border-gray-600 bg-transparent"
            placeholder="e.g., 12 months"
          />
        </div>
        
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
            Compensation
          </label>
          <input
            type="text"
            value={data.compensation}
            onChange={(e) => onDataChange({ ...data, compensation: e.target.value })}
            className="w-full border-b border-gray-300 pb-1 text-sm focus:outline-none focus:border-gray-600 bg-transparent"
            placeholder="e.g., $5,000/month"
          />
        </div>
      </div>

      {/* Signatures */}
      <div className="grid grid-cols-2 gap-12 pt-12 border-t border-gray-200">
        <div>
          <div className="border-b border-gray-400 mb-2 h-16"></div>
          <p className="text-xs text-gray-600 font-medium">{data.providerName}</p>
          <p className="text-xs text-gray-500">Service Provider</p>
          <p className="text-xs text-gray-500 mt-1">Date: _______________</p>
        </div>
        
        <div>
          <div className="border-b border-gray-400 mb-2 h-16"></div>
          <p className="text-xs text-gray-600 font-medium">{data.clientName}</p>
          <p className="text-xs text-gray-500">Client</p>
          <p className="text-xs text-gray-500 mt-1">Date: _______________</p>
        </div>
      </div>
    </div>
  );
}
