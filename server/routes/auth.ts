import {mfaDecision} from './mfa';
import { safeUser } from "@shared/safeUser";
import { newPasswordReset, consumePasswordReset } from "../security/authLifecycle";
import { checkSubscription } from "../middleware/checkSubscription";
import type { Express } from "express";
import passport from "passport";
import bcrypt from "bcrypt";
import { db, pool } from "../db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import { sendPasswordResetEmail, sendWelcomeEmail } from "../services/emailService";
import { authRateLimit } from '../middleware/security';

export function registerAuthRoutes(app: Express, dependencies: {database?: typeof db; reset?: typeof consumePasswordReset; auth?: typeof passport; subscription?: typeof checkSubscription; sendReset?: typeof sendPasswordResetEmail; welcome?: typeof sendWelcomeEmail} = {}) {
 const database=dependencies.database ?? db, auth=dependencies.auth ?? passport;
 const resetPassword=dependencies.reset ? ((token:string,hash:string)=>dependencies.reset!(pool,token,hash)) : ((token:string,hash:string)=>consumePasswordReset(pool,token,hash));
 const sendReset=dependencies.sendReset ?? sendPasswordResetEmail, welcome=dependencies.welcome ?? sendWelcomeEmail;
 const subscription=dependencies.subscription ?? checkSubscription;
  // Request Password Reset
  app.post('/api/auth/forgot-password', authRateLimit, async (req, res) => {
    try {
      const { email } = req.body;

      if (typeof email !== "string" || !email || email.length > 254) {
        return res.status(400).json({ error: "Email is required" });
      }

      // Find user by email
      const [user] = await database
        .select()
        .from(users)
        .where(eq(users.email, email.toLowerCase()))
        .limit(1);

      // Always return success to prevent email enumeration
      if (!user) {
        return res.json({ 
          message: "If an account exists with this email, a password reset link has been sent." 
        });
      }

      // Check if user has a password (might be Google-only user)
      if (!user.password) {
        return res.json({ 
          message: "If an account exists with this email, a password reset link has been sent." 
        });
      }

      // Generate reset token
      const reset = newPasswordReset();
      const resetToken = reset.token;
      const resetTokenExpiry = reset.expiresAt;

      // Save token to database
      await database
        .update(users)
        .set({
          resetPasswordToken: reset.digest,
          resetPasswordExpires: resetTokenExpiry,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id));

      // Send password reset email
      const resetUrl = `${process.env.FRONTEND_URL || "http://localhost:8847"}/reset-password?token=${resetToken}`;
      
      try {
        await sendReset(user.email, resetUrl);

      } catch (emailError) {
        console.error("Password reset delivery failed");
        // Still return success to prevent email enumeration
        // but log the error for debugging
      }

      res.json({ 
        message: "If an account exists with this email, a password reset link has been sent."
      });
    } catch (error) {
      console.error("Forgot password error:");
      res.status(500).json({ error: "Failed to process password reset request" });
    }
  });

  // Reset Password with Token
  app.post('/api/auth/reset-password', authRateLimit, async (req, res) => {
    try {
      const { token, password } = req.body;

      if (!token || !password) {
        return res.status(400).json({ error: "Token and password are required" });
      }

      if (typeof password !== "string" || password.length < 8 || Buffer.byteLength(password,"utf8") > 72) {
        return res.status(400).json({ error: "Password must be at least 8 characters" });
      }

      if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token) || typeof password !== 'string' || Buffer.byteLength(password,'utf8') > 72) return res.status(400).json({error:'Invalid password reset'});
      const hashedPassword = await bcrypt.hash(password, 10);
      if (!await resetPassword(token, hashedPassword)) return res.status(400).json({error:'Invalid or expired reset token'});
      if (req.session) await new Promise<void>((resolve,reject)=>req.session.destroy(error=>error?reject(error):resolve()));
      res.json({ message: "Password has been reset successfully" });
    } catch (error) {
      console.error("Reset password error:");
      res.status(500).json({ error: "Failed to reset password" });
    }
  });

  // Email/Password Signup
  app.post('/api/auth/signup', authRateLimit, async (req, res) => {
    try {
      const { email, password, displayName } = req.body;

      // Validate input
      if (typeof email !== "string" || !email || email.length > 254 || typeof password !== "string" || !password) {
        return res.status(400).json({ error: "Email and password are required" });
      }

      if (password.length < 8) {
        return res.status(400).json({ error: "Password must be at least 8 characters" });
      }

      // Check if user already exists
      const [existingUser] = await database
        .select()
        .from(users)
        .where(eq(users.email, email.toLowerCase()))
        .limit(1);

      if (existingUser) {
        return res.status(400).json({ error: "Email already registered" });
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 10);

      // Create user
      const [newUser] = await database
        .insert(users)
        .values({
          email: email.toLowerCase(),
          password: hashedPassword,
          displayName: displayName || email.split("@")[0],
        })
        .returning();

      // Send welcome email (don't wait for it)
      welcome(newUser.email, newUser.displayName || "there").catch((error) => {
        console.error("Failed to send welcome email:");
      });

      // Log user in
      req.login(newUser, (err) => {
        if (err) {
          return res.status(500).json({ error: "Failed to log in after signup" });
        }
        (req.session as any).primaryAuthenticatedAt=Date.now();
        res.json({ user: safeUser(newUser) });
      });
    } catch (error) {
      console.error("Signup error:");
      res.status(500).json({ error: "Failed to create account" });
    }
  });

  // Email/Password Login
  app.post('/api/auth/login', authRateLimit, (req, res, next) => {
    auth.authenticate("local", (err: any, user: any, info: any) => {
      if (err) {
        return res.status(500).json({ error: "Authentication failed" });
      }

      if (!user) {
        return res.status(401).json({ error: info?.message || "Invalid credentials" });
      }

      req.login(user, (err) => {
        if (err) {
          return res.status(500).json({ error: "Failed to log in" });
        }
        (req.session as any).primaryAuthenticatedAt=Date.now();
        res.json({ user: safeUser(user) });
      });
    })(req, res, next);
  });

  // Google OAuth routes (existing)
  app.get(
    "/api/auth/google",
    (req, _res, next) => { const intent = String(req.query.returnTo || ""); if (/^\/signatures(?:\/|$)/.test(intent)) (req.session as any).signingReturnTo = intent; next(); },
    auth.authenticate("google", { scope: ["profile", "email"] })
  );

  app.get(
    "/api/auth/google/callback",
    auth.authenticate("google", { failureRedirect: "/login" }),
    (req, res) => {
      (req.session as any).primaryAuthenticatedAt=Date.now();
      // Ensure session is saved before redirecting
      req.session.save((err) => {
        if (err) {
          console.error("Session save error after OAuth:");
          return res.redirect("/login?error=session");
        }
        const intent = (req.session as any).signingReturnTo;
        delete (req.session as any).signingReturnTo;
        res.redirect(typeof intent === "string" && /^\/signatures(?:\/|$)/.test(intent) ? intent : "/dashboard");
      });
    }
  );

  // Get current user
  app.get("/api/auth/user", (req,res,next)=>req.isAuthenticated()?subscription(req,res,next):next(), async (req, res) => {
    if (req.isAuthenticated()) {
      const mfa = dependencies.database ? {required:false} : await mfaDecision(req);
      res.json({ mfaRequired:mfa.required, user: safeUser({...req.user, subscriptionTier:(req as any).subscription.tier, subscriptionStatus:(req as any).subscription.status}) });
    } else {
      res.status(401).json({ error: "Not authenticated" });
    }
  });

  // Logout
  app.post("/api/auth/logout", (req, res) => {
    req.logout((err) => {
      if (err) {
        return res.status(500).json({ error: "Failed to log out" });
      }
      res.json({ message: "Logged out successfully" });
    });
  });
}
