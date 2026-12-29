import type { Express } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { db } from "../db";
import { users, subscriptions, pendingPayments } from '@shared/schema';
import { eq, and } from 'drizzle-orm';
import crypto from "crypto";
import { paymentRateLimit } from '../middleware/security';
import { paymentMatches, shouldActivatePayment } from '../security/paymentValidation';

// Monnify API configuration
const MONNIFY_BASE_URL = process.env.MONNIFY_BASE_URL || "https://sandbox.monnify.com";
const MONNIFY_API_KEY = process.env.MONNIFY_API_KEY || "";
const MONNIFY_SECRET_KEY = process.env.MONNIFY_SECRET_KEY || "";
const MONNIFY_CONTRACT_CODE = process.env.MONNIFY_CONTRACT_CODE || "";

// Get Monnify access token
async function getMonnifyAccessToken(): Promise<string> {
  const auth = Buffer.from(`${MONNIFY_API_KEY}:${MONNIFY_SECRET_KEY}`).toString('base64');
  
  const response = await fetch(`${MONNIFY_BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${auth}`,
      'Content-Type': 'application/json',
    },
  });

  const data = await response.json();
  
  if (!data.requestSuccessful) {
    throw new Error('Failed to authenticate with Monnify');
  }
  
  return data.responseBody.accessToken;
}

// Handle subscription activation
async function handleSubscriptionActivated(subscriptionData: any) {
  const { userId, plan, transactionReference } = subscriptionData;

  // Check if subscription already exists
  const [existingSubscription] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.userId, userId))
    .limit(1);

  const tier = plan === "monthly" ? "pro_monthly" : "pro_yearly";
  const now = new Date();
  const expiresAt = new Date(
    plan === "monthly"
      ? now.setMonth(now.getMonth() + 1)
      : now.setFullYear(now.getFullYear() + 1)
  );

  if (existingSubscription) {
    // Update existing subscription
    await db
      .update(subscriptions)
      .set({
        tier,
        status: "active",
        currentPeriodStart: new Date(),
        currentPeriodEnd: expiresAt,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, existingSubscription.id));
  } else {
    // Create new subscription
    await db.insert(subscriptions).values({
      userId,
      tier,
      status: "active",
      currentPeriodStart: new Date(),
      currentPeriodEnd: expiresAt,
      stripeCustomerId: transactionReference, // Store Monnify reference
    });
  }

  // Update user subscription status
  await db
    .update(users)
    .set({
      subscriptionTier: "pro",
      subscriptionStatus: "active",
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));
}

export function registerMonnifyRoutes(app: Express) {
  app.use(['/api/payments/monnify','/api/webhooks/monnify'], (_req,res)=>{res.status(410).json({error:'Monnify payments are deferred'});});
  
  // Initialize Monnify payment
  app.post("/api/payments/monnify/initialize", requireAuth, async (req, res) => {
    try {
      if (process.env.VITE_MONNIFY_LIVE !== "true") {
        return res.status(503).json({ error: "Monnify payments are temporarily unavailable" });
      }

      const { plan } = req.body;
      const user = req.user as any;

      if (!plan || !["monthly", "yearly"].includes(plan)) {
        return res.status(400).json({ error: "Invalid plan selected" });
      }

      // Pricing in NGN
      const prices = {
        monthly: 8000,
        yearly: 80000,
      };

      const amount = prices[plan as keyof typeof prices];
      const paymentReference = `CLIENTDOCS_${crypto.randomBytes(8).toString('hex').toUpperCase()}`;

      // Get access token
      const accessToken = await getMonnifyAccessToken();

      // Initialize transaction
      const response = await fetch(`${MONNIFY_BASE_URL}/api/v1/merchant/transactions/init-transaction`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount,
          customerName: user.displayName || user.email,
          customerEmail: user.email,
          paymentReference,
          paymentDescription: `ClientDocs Pro ${plan === "monthly" ? "Monthly" : "Yearly"} Subscription`,
          currencyCode: "NGN",
          contractCode: MONNIFY_CONTRACT_CODE,
          redirectUrl: `${process.env.FRONTEND_URL}/payment/success?ref=${paymentReference}`,
          paymentMethods: ["CARD", "ACCOUNT_TRANSFER", "USSD"],
          metadata: {
            userId: user.id,
            plan,
          },
        }),
      });

      const data = await response.json();

      if (!data.requestSuccessful) {
        throw new Error(data.responseMessage || 'Failed to initialize payment');
      }

      await db.insert(pendingPayments).values({ userId: user.id, paymentReference: data.responseBody.paymentReference, transactionHash: data.responseBody.transactionReference, plan, amount, status: 'pending' });

      res.json({
        success: true,
        checkoutUrl: data.responseBody.checkoutUrl,
        paymentReference: data.responseBody.paymentReference,
        transactionReference: data.responseBody.transactionReference,
      });
    } catch (error: any) {
      console.error("Monnify initialization error:", error);
      res.status(500).json({ error: error.message || "Failed to initialize payment" });
    }
  });

  // Verify Monnify payment
  app.post('/api/payments/monnify/verify', paymentRateLimit, requireAuth, async (req, res) => {
    try {
      const { transactionReference } = req.body;
      const user = req.user as any;

      if (!transactionReference) {
        return res.status(400).json({ error: "Transaction reference is required" });
      }

      const [intent] = await db.select().from(pendingPayments).where(and(eq(pendingPayments.userId, user.id), eq(pendingPayments.transactionHash, String(transactionReference)))).limit(1);
      if (!intent) return res.status(400).json({ error: 'Payment intent not found' });
      if (intent.status === 'approved') return res.json({ success: true, status: 'paid', replay: true, plan: intent.plan });

      // Get access token
      const accessToken = await getMonnifyAccessToken();

      // Verify transaction
      const response = await fetch(
        `${MONNIFY_BASE_URL}/api/v2/transactions/${encodeURIComponent(transactionReference)}`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      if (!data.requestSuccessful) {
        throw new Error('Failed to verify transaction');
      }

      const transaction = data.responseBody;

      const expectedCurrency = 'NGN';
      const metadata = transaction.metaData || transaction.metadata || {};
      const matches = paymentMatches({ userId: intent.userId, plan: intent.plan, amount: intent.amount, paymentReference: intent.paymentReference, transactionReference: intent.transactionHash!, status: intent.status }, { userId: metadata.userId, plan: metadata.plan, amount: Number(transaction.amountPaid), currency: transaction.currencyCode, paymentReference: transaction.paymentReference, transactionReference: transaction.transactionReference, status: transaction.paymentStatus }, expectedCurrency);
      if (!matches) {
        return res.status(400).json({ error: 'Transaction does not match the expected payment' });
      }

      // Check if payment was successful
      if (transaction.paymentStatus === "PAID") {
        // Extract plan from metadata
        const plan = intent.plan;

        // Activate subscription
        await handleSubscriptionActivated({
          userId: user.id,
          plan,
          transactionReference: transaction.transactionReference,
        });
        await db.update(pendingPayments).set({ status: 'approved', approvedAt: new Date(), updatedAt: new Date() }).where(eq(pendingPayments.id, intent.id));

        res.json({
          success: true,
          status: "paid",
          amount: transaction.amountPaid,
          plan,
        });
      } else {
        res.json({
          success: false,
          status: transaction.paymentStatus.toLowerCase(),
        });
      }
    } catch (error: any) {
      console.error("Monnify verification error:", error);
      res.status(500).json({ error: "Failed to verify payment" });
    }
  });

  // Webhook for Monnify payment notifications
  app.post("/api/webhooks/monnify", async (req, res) => {
    try {
      const payload = req.body;

      // Verify webhook signature (Monnify sends hash in header)
      const signature = req.headers['monnify-signature'] as string;
      const computedHash = crypto
        .createHmac('sha512', MONNIFY_SECRET_KEY)
        .update(JSON.stringify(payload))
        .digest('hex');

      if (signature !== computedHash) {
        console.error('Invalid Monnify webhook signature');
        return res.status(400).json({ error: 'Invalid signature' });
      }

      const { eventType, eventData } = payload;

      if (eventType === 'SUCCESSFUL_TRANSACTION') {
        const { transactionReference, metaData } = eventData;
        const [intent] = await db.select().from(pendingPayments).where(eq(pendingPayments.transactionHash, String(transactionReference))).limit(1);
        const valid = intent && paymentMatches({ userId: intent.userId, plan: intent.plan, amount: intent.amount, paymentReference: intent.paymentReference, transactionReference: intent.transactionHash!, status: intent.status }, { userId: metaData?.userId, plan: metaData?.plan, amount: Number(eventData.amountPaid), currency: eventData.currencyCode, paymentReference: eventData.paymentReference, transactionReference, status: 'PAID' }, 'NGN');
        if (!valid) return res.status(400).json({ error: 'Unknown or mismatched payment intent' });

        if (shouldActivatePayment(intent.status)) {
          await handleSubscriptionActivated({
            userId: intent.userId,
            plan: intent.plan,
            transactionReference,
          });
          await db.update(pendingPayments).set({ status: 'approved', approvedAt: new Date(), updatedAt: new Date() }).where(eq(pendingPayments.id, intent.id));
        }
      }

      res.json({ success: true });
    } catch (error: any) {
      console.error("Monnify webhook error:", error);
      res.status(500).json({ error: "Webhook processing failed" });
    }
  });
}
