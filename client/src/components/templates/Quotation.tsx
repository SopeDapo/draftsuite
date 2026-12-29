import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency, CURRENCIES } from "@/lib/currencyFormatter";
import { calculateBillingTotals } from "@shared/billing";

interface QuotationItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
  rate?: number;
  amount?: number;
}

interface QuotationData {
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
  taxRate: number;
  discountRate: number;
  paymentInstructions: string;
  currency: string;
}

interface QuotationProps {
  data: QuotationData;
  onDataChange: (data: QuotationData) => void;
  logo?: string | null;
}

export function Quotation({ data, onDataChange, logo }: QuotationProps) {
  const handleItemChange = (index: number, field: keyof QuotationItem, value: string | number) => {
    const newItems = [...data.items];
    newItems[index] = { ...newItems[index], [field]: value };
    
    // Recalculate total
    if (field === 'quantity' || field === 'unitPrice') {
      newItems[index].rate = newItems[index].unitPrice;
      newItems[index].amount = newItems[index].quantity * newItems[index].unitPrice;
      newItems[index].total = newItems[index].amount;
    }
    
    onDataChange({ ...data, items: newItems });
  };

  const addItem = () => {
    onDataChange({
      ...data,
      items: [...data.items, { description: "New item or service", quantity: 1, unitPrice: 0, total: 0 }]
    });
  };

  const removeItem = (index: number) => {
    const newItems = [...data.items];
    newItems.splice(index, 1);
    onDataChange({ ...data, items: newItems });
  };

  const normalizedItems = data.items.map((item) => ({ ...item, rate: Number(item.rate ?? item.unitPrice ?? 0), amount: Number(item.amount ?? item.total ?? 0) }));
  const { subtotal, discount, tax, total: grandTotal } = calculateBillingTotals(normalizedItems, data.discountRate, data.taxRate);

  return (
    <div className="bg-white shadow-lg mx-auto p-8 md:p-16 min-h-[1123px] w-full max-w-[794px] text-slate-800">
      {/* Header */}
      <div className="flex justify-between items-start mb-10">
        <div>
          {logo && (
            <img src={logo} alt="Logo" className="max-w-[140px] max-h-20 object-contain mb-4" />
          )}
          <input
            type="text"
            value={data.companyName}
            onChange={(e) => onDataChange({ ...data, companyName: e.target.value })}
            className="text-xl font-bold border-none focus:outline-none bg-transparent mb-1"
            placeholder="Your Company Name"
          />
          <textarea
            className="w-full resize-none border-none p-0 text-xs leading-relaxed focus:ring-0 bg-transparent text-gray-600"
            rows={3}
            value={data.companyAddress}
            onChange={(e) => onDataChange({ ...data, companyAddress: e.target.value })}
            placeholder="Your Address"
          />
          <input
            type="text"
            value={data.companyEmail}
            onChange={(e) => onDataChange({ ...data, companyEmail: e.target.value })}
            className="w-full border-none text-xs focus:outline-none bg-transparent text-gray-600"
            placeholder="email@company.com"
          />
          <input
            type="text"
            value={data.companyPhone}
            onChange={(e) => onDataChange({ ...data, companyPhone: e.target.value })}
            className="w-full border-none text-xs focus:outline-none bg-transparent text-gray-600"
            placeholder="Phone number"
          />
        </div>
        
        <div className="text-right">
          <h1 className="text-4xl font-serif font-bold text-primary mb-4">QUOTATION</h1>
          <div className="space-y-2">
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Quote #</label>
              <input
                type="text"
                value={data.quoteNumber}
                onChange={(e) => onDataChange({ ...data, quoteNumber: e.target.value })}
                className="text-right border-b border-gray-300 pb-1 text-sm font-mono focus:outline-none focus:border-gray-600 bg-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Date</label>
              <input
                type="text"
                value={data.date}
                onChange={(e) => onDataChange({ ...data, date: e.target.value })}
                className="text-right border-b border-gray-300 pb-1 text-sm focus:outline-none focus:border-gray-600 bg-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Valid Until</label>
              <input
                type="text"
                value={data.validUntil}
                onChange={(e) => onDataChange({ ...data, validUntil: e.target.value })}
                className="text-right border-b border-gray-300 pb-1 text-sm focus:outline-none focus:border-gray-600 bg-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Currency</label>
              <select
                value={data.currency || 'USD'}
                onChange={(e) => onDataChange({ ...data, currency: e.target.value })}
                className="text-right border-b border-gray-300 pb-1 text-sm focus:outline-none focus:border-gray-600 bg-transparent cursor-pointer"
              >
                {CURRENCIES.map((curr) => (
                  <option key={curr.code} value={curr.code}>
                    {curr.code} ({curr.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Client Info */}
      <div className="mb-10 bg-gray-50 p-4 rounded">
        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
          Prepared For
        </label>
        <input
          type="text"
          value={data.clientName}
          onChange={(e) => onDataChange({ ...data, clientName: e.target.value })}
          className="w-full border-none pb-1 text-sm font-semibold focus:outline-none bg-transparent"
          placeholder="Client Name"
        />
        <textarea
          className="w-full resize-none border-none p-0 text-xs leading-relaxed focus:ring-0 bg-transparent text-gray-600"
          rows={2}
          value={data.clientAddress}
          onChange={(e) => onDataChange({ ...data, clientAddress: e.target.value })}
          placeholder="Client Address"
        />
      </div>

      {/* Items Table */}
      <div className="mb-8">
        <table className="w-full">
          <thead>
            <tr className="border-b-2 border-gray-800">
              <th className="text-left py-3 text-xs font-bold text-gray-700 uppercase tracking-wider">Item / Service</th>
              <th className="text-right py-3 text-xs font-bold text-gray-700 uppercase tracking-wider w-20">Qty</th>
              <th className="text-right py-3 text-xs font-bold text-gray-700 uppercase tracking-wider w-28">Unit Price</th>
              <th className="text-right py-3 text-xs font-bold text-gray-700 uppercase tracking-wider w-28">Total</th>
              <th className="w-8"></th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((item, index) => (
              <tr key={index} className="border-b border-gray-200 group">
                <td className="py-3">
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                    className="w-full border-none text-sm focus:outline-none bg-transparent"
                    placeholder="Item or service description"
                  />
                </td>
                <td className="py-3">
                  <input
                    type="number"
                    value={item.quantity}
                    onChange={(e) => handleItemChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                    className="w-full text-right border-none text-sm focus:outline-none bg-transparent"
                  />
                </td>
                <td className="py-3">
                  <input
                    type="number"
                    value={item.rate ?? item.unitPrice ?? 0}
                    onChange={(e) => handleItemChange(index, 'unitPrice', parseFloat(e.target.value) || 0)}
                    className="w-full text-right border-none text-sm focus:outline-none bg-transparent"
                  />
                </td>
                <td className="py-3 text-right text-sm font-medium">
                  {formatCurrency(item.amount ?? item.total ?? 0, data.currency || 'USD')}
                </td>
                <td className="py-3">
                  <button
                    onClick={() => removeItem(index)}
                    className="opacity-0 group-hover:opacity-100 text-gray-300 hover:text-red-600 transition-opacity"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={addItem}
          className="mt-3 gap-2 text-xs"
        >
          <Plus className="h-3 w-3" /> Add Item
        </Button>
      </div>

      {/* Total */}
      <div className="flex justify-end mb-10">
        <div className="w-64">
          <div className="flex justify-between py-2 text-sm"><span>Subtotal:</span><span>{formatCurrency(subtotal, data.currency)}</span></div>
          <div className="flex justify-between py-2 text-sm"><span>Discount <input type="number" min="0" max="100" value={data.discountRate || 0} onChange={(e) => onDataChange({ ...data, discountRate: Number(e.target.value) || 0 })} className="w-12 text-right border-b bg-transparent"/>%</span><span>-{formatCurrency(discount, data.currency)}</span></div>
          <div className="flex justify-between py-2 text-sm"><span>Tax <input type="number" min="0" value={data.taxRate || 0} onChange={(e) => onDataChange({ ...data, taxRate: Number(e.target.value) || 0 })} className="w-12 text-right border-b bg-transparent"/>%</span><span>{formatCurrency(tax, data.currency)}</span></div>
          <div className="flex justify-between py-4 border-t-2 border-gray-800 text-xl font-bold">
            <span>Total Quote:</span>
            <span className="text-primary">{formatCurrency(grandTotal, data.currency || 'USD')}</span>
          </div>
        </div>
      </div>
      <div className="mb-8"><label className="block text-xs font-bold text-gray-500 uppercase mb-2">Payment Instructions</label><textarea rows={3} value={data.paymentInstructions || ""} onChange={(e) => onDataChange({ ...data, paymentInstructions: e.target.value })} className="w-full border border-gray-200 rounded p-3 text-sm"/></div>

      {/* Notes and Terms */}
      <div className="grid grid-cols-2 gap-8 mb-8">
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
            Notes
          </label>
          <textarea
            className="w-full resize-none border border-gray-200 rounded p-3 text-sm leading-relaxed focus:ring-1 focus:ring-gray-400 bg-white"
            rows={4}
            value={data.notes}
            onChange={(e) => onDataChange({ ...data, notes: e.target.value })}
            placeholder="Additional information or special conditions..."
          />
        </div>
        
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
            Terms & Conditions
          </label>
          <textarea
            className="w-full resize-none border border-gray-200 rounded p-3 text-sm leading-relaxed focus:ring-1 focus:ring-gray-400 bg-white"
            rows={4}
            value={data.terms}
            onChange={(e) => onDataChange({ ...data, terms: e.target.value })}
            placeholder="Payment terms, validity period, etc."
          />
        </div>
      </div>

      {/* Footer */}
      <div className="pt-8 border-t border-gray-200 text-center">
        <p className="text-sm text-gray-600">
          Thank you for your business!
        </p>
        <p className="text-xs text-gray-500 mt-2">
          This quotation is valid until {data.validUntil}
        </p>
      </div>
    </div>
  );
}
