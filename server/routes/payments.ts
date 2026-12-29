import { registerManualRevenueRoutes } from "./revenue";
import type { Express } from "express";
import { requireAuth } from "../middleware/requireAuth";
import { db } from "../db";
import { users, subscriptions, pendingPayments } from "@shared/schema";
import { eq, and } from 'drizzle-orm';
import { PAYPAL_PLANS } from "../paypal";
import crypto from "crypto";
import { sendPaymentConfirmationEmail, sendSubscriptionEmail } from "../services/emailService";
import { paymentRateLimit } from '../middleware/security';

const paypalApiBase = () => `https://api-m.${process.env.NODE_ENV === 'production' ? '' : 'sandbox.'}paypal.com`;

// Helper function to get PayPal access token
async function getPayPalAccessToken(): Promise<string> {
  const auth = Buffer.from(
    `${process.env.PAYPAL_CLIENT_ID}:${process.env.PAYPAL_CLIENT_SECRET}`
  ).toString('base64');

  const response = await fetch(
    `https://api-m.${process.env.NODE_ENV === 'production' ? '' : 'sandbox.'}paypal.com/v1/oauth2/token`,
    {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    }
  );

  const data = await response.json();
  return data.access_token;
}

// Verify PayPal webhook signature
async function verifyPayPalWebhookSignature(req: any, webhookId: string): Promise<boolean> {
  try {
    const accessToken = await getPayPalAccessToken();
    
    const verificationData = {
      auth_algo: req.headers['paypal-auth-algo'],
      cert_url: req.headers['paypal-cert-url'],
      transmission_id: req.headers['paypal-transmission-id'],
      transmission_sig: req.headers['paypal-transmission-sig'],
      transmission_time: req.headers['paypal-transmission-time'],
      webhook_id: webhookId,
      webhook_event: req.body,
    };

    const response = await fetch(
      `https://api-m.${process.env.NODE_ENV === 'production' ? '' : 'sandbox.'}paypal.com/v1/notifications/verify-webhook-signature`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(verificationData),
      }
    );

    const result = await response.json();
    return result.verification_status === 'SUCCESS';
  } catch (error) {
    console.error('Error verifying PayPal webhook signature:', error);
    return false;
  }
}

export function registerPaymentRoutes(app: Express) {
  registerManualRevenueRoutes(app);
  app.use(['/api/payments/paypal/create-subscription','/api/payments/paypal/verify-subscription','/api/webhooks/paypal'], (_req,res)=>{res.status(410).json({error:'Automated PayPal payments are deferred'});});
  // CL2 manual routes registered first; legacy implementation retained below for reference.

  
  // Create PayPal subscription
  app.post("/api/payments/paypal/create-subscription", requireAuth, async (req, res) => {
    try {
      const { plan } = req.body; // 'monthly' or 'yearly'
      const user = req.user as any;

      if (!plan || !["monthly", "yearly"].includes(plan)) {
        return res.status(400).json({ error: "Invalid plan selected" });
      }

      const planId = plan === "monthly" 
        ? PAYPAL_PLANS.PRO_MONTHLY 
        : PAYPAL_PLANS.PRO_YEARLY;

      if (!planId) {
        return res.status(500).json({ error: "PayPal plan not configured" });
      }

      // Create subscription with PayPal
      const request = {
        planId,
        subscriber: {
          emailAddress: user.email || "",
        },
        applicationContext: {
          brandName: "ClientDocs",
          returnUrl: `${process.env.FRONTEND_URL}/payment/success`,
          cancelUrl: `${process.env.FRONTEND_URL}/pricing`,
        },
      };

      // PayPal SDK v1 uses different method structure
      const response = await fetch(`${paypalApiBase()}/v1/billing/subscriptions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await getPayPalAccessToken()}`,
        },
        body: JSON.stringify(request),
      });

      const data = await response.json();

      // Find approval URL
      const approvalUrl = data.links?.find(
        (link: any) => link.rel === "approve"
      )?.href;

      if (!approvalUrl) {
        return res.status(500).json({ error: "Failed to create PayPal subscription" });
      }

      await db.insert(pendingPayments).values({ userId: user.id, paymentReference: `PAYPAL_${crypto.randomBytes(12).toString('hex')}`, transactionHash: data.id, plan, amount: plan === 'monthly' ? 10 : 100, status: 'pending' });

      res.json({
        subscriptionId: data.id,
        approvalUrl,
      });
    } catch (error: any) {
      console.error("PayPal subscription creation error:", error);
      res.status(500).json({ 
        error: "Failed to create subscription",
        details: error.message 
      });
    }
  });

  // PayPal webhook handler
  app.post("/api/webhooks/paypal", async (req, res) => {
    try {
      const webhookEvent = req.body;

      // Verify webhook signature for security
      const webhookId = process.env.PAYPAL_WEBHOOK_ID;
      if (process.env.NODE_ENV === 'production' && !webhookId) return res.status(503).json({ error: 'PayPal webhook is not configured' });
      if (webhookId && process.env.NODE_ENV === 'production') {
        const isValid = await verifyPayPalWebhookSignature(req, webhookId);
        if (!isValid) {
          console.error("Invalid PayPal webhook signature");
          return res.status(401).json({ error: "Invalid webhook signature" });
        }
      }

      const eventType = webhookEvent.event_type;
      const resource = webhookEvent.resource;

      switch (eventType) {
        case "BILLING.SUBSCRIPTION.ACTIVATED":
          const [intent] = await db.select().from(pendingPayments).where(eq(pendingPayments.transactionHash, String(resource.id))).limit(1);
          if (!intent || intent.status === 'rejected') return res.status(400).json({ error: 'Unknown payment intent' });
          if (intent.status !== 'approved') {
            const expectedPlanId = intent.plan === 'monthly' ? PAYPAL_PLANS.PRO_MONTHLY : PAYPAL_PLANS.PRO_YEARLY;
            if (resource.plan_id !== expectedPlanId) return res.status(400).json({ error: 'Payment plan mismatch' });
            await handleSubscriptionActivated(resource);
            await db.update(pendingPayments).set({ status: 'approved', approvedAt: new Date(), updatedAt: new Date() }).where(eq(pendingPayments.id, intent.id));
          }
          break;
        
        case "BILLING.SUBSCRIPTION.CANCELLED":
        case "BILLING.SUBSCRIPTION.SUSPENDED":
        case "BILLING.SUBSCRIPTION.EXPIRED":
          await handleSubscriptionCancelled(resource);
          break;

        case "PAYMENT.SALE.COMPLETED":
          // Payment received, subscription already active
          break;

        default:
          // Unhandled webhook event
      }

      res.status(200).json({ received: true });
    } catch (error: any) {
      console.error("PayPal webhook error:", error);
      res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  // Verify PayPal subscription after user approval
  app.post('/api/payments/paypal/verify-subscription', paymentRateLimit, requireAuth, async (req, res) => {
    try {
      const { subscriptionId } = req.body;
      const user = req.user as any;

      if (!subscriptionId) {
        return res.status(400).json({ error: "Subscription ID required" });
      }

      const [intent] = await db.select().from(pendingPayments).where(and(eq(pendingPayments.userId, user.id), eq(pendingPayments.transactionHash, String(subscriptionId)))).limit(1);
      if (!intent) return res.status(400).json({ error: 'Payment intent not found' });
      if (intent.status === 'approved') return res.json({ success: true, status: 'active', replay: true });

      // Get subscription details from PayPal
      const response = await fetch(`${paypalApiBase()}/v1/billing/subscriptions/${encodeURIComponent(subscriptionId)}`, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await getPayPalAccessToken()}`,
        },
      });

      const subscription = await response.json();

      const expectedPlanId = intent.plan === 'monthly' ? PAYPAL_PLANS.PRO_MONTHLY : PAYPAL_PLANS.PRO_YEARLY;
      if (!response.ok || subscription.id !== subscriptionId || subscription.plan_id !== expectedPlanId) return res.status(400).json({ error: 'Subscription does not match the expected payment' });

      if (subscription.status === "ACTIVE") {
        // Update user subscription in database
        await handleSubscriptionActivated({
          id: subscription.id,
          subscriber: { email_address: user.email || "" },
          plan_id: subscription.plan_id,
          status: subscription.status,
        });
        await db.update(pendingPayments).set({ status: 'approved', approvedAt: new Date(), updatedAt: new Date() }).where(eq(pendingPayments.id, intent.id));

        // Send payment confirmation email
        const planName = subscription.plan_id === PAYPAL_PLANS.PRO_MONTHLY ? "Pro Monthly" : "Pro Yearly";
        const amount = subscription.plan_id === PAYPAL_PLANS.PRO_MONTHLY ? "$10/month" : "$100/year";
        
        try {
          await sendPaymentConfirmationEmail(
            user.email,
            user.displayName || user.email,
            planName,
            amount,
            subscription.id
          );
          await sendSubscriptionEmail(
            user.email,
            user.displayName || user.email,
            "activated",
            planName
          );
        } catch (emailError) {
          console.error("Failed to send payment confirmation email:", emailError);
        }

        res.json({ success: true, status: "active" });
      } else {
        res.json({ success: false, status: subscription.status });
      }
    } catch (error: any) {
      console.error("PayPal verification error:", error);
      res.status(500).json({ error: "Failed to verify subscription" });
    }
  });

  // Manual PayPal payment - Get payment instructions
  app.post("/api/payments/paypal/manual-initiate", paymentRateLimit, requireAuth, async (req, res) => {
    try {
      const { plan } = req.body; // 'monthly' or 'yearly'
      const user = req.user!;

      if (!plan || !["monthly", "yearly"].includes(plan)) {
        return res.status(400).json({ error: "Invalid plan selected" });
      }

      // Generate unique payment reference
      const paymentReference = crypto.randomBytes(16).toString("hex");

      // PayPal email from environment
      const paypalEmail = process.env.PAYPAL_MANUAL_EMAIL || "";

      if (!paypalEmail) {
        return res.status(500).json({ error: "PayPal email not configured" });
      }

      // Pricing in USD
      const prices = {
        monthly: 10,
        yearly: 100,
      };

      const amount = prices[plan as keyof typeof prices];

      res.json({
        paymentReference,
        paypalEmail,
        amount,
        plan,
        instructions: [
          `1. Send exactly $${amount} USD to ${paypalEmail}`,
          `2. Use PayPal Goods & Services for this commercial purchase`,
          `3. Include reference: ${paymentReference}`,
          `4. Copy your PayPal transaction ID`,
          `5. Submit the transaction ID below for verification`,
        ],
      });
    } catch (error: any) {
      console.error("PayPal manual payment initiation error:", error);
      res.status(500).json({ error: "Failed to initiate PayPal payment" });
    }
  });

  // Verify manual PayPal payment (admin approval)
  app.post("/api/payments/paypal/manual-verify", paymentRateLimit, requireAuth, async (req, res) => {
    try {
      const { paymentReference, transactionId, plan } = req.body;
      const user = req.user as any;

      if (!paymentReference || !transactionId || !["monthly", "yearly"].includes(plan)) {
        return res.status(400).json({ error: "Missing required fields" });
      }

      // Pricing in USD
      const prices = {
        monthly: 10,
        yearly: 100,
      };

      const amount = prices[plan as keyof typeof prices];

      // Create pending payment record for admin approval
      await db.insert(pendingPayments).values({
        userId: user.id,
        paymentReference,
        transactionHash: transactionId, // Using transactionHash field for PayPal transaction ID
        plan,
        amount,
        status: "pending",
      });

      res.json({
        success: true,
        message: "PayPal payment submitted for verification. You'll be upgraded within 24 hours after admin approval.",
        paymentReference,
      });
    } catch (error: any) {
      console.error("PayPal manual payment verification error:", error);
      res.status(500).json({ error: "Failed to submit payment for verification" });
    }
  });

  // USDT BEP20 payment - Generate payment address
  app.post("/api/payments/usdt/initiate", paymentRateLimit, requireAuth, async (req, res) => {
    try {
      const { plan } = req.body; // 'monthly' or 'yearly'
      const user = req.user!;

      if (!plan || !["monthly", "yearly"].includes(plan)) {
        return res.status(400).json({ error: "Invalid plan selected" });
      }

      // Generate unique payment reference
      const paymentReference = crypto.randomBytes(16).toString("hex");

      // USDT BEP20 wallet address (BSC network)
      const walletAddress = process.env.CRYPTO_WALLET_USDT_BEP20 || "";

      if (!walletAddress) {
        return res.status(500).json({ error: "USDT wallet not configured" });
      }

      // Pricing in USD (USDT is 1:1 with USD)
      const prices = {
        monthly: 10,
        yearly: 100,
      };

      const amount = prices[plan as keyof typeof prices];

      res.json({
        paymentReference,
        walletAddress,
        network: "BSC (BEP20)",
        currency: "USDT",
        amount,
        plan,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours
        instructions: [
          `1. Send exactly ${amount} USDT to the wallet address above`,
          `2. Make sure you're using BSC (BEP20) network`,
          `3. Save your transaction hash`,
          `4. Submit the transaction hash for verification`,
          `5. Your account will be upgraded within 24 hours after verification`,
        ],
      });
    } catch (error: any) {
      console.error("USDT payment initiation error:", error);
      res.status(500).json({ error: "Failed to initiate USDT payment" });
    }
  });

  // Verify USDT payment (manual verification by admin)
  app.post("/api/payments/usdt/verify", paymentRateLimit, requireAuth, async (req, res) => {
    try {
      const { paymentReference, transactionHash, plan } = req.body;
      const user = req.user as any;

      if (!paymentReference || !transactionHash || !["monthly", "yearly"].includes(plan)) {
        return res.status(400).json({ 
          error: "Payment reference, transaction hash, and plan are required" 
        });
      }

      // Check if payment reference already exists
      const [existing] = await db
        .select()
        .from(pendingPayments)
        .where(eq(pendingPayments.paymentReference, paymentReference))
        .limit(1);

      if (existing) {
        return res.status(400).json({ 
          error: "This payment reference has already been submitted" 
        });
      }

      // Store pending payment for admin approval
      const amount = plan === "monthly" ? 10 : 100;
      
      await db.insert(pendingPayments).values({
        userId: user.id,
        paymentReference,
        transactionHash,
        plan,
        amount,
        status: "pending",
      });

      res.json({
        success: true,
        message: "Payment submitted for verification. You will be upgraded to Pro within 24 hours after we confirm your transaction.",
        status: "pending_verification",
        transactionHash,
        paymentReference,
      });
    } catch (error: any) {
      console.error("USDT payment verification error:", error);
      res.status(500).json({ error: "Failed to verify payment" });
    }
  });

  // Get user's current subscription
  app.get("/api/payments/subscription", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;

      const [userRecord] = await db
        .select()
        .from(users)
        .where(eq(users.id, user.id))
        .limit(1);

      const [subscription] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, user.id))
        .limit(1);

      if (!subscription) {
        return res.json({ tier: "free", status: "none" });
      }

      res.json({
        tier: userRecord?.subscriptionTier || "free",
        status: subscription.status,
        currentPeriodEnd: subscription.currentPeriodEnd,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        provider: subscription.stripeSubscriptionId ? "paypal" : "crypto",
      });
    } catch (error: any) {
      console.error("Get subscription error:", error);
      res.status(500).json({ error: "Failed to fetch subscription" });
    }
  });

  // Cancel subscription
  app.post("/api/payments/cancel-subscription", requireAuth, async (req, res) => {
    try {
      const user = req.user as any;

      const [subscription] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.userId, user.id))
        .limit(1);

      if (!subscription) {
        return res.status(404).json({ error: "No active subscription found" });
      }

      // If PayPal subscription, cancel with PayPal
      if (subscription.stripeSubscriptionId) {
        // Using stripeSubscriptionId field to store PayPal subscription ID
        try {
          await fetch(`${paypalApiBase()}/v1/billing/subscriptions/${encodeURIComponent(subscription.stripeSubscriptionId)}/cancel`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${await getPayPalAccessToken()}`,
            },
            body: JSON.stringify({
              reason: "User requested cancellation",
            }),
          });
        } catch (error) {
          console.error("PayPal cancellation error:", error);
        }
      }

      // Update database
      await db
        .update(subscriptions)
        .set({
          status: "cancelled",
          cancelAtPeriodEnd: true,
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.id, subscription.id));

      res.json({ success: true, message: "Subscription cancelled" });
    } catch (error: any) {
      console.error("Cancel subscription error:", error);
      res.status(500).json({ error: "Failed to cancel subscription" });
    }
  });
}

// Helper function to handle subscription activation
async function handleSubscriptionActivated(resource: any) {
  try {
    const email = resource.subscriber?.email_address;
    if (!email) return;

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user) return;

    // Check if subscription already exists
    const [existingSubscription] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, user.id))
      .limit(1);

    const subscriptionData = {
      userId: user.id,
      tier: "pro_monthly" as const,
      status: "active" as const,
      stripeCustomerId: resource.subscriber?.payer_id || null,
      stripeSubscriptionId: resource.id,
      currentPeriodStart: new Date(),
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      cancelAtPeriodEnd: false,
      updatedAt: new Date(),
    };

    if (existingSubscription) {
      await db
        .update(subscriptions)
        .set(subscriptionData)
        .where(eq(subscriptions.id, existingSubscription.id));
    } else {
      await db.insert(subscriptions).values({
        ...subscriptionData,
        createdAt: new Date(),
      });
    }

    // Update user tier
    await db
      .update(users)
      .set({
        subscriptionTier: "pro",
        subscriptionStatus: "active",
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));
  } catch (error) {
    console.error("Error handling subscription activation:", error);
  }
}

// Helper function to handle subscription cancellation
async function handleSubscriptionCancelled(resource: any) {
  try {
    const subscriptionId = resource.id;

    const [subscription] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.stripeSubscriptionId, subscriptionId))
      .limit(1);

    if (!subscription) return;

    // Update subscription status
    await db
      .update(subscriptions)
      .set({
        status: "cancelled",
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, subscription.id));

    // Downgrade user to free tier
    await db
      .update(users)
      .set({
        subscriptionTier: "free",
        subscriptionStatus: "cancelled",
        updatedAt: new Date(),
      })
      .where(eq(users.id, subscription.userId));
  } catch (error) {
    console.error("Error handling subscription cancellation:", error);
  }
}
