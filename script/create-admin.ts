#!/usr/bin/env tsx
/**
 * Script to create the first admin user
 * Usage: tsx script/create-admin.ts <email>
 * Example: tsx script/create-admin.ts admin@example.com
 */

import { db } from "../server/db";
import { users } from "../shared/schema";
import { eq } from "drizzle-orm";

async function createAdmin() {
  const email = process.argv[2];

  if (!email) {
    console.error("❌ Error: Please provide an email address");
    console.log("Usage: tsx script/create-admin.ts <email>");
    console.log("Example: tsx script/create-admin.ts admin@example.com");
    process.exit(1);
  }

  try {
    // Find user by email
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);

    if (!user) {
      console.error(`❌ Error: No user found with email: ${email}`);
      console.log("\nPlease make sure the user has signed up first.");
      process.exit(1);
    }

    if (user.role === "admin") {
      console.log(`✅ User ${email} is already an admin!`);
      process.exit(0);
    }

    // Update user to admin
    await db
      .update(users)
      .set({
        role: "admin",
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    console.log(`✅ Success! User ${email} is now an admin.`);
    console.log(`\nYou can now access the admin dashboard at:`);
    console.log(`${process.env.FRONTEND_URL || "http://localhost:8847"}/admin`);
  } catch (error) {
    console.error("❌ Error creating admin:", error);
    process.exit(1);
  }

  process.exit(0);
}

createAdmin();
