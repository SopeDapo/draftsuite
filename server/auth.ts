import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { Strategy as LocalStrategy } from "passport-local";
import bcrypt from "bcrypt";
import { db } from "./db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import { readSessionIdentity, sessionIdentity } from "./security/authLifecycle";

// Configure Local Strategy (Email/Password)
passport.use(
  new LocalStrategy(
    {
      usernameField: "email",
      passwordField: "password",
    },
    async (email, password, done) => {
      try {
        // Find user by email
        const [user] = await db
          .select()
          .from(users)
          .where(eq(users.email, email.toLowerCase()))
          .limit(1);

        if (!user) {
          return done(null, false, { message: "Invalid email or password" });
        }

        // Check if user has a password (might be Google-only user)
        if (!user.password) {
          return done(null, false, { message: "Please sign in with Google" });
        }

        // Verify password
        const isValidPassword = await bcrypt.compare(password, user.password);
        if (!isValidPassword) {
          return done(null, false, { message: "Invalid email or password" });
        }

        return done(null, user);
      } catch (error) {
        return done(error);
      }
    }
  )
);

// Configure Google OAuth Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || "http://localhost:8847/api/auth/google/callback",
    },
    async (accessToken, refreshToken, profile, done) => {
      try {
        // Check if user already exists
        const existingUser = await db
          .select()
          .from(users)
          .where(eq(users.googleId, profile.id))
          .limit(1);

        if (existingUser.length > 0) {
          // User exists, update their info
          const [updatedUser] = await db
            .update(users)
            .set({
              displayName: profile.displayName,
              avatar: profile.photos?.[0]?.value,
              updatedAt: new Date(),
            })
            .where(eq(users.id, existingUser[0].id))
            .returning();

          return done(null, updatedUser);
        }

        // Create new user
        const [newUser] = await db
          .insert(users)
          .values({
            googleId: profile.id,
            email: profile.emails?.[0]?.value || "",
            displayName: profile.displayName,
            avatar: profile.photos?.[0]?.value,
          })
          .returning();

        return done(null, newUser);
      } catch (error) {
        return done(error as Error);
      }
    }
  )
);

// Serialize user for session
passport.serializeUser((user: any, done) => {
  done(null, sessionIdentity(user));
});

// Deserialize user from session
passport.deserializeUser(async (value: unknown, done) => {
  const identity = readSessionIdentity(value);
  if (!identity) return done(null, false);
  const id = identity.id;
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    done(null, user && user.authVersion === identity.version ? user : false);
  } catch (error) {
    done(error);
  }
});

export default passport;
