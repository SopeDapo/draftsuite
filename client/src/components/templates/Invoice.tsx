import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency, CURRENCIES } from "@/lib/currencyFormatter";
import { calculateBillingTotals } from "@shared/billing";

interface InvoiceItem {
  description: string;
  quantity: number;
  rate: number;
  amount: number;
}

interface InvoiceData {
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
  discountRate: number;
  paymentTerms: string;
  paymentInstructions: string;
  currency: string;
}

interface InvoiceProps {
  data: InvoiceData;
  onDataChange: (data: InvoiceData) => void;
  logo?: string | null;
  isPaid?: boolean;
  paymentData?: {
    paymentMethod: string;
    paymentReference: string;
    paidAt: string;
  };
}

export function Invoice({ data, onDataChange, logo, isPaid, paymentData }: InvoiceProps) {
  const handleItemChange = (index: number, field: keyof InvoiceItem, value: string | number) => {
    const newItems = [...data.items];
    newItems[index] = { ...newItems[index], [field]: value };
    
    // Recalculate amount
    if (field === 'quantity' || field === 'rate') {
      newItems[index].amount = newItems[index].quantity * newItems[index].rate;
    }
    
    onDataChange({ ...data, items: newItems });
  };

  const addItem = () => {
    onDataChange({
      ...data,
      items: [...data.items, { description: "New item", quantity: 1, rate: 0, amount: 0 }]
    });
  };

  const removeItem = (index: number) => {
    const newItems = [...data.items];
    newItems.splice(index, 1);
    onDataChange({ ...data, items: newItems });
  };

  const { subtotal, discount, tax, total } = calculateBillingTotals(data.items, data.discountRate, data.taxRate);

  return (
    <div className="bg-white shadow-lg mx-auto p-8 md:p-16 min-h-[1123px] w-full max-w-[794px] text-slate-800 relative">
      {/* PAID Watermark */}
      {isPaid && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          <div className="text-green-600 opacity-10 font-bold transform -rotate-45" style={{ fontSize: '180px' }}>
            PAID
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex justify-between items-start mb-12 relative z-20">
        <div>
          {logo && (
            <img src={logo} alt="Logo" className="max-w-[140px] max-h-20 object-contain mb-4" />
          )}
          <h1 className="text-4xl font-serif font-bold text-primary">INVOICE</h1>
          {isPaid && (
            <div className="mt-2 inline-block bg-green-600 text-white px-3 py-1 rounded text-xs font-bold">
              ✓ PAYMENT RECEIVED
            </div>
          )}
        </div>
        <div className="text-right">
          <div className="mb-4">
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Invoice #</label>
            <input
              type="text"
              value={data.invoiceNumber}
              onChange={(e) => onDataChange({ ...data, invoiceNumber: e.target.value })}
              className="text-right border-b border-gray-300 pb-1 text-sm font-mono focus:outline-none focus:border-gray-600 bg-transparent"
            />
          </div>
          <div className="mb-2">
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Date</label>
            <input
              type="text"
              value={data.date}
              onChange={(e) => onDataChange({ ...data, date: e.target.value })}
              className="text-right border-b border-gray-300 pb-1 text-sm focus:outline-none focus:border-gray-600 bg-transparent"
            />
          </div>
          <div className="mb-2">
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Due Date</label>
            <input
              type="text"
              value={data.dueDate}
              onChange={(e) => onDataChange({ ...data, dueDate: e.target.value })}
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

      {/* Bill From/To */}
      <div className="grid grid-cols-2 gap-12 mb-12">
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
            From
          </label>
          <input
            type="text"
            value={data.billFrom}
            onChange={(e) => onDataChange({ ...data, billFrom: e.target.value })}
            className="w-full border-none pb-1 text-sm font-semibold focus:outline-none bg-transparent"
            placeholder="Your Company"
          />
          <textarea
            className="w-full resize-none border-none p-0 text-xs leading-relaxed focus:ring-0 bg-transparent text-gray-600"
            rows={3}
            value={data.billFromAddress}
            onChange={(e) => onDataChange({ ...data, billFromAddress: e.target.value })}
            placeholder="Your Address"
          />
          <input
            type="text"
            value={data.billFromEmail}
            onChange={(e) => onDataChange({ ...data, billFromEmail: e.target.value })}
            className="w-full border-none text-xs focus:outline-none bg-transparent text-gray-600 mt-1"
            placeholder="email@company.com"
          />
        </div>
        
        <div>
          <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
            Bill To
          </label>
          <input
            type="text"
            value={data.billTo}
            onChange={(e) => onDataChange({ ...data, billTo: e.target.value })}
            className="w-full border-none pb-1 text-sm font-semibold focus:outline-none bg-transparent"
            placeholder="Client Name"
          />
          <textarea
            className="w-full resize-none border-none p-0 text-xs leading-relaxed focus:ring-0 bg-transparent text-gray-600"
            rows={3}
            value={data.billToAddress}
            onChange={(e) => onDataChange({ ...data, billToAddress: e.target.value })}
            placeholder="Client Address"
          />
        </div>
      </div>

      {/* Items Table */}
      <div className="mb-8">
        <table className="w-full">
          <thead>
            <tr className="border-b-2 border-gray-800">
              <th className="text-left py-3 text-xs font-bold text-gray-700 uppercase tracking-wider">Description</th>
              <th className="text-right py-3 text-xs font-bold text-gray-700 uppercase tracking-wider w-20">Qty</th>
              <th className="text-right py-3 text-xs font-bold text-gray-700 uppercase tracking-wider w-24">Rate</th>
              <th className="text-right py-3 text-xs font-bold text-gray-700 uppercase tracking-wider w-28">Amount</th>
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
                    placeholder="Item description"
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
                    value={item.rate}
                    onChange={(e) => handleItemChange(index, 'rate', parseFloat(e.target.value) || 0)}
                    className="w-full text-right border-none text-sm focus:outline-none bg-transparent"
                  />
                </td>
                <td className="py-3 text-right text-sm font-medium">
                  {formatCurrency(item.amount, data.currency || 'USD')}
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

      {/* Totals */}
      <div className="flex justify-end mb-12">
        <div className="w-64">
          <div className="flex justify-between py-2 text-sm">
            <span className="text-gray-600">Subtotal:</span>
            <span className="font-medium">{formatCurrency(subtotal, data.currency || 'USD')}</span>
          </div>
          <div className="flex justify-between py-2 text-sm items-center">
            <div className="flex items-center gap-2"><span className="text-gray-600">Discount:</span><input type="number" min="0" max="100" value={data.discountRate || 0} onChange={(e) => onDataChange({ ...data, discountRate: Number(e.target.value) || 0 })} className="w-12 text-right border-b border-gray-300 text-xs bg-transparent"/><span className="text-xs text-gray-500">%</span></div>
            <span className="font-medium">-{formatCurrency(discount, data.currency || 'USD')}</span>
          </div>
          <div className="flex justify-between py-2 text-sm items-center">
            <div className="flex items-center gap-2">
              <span className="text-gray-600">Tax:</span>
              <input
                type="number"
                value={data.taxRate}
                onChange={(e) => onDataChange({ ...data, taxRate: parseFloat(e.target.value) || 0 })}
                className="w-12 text-right border-b border-gray-300 text-xs focus:outline-none bg-transparent"
              />
              <span className="text-xs text-gray-500">%</span>
            </div>
            <span className="font-medium">{formatCurrency(tax, data.currency || 'USD')}</span>
          </div>
          <div className="flex justify-between py-3 border-t-2 border-gray-800 text-lg font-bold">
            <span>Total:</span>
            <span className="text-primary">{formatCurrency(total, data.currency || 'USD')}</span>
          </div>
        </div>
      </div>

      {/* Notes */}
      <div className="mb-8">
        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">
          Notes
        </label>
        <textarea
          className="w-full resize-none border border-gray-200 rounded p-3 text-sm leading-relaxed focus:ring-1 focus:ring-gray-400 bg-white"
          rows={3}
          value={data.notes}
          onChange={(e) => onDataChange({ ...data, notes: e.target.value })}
          placeholder="Payment terms, thank you message, etc."
        />
      </div>
      <div className="grid grid-cols-2 gap-6 mb-8"><div><label className="block text-xs font-bold text-gray-500 uppercase mb-2">Payment Terms</label><textarea rows={3} value={data.paymentTerms || ""} onChange={(e) => onDataChange({ ...data, paymentTerms: e.target.value })} className="w-full border rounded p-3 text-sm"/></div><div><label className="block text-xs font-bold text-gray-500 uppercase mb-2">Payment Instructions</label><textarea rows={3} value={data.paymentInstructions || ""} onChange={(e) => onDataChange({ ...data, paymentInstructions: e.target.value })} className="w-full border rounded p-3 text-sm"/></div></div>

      {/* Payment Acknowledgment */}
      {isPaid && paymentData && (
        <div className="border-t-2 border-green-600 pt-6 mt-8">
          <div className="bg-green-50 border border-green-200 rounded-lg p-6">
            <h3 className="text-lg font-bold text-green-800 mb-4 flex items-center gap-2">
              <span className="text-2xl">✓</span> Payment Acknowledgment
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-600 font-medium">Payment Date:</span>
                <p className="text-gray-900 font-semibold mt-1">
                  {new Date(paymentData.paidAt).toLocaleDateString('en-US', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </p>
              </div>
              <div>
                <span className="text-gray-600 font-medium">Payment Method:</span>
                <p className="text-gray-900 font-semibold mt-1">{paymentData.paymentMethod}</p>
              </div>
              <div className="col-span-2">
                <span className="text-gray-600 font-medium">Payment Reference:</span>
                <p className="text-gray-900 font-semibold mt-1 font-mono">{paymentData.paymentReference}</p>
              </div>
              <div className="col-span-2">
                <span className="text-gray-600 font-medium">Amount Paid:</span>
                <p className="text-green-700 font-bold text-xl mt-1">{formatCurrency(total, data.currency || 'USD')}</p>
              </div>
            </div>
            <p className="text-xs text-gray-600 mt-4 italic">
              This invoice has been paid in full. Thank you for your business!
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
