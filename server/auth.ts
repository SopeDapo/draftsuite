import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { db } from "./db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import type { User } from "@shared/schema";

// Configure Google OAuth Strategy
passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || "http://localhost:5000/api/auth/google/callback",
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
  done(null, user.id);
});

// Deserialize user from session
passport.deserializeUser(async (id: string, done) => {
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);

    done(null, user || null);
  } catch (error) {
    done(error);
  }
});

export default passport;
