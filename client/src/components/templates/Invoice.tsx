import { Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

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
}

interface InvoiceProps {
  data: InvoiceData;
  onDataChange: (data: InvoiceData) => void;
  logo?: string | null;
}

export function Invoice({ data, onDataChange, logo }: InvoiceProps) {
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

  const subtotal = data.items.reduce((sum, item) => sum + item.amount, 0);
  const tax = subtotal * (data.taxRate / 100);
  const total = subtotal + tax;

  return (
    <div className="bg-white shadow-lg mx-auto p-8 md:p-16 min-h-[1123px] w-full max-w-[794px] text-slate-800">
      {/* Header */}
      <div className="flex justify-between items-start mb-12">
        <div>
          {logo && (
            <img src={logo} alt="Logo" className="max-w-[140px] max-h-20 object-contain mb-4" />
          )}
          <h1 className="text-4xl font-serif font-bold text-primary">INVOICE</h1>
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
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-1">Due Date</label>
            <input
              type="text"
              value={data.dueDate}
              onChange={(e) => onDataChange({ ...data, dueDate: e.target.value })}
              className="text-right border-b border-gray-300 pb-1 text-sm focus:outline-none focus:border-gray-600 bg-transparent"
            />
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
                  ${item.amount.toFixed(2)}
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
            <span className="font-medium">${subtotal.toFixed(2)}</span>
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
            <span className="font-medium">${tax.toFixed(2)}</span>
          </div>
          <div className="flex justify-between py-3 border-t-2 border-gray-800 text-lg font-bold">
            <span>Total:</span>
            <span className="text-primary">${total.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Notes */}
      <div>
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
    </div>
  );
}
