export interface Currency {
  code: string;
  symbol: string;
  name: string;
  symbolPosition: 'before' | 'after';
}

export const CURRENCIES: Currency[] = [
  { code: 'USD', symbol: '$', name: 'US Dollar', symbolPosition: 'before' },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', symbolPosition: 'before' },
  { code: 'EUR', symbol: '€', name: 'Euro', symbolPosition: 'before' },
  { code: 'GBP', symbol: '£', name: 'British Pound', symbolPosition: 'before' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', symbolPosition: 'before' },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', symbolPosition: 'before' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', symbolPosition: 'before' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', symbolPosition: 'before' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', symbolPosition: 'before' },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', symbolPosition: 'before' },
  { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling', symbolPosition: 'before' },
  { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian Cedi', symbolPosition: 'before' },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', symbolPosition: 'before' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', symbolPosition: 'before' },
  { code: 'SAR', symbol: 'ر.س', name: 'Saudi Riyal', symbolPosition: 'before' },
];

export const getCurrencyByCode = (code: string): Currency => {
  const currency = CURRENCIES.find(c => c.code === code);
  return currency || CURRENCIES[0]; // Default to USD if not found
};

export const formatCurrency = (amount: number, currencyCode: string = 'USD'): string => {
  const currency = getCurrencyByCode(currencyCode);
  const formattedAmount = amount.toFixed(2);
  
  if (currency.symbolPosition === 'before') {
    return `${currency.symbol}${formattedAmount}`;
  } else {
    return `${formattedAmount}${currency.symbol}`;
  }
};

export const getCurrencySymbol = (currencyCode: string = 'USD'): string => {
  const currency = getCurrencyByCode(currencyCode);
  return currency.symbol;
};

export const formatCurrencyForPDF = (amount: number, currencyCode: string = 'USD'): string => {
  const currency = getCurrencyByCode(currencyCode);
  const formattedAmount = amount.toLocaleString('en-US', { 
    minimumFractionDigits: 2, 
    maximumFractionDigits: 2 
  });
  
  // For currencies with non-ASCII symbols, use currency code instead
  const nonAsciiCurrencies = ['NGN', 'INR', 'CNY', 'JPY', 'AED', 'SAR', 'GHS'];
  
  if (nonAsciiCurrencies.includes(currencyCode)) {
    return `${currencyCode} ${formattedAmount}`;
  }
  
  // For ASCII-safe symbols, use the symbol
  if (currency.symbolPosition === 'before') {
    return `${currency.symbol}${formattedAmount}`;
  } else {
    return `${formattedAmount}${currency.symbol}`;
  }
};

export const convertCurrencySymbolsForPDF = (text: string, currencyCode: string = 'USD'): string => {
  const currency = getCurrencyByCode(currencyCode);
  
  // For currencies with non-ASCII symbols, replace symbol with currency code
  const nonAsciiCurrencies = ['NGN', 'INR', 'CNY', 'JPY', 'AED', 'SAR', 'GHS'];
  
  if (nonAsciiCurrencies.includes(currencyCode)) {
    // Replace the currency symbol with the currency code
    const symbolRegex = new RegExp(currency.symbol.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    return text.replace(symbolRegex, currencyCode);
  }
  
  return text;
};
