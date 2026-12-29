# Payment Integration Setup Guide

This guide explains how to set up PayPal and USDT (BEP20) payment integration for ClientDocs.

---

## 🎯 Overview

ClientDocs supports two payment methods:
1. **PayPal Subscriptions** - Automated recurring payments
2. **USDT (BEP20)** - Manual cryptocurrency payments on Binance Smart Chain

---

## 💳 PayPal Setup

### Step 1: Create PayPal Business Account

1. Go to [PayPal Developer](https://developer.paypal.com/)
2. Sign in or create a developer account
3. Create a Business account (required for subscriptions)

### Step 2: Create Subscription Plans

1. Go to PayPal Dashboard → Products & Services → Subscriptions
2. Create two subscription plans:
   - **Pro Monthly**: $12/month
   - **Pro Yearly**: $120/year

3. Save the Plan IDs (e.g., `P-XXXXXXXXXXXX`)

### Step 3: Get API Credentials

1. Go to [PayPal Developer Dashboard](https://developer.paypal.com/dashboard/)
2. Navigate to Apps & Credentials
3. Create a new app or use existing
4. Copy your:
   - **Client ID**
   - **Client Secret**

### Step 4: Set Up Webhooks

1. In your PayPal app settings, go to Webhooks
2. Add webhook URL: `https://yourdomain.com/api/webhooks/paypal`
3. Subscribe to these events:
   - `BILLING.SUBSCRIPTION.ACTIVATED`
   - `BILLING.SUBSCRIPTION.CANCELLED`
   - `BILLING.SUBSCRIPTION.SUSPENDED`
   - `BILLING.SUBSCRIPTION.EXPIRED`
   - `PAYMENT.SALE.COMPLETED`
4. Save the Webhook ID

### Step 5: Update Environment Variables

Add to your `.env` file:

```env
# PayPal Configuration
PAYPAL_CLIENT_ID=your_client_id_here
PAYPAL_CLIENT_SECRET=your_client_secret_here
PAYPAL_PLAN_ID_MONTHLY=P-XXXXXXXXXXXX
PAYPAL_PLAN_ID_YEARLY=P-XXXXXXXXXXXX
PAYPAL_WEBHOOK_ID=your_webhook_id_here
```

---

## 🪙 USDT (BEP20) Setup

### Step 1: Create BSC Wallet

1. Use MetaMask, Trust Wallet, or any BSC-compatible wallet
2. Make sure it's on **Binance Smart Chain (BSC)** network
3. Get your wallet address (starts with `0x...`)

### Step 2: Add USDT BEP20 Token

1. Add USDT token to your wallet
2. Contract Address: `0x55d398326f99059fF775485246999027B3197955`
3. Network: BSC (BEP20)
4. Symbol: USDT

### Step 3: Update Environment Variables

Add to your `.env` file:

```env
# USDT Payment (BSC BEP20 Network Only)
CRYPTO_WALLET_USDT_BEP20=0xYourWalletAddressHere
```

### Step 4: Manual Verification Process

When users pay with USDT:

1. User sends USDT to your wallet address
2. User submits transaction hash
3. **You manually verify** the transaction on [BSCScan](https://bscscan.com/)
4. Check:
   - Transaction is to your wallet address
   - Amount matches (12 USDT or 120 USDT)
   - Transaction is confirmed
5. Manually upgrade user to Pro in database:

```sql
-- Update user to Pro tier
UPDATE users 
SET subscription_tier = 'pro', 
    subscription_status = 'active',
    updated_at = NOW()
WHERE email = 'user@example.com';

-- Create subscription record
INSERT INTO subscriptions (
  user_id, 
  tier, 
  status, 
  current_period_start, 
  current_period_end,
  created_at,
  updated_at
) VALUES (
  'user_id_here',
  'pro_monthly', -- or 'pro_yearly'
  'active',
  NOW(),
  NOW() + INTERVAL '30 days', -- or '365 days' for yearly
  NOW(),
  NOW()
);
```

---

## 🔄 Payment Flow

### PayPal Flow

1. User clicks "Upgrade to Pro" on Pricing page
2. Redirected to `/checkout`
3. Selects PayPal payment method
4. Clicks "Continue to PayPal"
5. Redirected to PayPal to approve subscription
6. After approval, redirected back to `/payment/success`
7. System verifies subscription with PayPal API
8. User automatically upgraded to Pro

### USDT Flow

1. User clicks "Upgrade to Pro" on Pricing page
2. Redirected to `/checkout`
3. Selects USDT (BEP20) payment method
4. Clicks "Generate Payment Address"
5. System shows:
   - Your USDT wallet address
   - Amount to send (12 or 120 USDT)
   - Payment reference
   - Instructions
6. User sends USDT from their wallet
7. User enters transaction hash
8. Clicks "Submit for Verification"
9. Redirected to `/payment/pending`
10. **You manually verify and upgrade user**

---

## 🧪 Testing

### PayPal Sandbox Testing

1. Use PayPal Sandbox credentials for development
2. Create test buyer accounts in PayPal Developer Dashboard
3. Test subscription flow end-to-end
4. Verify webhooks are received

### USDT Testing

1. Use BSC Testnet for testing
2. Get test USDT from faucets
3. Test transaction submission
4. Verify manual verification process

---

## 🚀 Production Deployment

### Before Going Live:

1. **PayPal**:
   - Switch from Sandbox to Production credentials
   - Update webhook URL to production domain
   - Test with real PayPal account (small amount)

2. **USDT**:
   - Use real BSC mainnet wallet
   - Never share your private keys
   - Keep wallet secure (hardware wallet recommended)
   - Set up monitoring for incoming transactions

3. **Environment Variables**:
   ```env
   NODE_ENV=production
   FRONTEND_URL=https://yourdomain.com
   ```

4. **Security**:
   - Enable HTTPS
   - Verify webhook signatures in production
   - Add rate limiting to payment endpoints
   - Monitor for suspicious activity

---

## 📊 Admin Dashboard

### Manual USDT Verification

To manually verify and upgrade USDT payments:

1. Check BSCScan for incoming transactions
2. Verify transaction details match user submission
3. Run SQL commands to upgrade user (see above)
4. Send confirmation email to user

### Recommended: Create Admin Panel

Add admin routes to verify pending USDT payments:

```typescript
// Future enhancement: Admin panel for USDT verification
app.get("/api/admin/pending-payments", requireAuth, requireAdmin, async (req, res) => {
  // Fetch pending USDT payment submissions
  // Show transaction hash, user, amount, timestamp
  // Allow admin to approve/reject
});

app.post("/api/admin/approve-payment/:id", requireAuth, requireAdmin, async (req, res) => {
  // Approve payment and upgrade user
});
```

---

## 🔧 Troubleshooting

### PayPal Issues

**Subscription not activating:**
- Check webhook is configured correctly
- Verify webhook events are being received
- Check server logs for errors
- Ensure PayPal credentials are correct

**Redirect not working:**
- Verify `FRONTEND_URL` is set correctly
- Check PayPal return URLs in subscription creation

### USDT Issues

**User can't find transaction hash:**
- Guide them to check wallet transaction history
- Provide BSCScan link to search by wallet address

**Wrong network:**
- Emphasize BSC (BEP20) network only
- Provide clear instructions with screenshots

**Transaction not showing:**
- Check if transaction is confirmed (wait for confirmations)
- Verify they sent to correct wallet address
- Check BSCScan with transaction hash

---

## 📝 User Communication

### Email Templates

**USDT Payment Received:**
```
Subject: Payment Verification in Progress

Hi [Name],

We've received your USDT payment submission. Our team is verifying your transaction on the blockchain.

Transaction Hash: [hash]
Amount: [amount] USDT

Your account will be upgraded to Pro within 24 hours after verification.

Thank you for upgrading!
```

**USDT Payment Verified:**
```
Subject: Welcome to ClientDocs Pro! 🎉

Hi [Name],

Your payment has been verified and your account is now upgraded to Pro!

You now have access to:
✓ All 5 professional templates
✓ Unlimited exports
✓ Send documents for signature
✓ And much more...

Start creating: https://yourdomain.com/generator

Thank you for your support!
```

---

## 💡 Best Practices

1. **PayPal**:
   - Always verify webhook signatures in production
   - Handle failed payments gracefully
   - Provide clear cancellation policy

2. **USDT**:
   - Respond to verification requests within 24 hours
   - Keep detailed records of all transactions
   - Consider automated verification with BSCScan API

3. **General**:
   - Log all payment events
   - Monitor for fraud
   - Provide excellent customer support
   - Keep payment documentation up to date

---

## 🔗 Useful Links

- [PayPal Developer Docs](https://developer.paypal.com/docs/)
- [PayPal Subscriptions API](https://developer.paypal.com/docs/subscriptions/)
- [BSCScan](https://bscscan.com/)
- [BSCScan API](https://docs.bscscan.com/)
- [USDT BEP20 Contract](https://bscscan.com/token/0x55d398326f99059fF775485246999027B3197955)

---

## 📞 Support

For payment-related issues:
- Check server logs first
- Verify environment variables
- Test in sandbox/testnet before production
- Contact PayPal support for PayPal issues
- Check BSCScan for blockchain issues
