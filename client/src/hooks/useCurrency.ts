import { useState, useEffect } from "react";
import { CurrencyConfig, getCurrencyForCountry, getDefaultCurrency } from "@shared/pricing";

interface GeolocationResponse {
  country_code: string;
  country_name: string;
}

export function useCurrency() {
  const [currency, setCurrency] = useState<CurrencyConfig>(getDefaultCurrency());
  const [isLoading, setIsLoading] = useState(true);
  const [countryCode, setCountryCode] = useState<string>("US");

  useEffect(() => {
    detectCurrency();
  }, []);

  const detectCurrency = async () => {
    try {
      // Try to get country from IP geolocation
      const response = await fetch("https://ipapi.co/json/");
      const data: GeolocationResponse = await response.json();
      
      if (data.country_code) {
        setCountryCode(data.country_code);
        const detectedCurrency = getCurrencyForCountry(data.country_code);
        setCurrency(detectedCurrency);
        
        // Store in localStorage for future visits
        localStorage.setItem("userCountry", data.country_code);
        localStorage.setItem("userCurrency", detectedCurrency.code);
      }
    } catch (error) {
      console.error("Failed to detect location:", error);
      
      // Fallback to localStorage if available
      const savedCountry = localStorage.getItem("userCountry");
      const savedCurrency = localStorage.getItem("userCurrency");
      
      if (savedCountry && savedCurrency) {
        setCountryCode(savedCountry);
        const detectedCurrency = getCurrencyForCountry(savedCountry);
        setCurrency(detectedCurrency);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const changeCurrency = (currencyCode: string) => {
    const newCurrency = getCurrencyForCountry(currencyCode);
    setCurrency(newCurrency);
    localStorage.setItem("userCurrency", newCurrency.code);
  };

  return {
    currency,
    countryCode,
    isLoading,
    changeCurrency,
  };
}
