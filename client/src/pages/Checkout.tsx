import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { CreditCard, Wallet, Copy, Check, AlertCircle } from "lucide-react";
import { useCurrency } from "@/hooks/useCurrency";
import { CURRENCIES, formatPrice } from "@shared/pricing";

export default function Checkout() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const currency = CURRENCIES.USD;
  const monnifyLive = false;
  const [plan, setPlan] = useState<"monthly" | "yearly">("monthly");
  const [paymentMethod, setPaymentMethod] = useState<"paypal" | "usdt" | "monnify">(
    monnifyLive && currency.code === "NGN" ? "monnify" : "paypal"
  );
  const [loading, setLoading] = useState(false);
  const [checkoutAllowed,setCheckoutAllowed]=useState(false);
  useEffect(()=>{void fetch("/api/payments/availability",{credentials:"include"}).then(r=>r.ok?r.json():{allowed:false}).then(v=>setCheckoutAllowed(v.allowed===true));},[]);
  
  // USDT payment state
  const [usdtPaymentInfo, setUsdtPaymentInfo] = useState<any>(null);
  const [transactionHash, setTransactionHash] = useState("");
  const [copied, setCopied] = useState(false);
  
  // PayPal manual payment state
  const [paypalPaymentInfo, setPaypalPaymentInfo] = useState<any>(null);
  const [paypalTransactionId, setPaypalTransactionId] = useState("");

  const prices = {
    monthly: { 
      amount: currency.monthlyPrice, 
      label: `${formatPrice(currency.monthlyPrice, currency)}/month` 
    },
    yearly: { 
      amount: currency.yearlyPrice, 
      label: `${formatPrice(currency.yearlyPrice, currency)}/year`, 
      savings: `Save ${formatPrice(currency.monthlyPrice * 12 - currency.yearlyPrice, currency)}` 
    },
  };

  const handleMonnifyCheckout = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/payments/monnify/initialize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ plan }),
      });

      if (!response.ok) {
        throw new Error("Failed to initialize Monnify payment");
      }

      const data = await response.json();
      
      // Redirect to Monnify checkout
      window.location.href = data.checkoutUrl;
    } catch (error: any) {
      toast({
        title: "Payment Error",
        description: error.message || "Failed to initiate Monnify checkout",
        variant: "destructive",
      });
      setLoading(false);
    }
  };

  const handlePayPalInitiate = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/payments/paypal/manual-initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ plan }),
      });

      if (!response.ok) {
        throw new Error("Failed to initiate PayPal payment");
      }

      const data = await response.json();
      setPaypalPaymentInfo(data);
      
      toast({
        title: "Payment Details Generated",
        description: "Please send payment to the PayPal email shown below",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to generate payment details",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handlePayPalVerify = async () => {
    if (!paypalTransactionId || !paypalPaymentInfo) {
      toast({
        title: "Missing Information",
        description: "Please enter your PayPal transaction ID",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/payments/paypal/manual-verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          paymentReference: paypalPaymentInfo.paymentReference,
          transactionId: paypalTransactionId,
          plan,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to submit payment verification");
      }

      const data = await response.json();
      
      toast({
        title: "Payment Submitted!",
        description: data.message,
      });

      // Redirect to success page
      setTimeout(() => {
        setLocation("/payment/pending");
      }, 2000);
    } catch (error: any) {
      toast({
        title: "Verification Error",
        description: error.message || "Failed to verify payment",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUSDTInitiate = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/payments/usdt/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ plan }),
      });

      if (!response.ok) {
        throw new Error("Failed to initiate USDT payment");
      }

      const data = await response.json();
      setUsdtPaymentInfo(data);
      
      toast({
        title: "Payment Details Generated",
        description: "Please send USDT to the address shown below",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to generate payment details",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUSDTVerify = async () => {
    if (!transactionHash || !usdtPaymentInfo) {
      toast({
        title: "Missing Information",
        description: "Please enter your transaction hash",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/payments/usdt/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          paymentReference: usdtPaymentInfo.paymentReference,
          transactionHash,
          plan,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to submit payment verification");
      }

      const data = await response.json();
      
      toast({
        title: "Payment Submitted!",
        description: data.message,
      });

      // Redirect to success page
      setTimeout(() => {
        setLocation("/payment/pending");
      }, 2000);
    } catch (error: any) {
      toast({
        title: "Verification Error",
        description: error.message || "Failed to verify payment",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async (text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { window.prompt("Copy these payment details:",text); return; }
    setCopied(true);
    toast({
      title: "Copied!",
      description: "Payment details copied to clipboard",
    });
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      
      <main className="flex-1 container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-serif font-bold text-primary mb-3">
              Upgrade to Pro
            </h1>
            <p className="text-muted-foreground text-lg">
              USD pricing. Activation follows verification and review. Manual renewal; no automatic recurring charges.
            </p>
          </div>

          {!checkoutAllowed && <p role="status" className="border rounded p-4 mb-4">Paid checkout is in controlled acceptance. Sign in with an authorized pilot account or contact support. Do not send funds until payment details are available.</p>}
          {/* Plan Selection */}
          <Card className="mb-6">
            <CardHeader>
              <CardTitle>Select Plan</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  onClick={() => {setPlan("monthly");setPaypalPaymentInfo(null);setUsdtPaymentInfo(null);}}
                  className={`p-4 border-2 rounded-lg transition-all ${
                    plan === "monthly"
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <div className="font-semibold text-lg">Monthly</div>
                  <div className="text-2xl font-bold text-primary">{prices.monthly.label.split('/')[0]}</div>
                  <div className="text-sm text-muted-foreground">per month</div>
                </button>
                
                <button
                  onClick={() => {setPlan("yearly");setPaypalPaymentInfo(null);setUsdtPaymentInfo(null);}}
                  className={`p-4 border-2 rounded-lg transition-all relative ${
                    plan === "yearly"
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <div className="absolute -top-2 -right-2 bg-green-500 text-white text-xs px-2 py-1 rounded-full">
                    {prices.yearly.savings}
                  </div>
                  <div className="font-semibold text-lg">Yearly</div>
                  <div className="text-2xl font-bold text-primary">{prices.yearly.label.split('/')[0]}</div>
                  <div className="text-sm text-muted-foreground">per year</div>
                </button>
              </div>
            </CardContent>
          </Card>

          {/* Payment Method Selection */}
          <Tabs value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as any)} className="mb-6">
            <TabsList className={`grid w-full ${monnifyLive && currency.code === "NGN" ? "grid-cols-3" : "grid-cols-2"}`}>
              {monnifyLive && currency.code === "NGN" && (
                <TabsTrigger value="monnify" className="gap-2">
                  <CreditCard className="h-4 w-4" />
                  Monnify
                </TabsTrigger>
              )}
              <TabsTrigger value="paypal" className="gap-2">
                <CreditCard className="h-4 w-4" />
                PayPal
              </TabsTrigger>
              <TabsTrigger value="usdt" className="gap-2">
                <Wallet className="h-4 w-4" />
                USDT
              </TabsTrigger>
            </TabsList>

            {/* Deferred legacy Monnify markup, inaccessible while monnifyLive=false */}
            {monnifyLive && <TabsContent value="monnify">
              <Card>
                <CardHeader>
                  <CardTitle>Pay with Monnify 🇳🇬</CardTitle>
                  <CardDescription>
                    Pay with Card, Bank Transfer, or USSD - Secure Nigerian payment gateway
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="bg-green-50 dark:bg-green-950/20 p-4 rounded-lg">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-green-600 dark:text-green-400 mt-0.5" />
                      <div className="text-sm text-green-900 dark:text-green-100">
                        You'll be redirected to Monnify's secure checkout. 
                        Pay with your Nigerian debit card, bank transfer, or USSD.
                      </div>
                    </div>
                  </div>

                  <div className="pt-4">
                    <div className="text-sm text-muted-foreground mb-4">
                      Selected Plan: <span className="font-semibold text-foreground">
                        Pro {plan === "monthly" ? "Monthly" : "Yearly"} - {prices[plan].label}
                      </span>
                    </div>
                    
                    <Button
                      onClick={handleMonnifyCheckout}
                      disabled={loading || !checkoutAllowed}
                      className="w-full"
                      size="lg"
                    >
                      {loading ? "Processing..." : "Continue to Monnify"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>}
            {/* PayPal Payment (USD) */}
            <TabsContent value="paypal">
              <Card>
                <CardHeader>
                  <CardTitle>Pay with PayPal</CardTitle>
                  <CardDescription>
                    Send payment via PayPal and submit transaction ID
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!paypalPaymentInfo ? (
                    <>
                      <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg">
                        <div className="flex items-start gap-3">
                          <AlertCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5" />
                          <div className="text-sm text-blue-900 dark:text-blue-100 space-y-2">
                            <p className="font-semibold">Payment Instructions:</p>
                            <ul className="list-disc list-inside space-y-1">
                              <li>Send exact amount to our PayPal email</li>
                              <li>Include payment reference in notes</li>
                              <li>Save your PayPal transaction ID</li>
                              <li>Manual verification requires review</li>
                            </ul>
                          </div>
                        </div>
                      </div>

                      <div className="pt-4">
                        <div className="text-sm text-muted-foreground mb-4">
                          Amount to pay: <span className="font-semibold text-foreground text-lg">
                            ${plan === "monthly" ? "10" : "100"} USD
                          </span>
                        </div>
                        
                        <Button
                          onClick={handlePayPalInitiate}
                          disabled={loading}
                          className="w-full"
                          size="lg"
                        >
                          {loading ? "Generating..." : "Generate Payment Details"}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-6">
                      {/* Payment Details */}
                      <div className="space-y-4">
                        <div>
                          <Label className="text-sm font-semibold">Amount to Send</Label>
                          <div className="text-2xl font-bold text-primary">
                            ${paypalPaymentInfo.amount} USD
                          </div>
                        </div>

                        <div>
                          <Label className="text-sm font-semibold mb-2 block">
                            PayPal Email
                          </Label>
                          <div className="flex gap-2">
                            <Input
                              value={paypalPaymentInfo.paypalEmail}
                              readOnly
                              className="font-mono text-sm"
                            />
                            <Button
                              variant="outline"
                              size="icon"
                              aria-label="Copy PayPal email"
                              onClick={() => void copyToClipboard(paypalPaymentInfo.paypalEmail)}
                            >
                              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                            </Button>
                          </div>
                        </div>

                        <p className="text-xs break-all">Request expires: {new Date((paymentMethod === "paypal" ? paypalPaymentInfo : usdtPaymentInfo).expiresAt).toLocaleString()}</p>
                        <div>
                          <Label className="text-sm font-semibold">Payment Reference</Label>
                          <div className="text-sm font-mono bg-muted p-2 rounded">
                            {paypalPaymentInfo.paymentReference}
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            Include this in your PayPal payment notes
                          </p>
                        </div>
                      </div>

                      {/* Instructions */}
                      <div className="bg-blue-50 dark:bg-blue-950/20 p-4 rounded-lg">
                        <Label className="text-sm font-semibold mb-2 block">Instructions</Label>
                        <ol className="text-sm text-blue-900 dark:text-blue-100 space-y-1 list-decimal list-inside">
                          {paypalPaymentInfo.instructions.map((instruction: string, i: number) => (
                            <li key={i}>{instruction}</li>
                          ))}
                        </ol>
                      </div>

                      {/* Transaction ID Input */}
                      <div className="space-y-2">
                        <Label htmlFor="paypal-tx-id">PayPal Transaction ID</Label>
                        <Input
                          id="paypal-tx-id"
                          placeholder="Enter your PayPal transaction ID"
                          value={paypalTransactionId}
                          onChange={(e) => setPaypalTransactionId(e.target.value)}
                        />
                        <p className="text-xs text-muted-foreground">
                          You can find this in your PayPal transaction history
                        </p>
                      </div>

                      <Button
                        onClick={handlePayPalVerify}
                        disabled={loading || !checkoutAllowed || !paypalTransactionId}
                        className="w-full"
                        size="lg"
                      >
                        {loading ? "Submitting..." : "Submit for Verification"}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            {/* USDT Payment */}
            <TabsContent value="usdt">
              <Card>
                <CardHeader>
                  <CardTitle>Pay with USDT (BEP20)</CardTitle>
                  <CardDescription>
                    Send USDT on Binance Smart Chain (BSC) network
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!usdtPaymentInfo ? (
                    <>
                      <div className="bg-yellow-50 dark:bg-yellow-950/20 p-4 rounded-lg">
                        <div className="flex items-start gap-3">
                          <AlertCircle className="h-5 w-5 text-yellow-600 dark:text-yellow-400 mt-0.5" />
                          <div className="text-sm text-yellow-900 dark:text-yellow-100 space-y-2">
                            <p className="font-semibold">Important:</p>
                            <ul className="list-disc list-inside space-y-1">
                              <li>Only send USDT on BSC (BEP20) network</li>
                              <li>Send the exact amount shown</li>
                              <li>Manual verification requires review</li>
                              <li>Save your transaction hash</li>
                            </ul>
                          </div>
                        </div>
                      </div>

                      <div className="pt-4">
                        <div className="text-sm text-muted-foreground mb-4">
                          Amount to pay: <span className="font-semibold text-foreground text-lg">
                            {prices[plan].amount} USDT
                          </span>
                        </div>
                        
                        <Button
                          onClick={handleUSDTInitiate}
                          disabled={loading}
                          className="w-full"
                          size="lg"
                        >
                          {loading ? "Generating..." : "Generate Payment Address"}
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-6">
                      {/* Payment Details */}
                      <div className="space-y-4">
                        <div>
                          <Label className="text-sm font-semibold">Amount to Send</Label>
                          <div className="text-2xl font-bold text-primary">
                            {usdtPaymentInfo.amount} USDT
                          </div>
                        </div>

                        <div>
                          <Label className="text-sm font-semibold">Network</Label>
                          <div className="text-lg font-medium">
                            {usdtPaymentInfo.network}
                          </div>
                          <p className="text-xs break-all">Accepted token contract: {usdtPaymentInfo.tokenContract}</p>
                        </div>

                        <div>
                          <Label className="text-sm font-semibold mb-2 block">
                            Wallet Address
                          </Label>
                          <div className="flex gap-2">
                            <Input
                              value={usdtPaymentInfo.walletAddress}
                              readOnly
                              className="font-mono text-sm"
                            />
                            <Button
                              variant="outline"
                              size="icon"
                              aria-label="Copy USDT wallet address"
                              onClick={() => void copyToClipboard(usdtPaymentInfo.walletAddress)}
                            >
                              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                            </Button>
                          </div>
                        </div>

                        <div>
                          <Label className="text-sm font-semibold">Payment Reference</Label>
                          <div className="font-mono text-sm text-muted-foreground">
                            {usdtPaymentInfo.paymentReference}
                          </div>
                        </div>
                      </div>

                      {/* Instructions */}
                      <div className="bg-muted p-4 rounded-lg">
                        <div className="font-semibold mb-2">Instructions:</div>
                        <ol className="text-sm space-y-1 list-decimal list-inside">
                          {usdtPaymentInfo.instructions.map((instruction: string, i: number) => (
                            <li key={i}>{instruction}</li>
                          ))}
                        </ol>
                      </div>

                      {/* Transaction Hash Input */}
                      <div className="space-y-2">
                        <Label htmlFor="txHash">Transaction Hash</Label>
                        <Input
                          id="txHash"
                          placeholder="Enter your transaction hash (0x...)"
                          value={transactionHash}
                          onChange={(e) => setTransactionHash(e.target.value)}
                          className="font-mono"
                        />
                        <p className="text-xs text-muted-foreground">
                          You can find this in your wallet after sending the payment
                        </p>
                      </div>

                      <Button
                        onClick={handleUSDTVerify}
                        disabled={loading || !checkoutAllowed || !transactionHash}
                        className="w-full"
                        size="lg"
                      >
                        {loading ? "Submitting..." : "Submit for Verification"}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </main>

      <Footer />
    </div>
  );
}
