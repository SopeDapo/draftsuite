import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface NDAData {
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

interface NDAProps {
  data: NDAData;
  onDataChange: (data: NDAData) => void;
  logo?: string | null;
}

export function NDA({ data, onDataChange, logo }: NDAProps) {
  const handleInfoChange = (index: number, value: string) => {
    const newInfo = [...data.confidentialInfo];
    newInfo[index] = value;
    onDataChange({ ...data, confidentialInfo: newInfo });
  };

  const addInfo = () => {
    onDataChange({ ...data, confidentialInfo: [...data.confidentialInfo, "New confidential information category"] });
  };

  const removeInfo = (index: number) => {
    const newInfo = [...data.confidentialInfo];
    newInfo.splice(index, 1);
    onDataChange({ ...data, confidentialInfo: newInfo });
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
            Non-Disclosure Agreement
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
              Disclosing Party
            </label>
            <input
              type="text"
              value={data.disclosingParty}
              onChange={(e) => onDataChange({ ...data, disclosingParty: e.target.value })}
              className="w-full border-b border-gray-300 pb-1 text-sm font-medium focus:outline-none focus:border-gray-600 bg-transparent"
              placeholder="Party Name"
            />
            <textarea
              className="w-full resize-none border-none p-0 text-xs leading-relaxed focus:ring-0 bg-transparent text-gray-600 mt-2"
              rows={3}
              value={data.disclosingAddress}
              onChange={(e) => onDataChange({ ...data, disclosingAddress: e.target.value })}
              placeholder="Address"
            />
          </div>
          
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
              Receiving Party
            </label>
            <input
              type="text"
              value={data.receivingParty}
              onChange={(e) => onDataChange({ ...data, receivingParty: e.target.value })}
              className="w-full border-b border-gray-300 pb-1 text-sm font-medium focus:outline-none focus:border-gray-600 bg-transparent"
              placeholder="Party Name"
            />
            <textarea
              className="w-full resize-none border-none p-0 text-xs leading-relaxed focus:ring-0 bg-transparent text-gray-600 mt-2"
              rows={3}
              value={data.receivingAddress}
              onChange={(e) => onDataChange({ ...data, receivingAddress: e.target.value })}
              placeholder="Address"
            />
          </div>
        </div>
      </div>

      {/* Purpose */}
      <div className="mb-8">
        <h2 className="text-lg font-serif font-bold text-gray-800 mb-3 uppercase tracking-wide">
          Purpose
        </h2>
        <textarea
          className="w-full resize-none border border-gray-200 rounded p-3 text-sm leading-relaxed focus:ring-1 focus:ring-gray-400 focus:border-gray-400 bg-white min-h-[80px]"
          value={data.purpose}
          onChange={(e) => onDataChange({ ...data, purpose: e.target.value })}
          placeholder="Describe the purpose of this agreement..."
        />
      </div>

      {/* Confidential Information */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-serif font-bold text-gray-800 uppercase tracking-wide">
            Confidential Information
          </h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={addInfo}
            className="h-7 w-7 p-0 rounded-full hover:bg-gray-100"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-xs text-gray-600 mb-4">
          The following information shall be considered confidential:
        </p>
        <div className="space-y-3">
          {data.confidentialInfo.map((info, index) => (
            <div key={index} className="flex items-start group">
              <span className="text-gray-600 font-medium mr-3 mt-1 text-sm">{index + 1}.</span>
              <div className="flex-1">
                <textarea
                  value={info}
                  onChange={(e) => handleInfoChange(index, e.target.value)}
                  className="w-full resize-none border-none p-0 text-sm leading-relaxed focus:ring-0 bg-transparent text-gray-700"
                  rows={2}
                />
              </div>
              <button
                onClick={() => removeInfo(index)}
                className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-600 transition-opacity ml-2 mt-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Obligations */}
      <div className="mb-8 bg-gray-50 p-4 rounded">
        <h2 className="text-base font-serif font-bold text-gray-800 mb-3 uppercase tracking-wide">
          Obligations of Receiving Party
        </h2>
        <ul className="space-y-2 text-sm text-gray-700">
          <li className="flex items-start">
            <span className="mr-2">•</span>
            <span>Maintain confidentiality of all disclosed information</span>
          </li>
          <li className="flex items-start">
            <span className="mr-2">•</span>
            <span>Use information solely for the stated purpose</span>
          </li>
          <li className="flex items-start">
            <span className="mr-2">•</span>
            <span>Not disclose to third parties without written consent</span>
          </li>
          <li className="flex items-start">
            <span className="mr-2">•</span>
            <span>Return or destroy all confidential materials upon request</span>
          </li>
        </ul>
      </div>

      {/* Duration */}
      <div className="mb-12">
        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
          Agreement Duration
        </label>
        <input
          type="text"
          value={data.duration}
          onChange={(e) => onDataChange({ ...data, duration: e.target.value })}
          className="w-full border-b border-gray-300 pb-1 text-sm focus:outline-none focus:border-gray-600 bg-transparent max-w-xs"
          placeholder="e.g., 2 years from date of disclosure"
        />
      </div>

      {/* Signatures */}
      <div className="grid grid-cols-2 gap-12 pt-12 border-t border-gray-200">
        <div>
          <div className="border-b border-gray-400 mb-2 h-16"></div>
          <p className="text-xs text-gray-600 font-medium">{data.disclosingParty}</p>
          <p className="text-xs text-gray-500">Disclosing Party</p>
          <p className="text-xs text-gray-500 mt-1">Date: _______________</p>
        </div>
        
        <div>
          <div className="border-b border-gray-400 mb-2 h-16"></div>
          <p className="text-xs text-gray-600 font-medium">{data.receivingParty}</p>
          <p className="text-xs text-gray-500">Receiving Party</p>
          <p className="text-xs text-gray-500 mt-1">Date: _______________</p>
        </div>
      </div>
    </div>
  );
}
