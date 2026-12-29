// Pricing configuration with multi-currency support

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  monthlyPrice: number;
  yearlyPrice: number;
  locale: string;
}

export const CURRENCIES: Record<string, CurrencyConfig> = {
  USD: {
    code: "USD",
    symbol: "$",
    name: "US Dollar",
    monthlyPrice: 10,
    yearlyPrice: 100,
    locale: "en-US",
  },
  NGN: {
    code: "NGN",
    symbol: "₦",
    name: "Nigerian Naira",
    monthlyPrice: 8000,
    yearlyPrice: 80000,
    locale: "en-NG",
  },
};

export const COUNTRY_TO_CURRENCY: Record<string, string> = {
  NG: "NGN", // Nigeria
  US: "USD",
  GB: "USD",
  CA: "USD",
  AU: "USD",
  // Add more African countries with USD as default for now
  GH: "USD", // Ghana - can add GHS later
  KE: "USD", // Kenya - can add KES later
  ZA: "USD", // South Africa - can add ZAR later
  EG: "USD", // Egypt
  // Default to USD for other countries
};

export function getCurrencyForCountry(countryCode: string): CurrencyConfig {
  const currencyCode = COUNTRY_TO_CURRENCY[countryCode] || "USD";
  return CURRENCIES[currencyCode];
}

export function formatPrice(amount: number, currency: CurrencyConfig): string {
  return new Intl.NumberFormat(currency.locale, {
    style: "currency",
    currency: currency.code,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getDefaultCurrency(): CurrencyConfig {
  return CURRENCIES.USD;
}
