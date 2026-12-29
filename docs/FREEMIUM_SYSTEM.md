# ClientDocs Freemium System Documentation

This document outlines the complete freemium system implementation for ClientDocs.

---

## 📊 Tier Comparison

### Document Generation & Tools

| Feature | Free Tier | Pro Tier |
|---------|-----------|----------|
| **Templates** | All 5 Templates | All 5 Templates |
| **Free Exports (Lifetime)** | Per-template allowances | Unlimited |
| **Proposal Exports** | 5 free (then watermarked) | Unlimited, no watermark |
| **Invoice Exports** | 10 free (then watermarked) | Unlimited, no watermark |
| **Quotation Exports** | 10 free (then watermarked) | Unlimited, no watermark |
| **NDA Exports** | 3 free (then watermarked) | Unlimited, no watermark |
| **Service Agreement Exports** | 3 free (then watermarked) | Unlimited, no watermark |
| **Watermarks** | After free allowance exhausted | Never |
| **PDF Merge** | ✅ Available | ✅ Available |
| **PDF Split** | ❌ Locked | ✅ Available |
| **PDF Watermark** | ❌ Locked | ✅ Available |
| **PDF Sign** | One-time signatures | ✅ Save & reuse signatures |
| **Draft Storage** | Local (browser) | Local (browser) |

### Document Tracking & Workflow (NEW)

| Feature | Free Tier | Pro Tier |
|---------|-----------|----------|
| **Tracked Documents** | 10 active documents | ✅ Unlimited |
| **Follow-up Reminders** | 5 active reminders | ✅ Unlimited |
| **Send for Signature** | ❌ Locked | ✅ Available |
| **Email Documents** | ❌ Locked | ✅ Available |
| **Email Reminders** | ❌ Locked | ✅ Available |
| **Client Grouping** | ❌ Locked | ✅ Available |
| **Progress Insights** | ❌ Locked | ✅ Available (completion rate, metrics) |
| **Search & Filtering** | ✅ Available | ✅ Available |
| **Duplicate Documents** | ✅ Available | ✅ Available |
| **Support** | Community | Priority |

---

## 🏗️ Architecture

### **Database Schema**

#### Users Table (Updated)
```typescript
users {
  id: varchar (primary key)
  email: text (unique, not null)
  googleId: text (unique)
  displayName: text
  avatar: text
  subscriptionTier: text (default: 'free') // 'free' or 'pro'
  subscriptionStatus: text (default: 'active') // 'active', 'cancelled', 'expired'
  createdAt: timestamp
  updatedAt: timestamp
}
```

#### Subscriptions Table
```typescript
subscriptions {
  id: varchar (primary key)
  userId: varchar (foreign key → users.id)
  tier: text // 'pro_monthly' or 'pro_yearly'
  status: text // 'active', 'cancelled', 'expired'
  stripeCustomerId: text
  stripeSubscriptionId: text
  currentPeriodStart: timestamp
  currentPeriodEnd: timestamp
  cancelAtPeriodEnd: boolean
  createdAt: timestamp
  updatedAt: timestamp
}
```

#### Export Logs Table
```typescript
exportLogs {
  id: varchar (primary key)
  userId: varchar (foreign key → users.id)
  templateType: text
  exportDate: timestamp (default: now)
}
```

#### Signature Requests Table (NEW)
```typescript
signatureRequests {
  id: varchar (primary key)
  userId: varchar (foreign key → users.id)
  documentId: varchar (foreign key → trackedDocuments.id)
  recipientName: text
  recipientEmail: text
  signingToken: text (unique) // Secure link token
  status: text (default: 'pending') // 'pending', 'signed', 'expired'
  signedAt: timestamp
  signatureData: text // Base64 signature image
  documentData: text // Base64 PDF for recipient
  createdAt: timestamp
  expiresAt: timestamp
}
```

**Document Statuses Extended:**
- `draft` - Initial state
- `sent` - Sent to client
- `completed` - Finished/paid
- `overdue` - Past due date
- `sent_for_signature` - Awaiting signature (NEW)
- `signed` - Signature received (NEW)

---

## 🔧 Feature Gating System

### **Client-Side (`client/src/lib/featureGating.ts`)**

```typescript
// Per-template lifetime allowances for free tier
const FREE_TEMPLATE_ALLOWANCES = {
  "proposal": 5,           // 5 free proposals
  "invoice": 10,           // 10 free invoices
  "quotation": 10,         // 10 free quotations
  "nda": 3,                // 3 free NDAs
  "service-agreement": 3,  // 3 free service agreements
};

const TIER_LIMITS = {
  free: {
    templates: ["proposal", "invoice", "quotation", "nda", "service-agreement"], // All templates
    pdfToolsEnabled: false,
    // Document Tracking Limits
    maxTrackedDocuments: 10,
    maxActiveReminders: 5,
    clientGroupingEnabled: false,
    advancedInsightsEnabled: false,
  },
  pro: {
    templates: ["proposal", "service-agreement", "nda", "invoice", "quotation"],
    pdfToolsEnabled: true,
    // Document Tracking Limits
    maxTrackedDocuments: -1, // Unlimited
    maxActiveReminders: -1, // Unlimited
    clientGroupingEnabled: true,
    advancedInsightsEnabled: true,
  },
};

// Helper functions
canAccessTemplate(user, templateType) → boolean
getTemplateAllowance(templateType) → number
hasRemainingFreeExports(user, templateType, usageCount) → boolean
getRemainingFreeExports(user, templateType, usageCount) → number
shouldAddWatermark(user, templateType, usageCount) → boolean
canUsePdfTools(user, toolType) → boolean
getTemplateUsageSummary(templateUsage) → array

// Document Tracking Feature Gates (NEW)
canTrackMoreDocuments(user, currentActiveCount) → boolean
canAddMoreReminders(user, currentActiveCount) → boolean
canUseClientGrouping(user) → boolean
canViewAdvancedInsights(user) → boolean
getRemainingDocumentSlots(user, currentActiveCount) → number
getRemainingReminderSlots(user, currentActiveCount) → number
```

### Server-Side (`server/middleware/checkSubscription.ts`)
```typescript
// Middleware to check subscription status
checkSubscription(req, res, next)

// Middleware to require Pro tier
requireProTier(req, res, next)
```

---

## 🎨 UI Components

### **UpgradePrompt Component**
- Modal dialog showing Pro features
- Triggered when user tries to access locked features
- Clear CTA button linking to pricing page
- Shows all Pro benefits with checkmarks

### **TrackingUpgradePrompt Component (NEW)**
- Context-aware upgrade prompts for tracking features
- Four upgrade reasons:
  - **documents**: When hitting 10 document limit
  - **reminders**: When hitting 5 reminder limit
  - **client-grouping**: When trying to use client view
  - **insights**: When trying to view completion rate
- Value-focused messaging (business outcomes, not features)
- Shows current usage vs. limit
- Template-specific benefits for each upgrade reason

### **Subscription Status Banner**
- Displayed on ProposalGenerator for free users
- Shows remaining exports for the day
- Upgrade button with Crown icon
- Dismissible but reappears on page reload

### **Template Selector**
- Lock icons on premium templates
- Crown badge for Pro-only templates
- Disabled state with reduced opacity
- Click triggers upgrade prompt

### **PDF Toolkit Tabs**
- Lock icons on Split and Watermark tabs
- Clicking locked tabs shows upgrade prompt
- Visual indication of Pro-only features

---

## 📡 API Endpoints

### **Subscription Status**
```
GET /api/subscription/status
Auth: Required
Returns: { tier, status, exportsToday }
```

### **Log Export**
```
POST /api/exports/log
Auth: Required
Body: { templateType }
Returns: { success: true }
```

### **Get Today's Exports**
```
GET /api/exports/today
Auth: Required
Returns: { count: number }
```

---

## 🔄 User Flow

### **Free User Journey**

1. **Sign Up**
   - User signs in with Google OAuth
   - Automatically assigned `subscriptionTier: 'free'`
   - Gets lifetime allowances per template:
     - 5 free proposals
     - 10 free invoices
     - 10 free quotations
     - 3 free NDAs
     - 3 free service agreements
   - Can track up to 10 documents and 5 reminders

2. **Using Templates**
   - Can access ALL 5 templates immediately
   - No template locks
   - Each template has its own free allowance

3. **Exporting Documents**
   - First N exports per template are watermark-free (N varies by template)
   - After exhausting free allowance → Watermark added: "CLIENTDOCS FREE"
   - Can continue exporting unlimited documents (with watermark)
   - Banner shows remaining free exports for current template

4. **PDF Tools**
   - Can use Merge tool (free for all)
   - Split and Watermark tabs show lock icons
   - Clicking locked tabs → Upgrade prompt

5. **Document Tracking (NEW)**
   - Can track up to 10 active documents
   - Can set up to 5 active reminders
   - Limit indicator shows remaining slots
   - Search and filtering available
   - When limit reached → Value-focused upgrade prompt
   - Duplicate feature checks limit before creating

6. **Advanced Features (NEW - Pro Only)**
   - Client grouping view shows Pro badge
   - Clicking → Upgrade prompt explaining benefits
   - Completion rate hidden with "View completion rate" link
   - Clicking → Upgrade prompt for insights

7. **Upgrade Prompts**
   - Context-aware messaging based on feature
   - Shows specific benefits for that use case
   - Displays current usage vs. limit
   - Clear pricing link
   - "Maybe Later" option

### **Pro User Journey**

1. **After Upgrade**
   - `subscriptionTier` updated to `'pro'`
   - All restrictions lifted immediately

2. **Full Access - Document Generation**
   - All 5 templates unlocked
   - Unlimited exports
   - No watermarks on exports
   - All PDF tools available

3. **Full Access - Document Tracking (NEW)**
   - Unlimited tracked documents
   - Unlimited follow-up reminders
   - Send documents for signature via secure links
   - Email documents to clients
   - Email follow-up reminders
   - Client grouping view unlocked
   - Progress insights visible (completion rate)
   - No limit indicators shown
   - All advanced organization features

4. **Status Display**
   - No subscription banner shown
   - No limit indicators
   - Pro badge in user menu (future)
   - Priority support access (future)

---

## 🎯 Implementation Details

### **Export Tracking**

1. **Get Current Usage** (before export)
   ```typescript
   const currentUsage = getTemplateUsage(template);
   const remaining = getRemainingFreeExports(user, template, currentUsage);
   // No blocking - users can always export
   ```

2. **Add Watermark** (if allowance exhausted)
   ```typescript
   const currentUsage = getTemplateUsage(template);
   if (shouldAddWatermark(user, template, currentUsage)) {
     // Add diagonal watermark to all pages
     pdf.text('CLIENTDOCS FREE', 105, 150, {
       align: 'center',
       angle: 45,
       opacity: 0.1
     });
   }
   ```

3. **Log Export** (after successful export)
   ```typescript
   await logExport(templateType); // Increments lifetime usage for this template
   ```

4. **Show Usage Feedback**
   ```typescript
   const newUsage = currentUsage + 1;
   const remaining = getRemainingFreeExports(user, template, newUsage);
   const allowance = getTemplateAllowance(template);
   
   if (remaining > 0) {
     toast(`Exported! ${remaining} free ${template} exports remaining (${newUsage}/${allowance} used).`);
   } else if (newUsage === allowance) {
     toast(`You've used all ${allowance} free ${template} exports. Future exports will have watermarks.`);
   } else {
     toast(`Exported with watermark. Upgrade to Pro for watermark-free exports.`);
   }
   ```

### **Template Access Control**

```typescript
// All templates are accessible to free users
const handleTemplateChange = (newTemplate) => {
  setTemplate(newTemplate);
  // Update UI to show template-specific allowance
  const usage = getTemplateUsage(newTemplate);
  const remaining = getRemainingFreeExports(user, newTemplate, usage);
};
```

### **PDF Tools Access Control**

```typescript
const handleTabChange = (value) => {
  if ((value === "split" || value === "watermark") && !canUsePdfTools(user, value)) {
    setUpgradeReason(`PDF ${value} tool`);
    setShowUpgradePrompt(true);
    return;
  }
  setActiveTab(value);
};
```

---

## 🧪 Testing Checklist

### **Free Tier Testing**

**Document Generation:**
- [ ] Can access all 5 templates
- [ ] No template lock icons
- [ ] First 5 proposals export without watermark
- [ ] First 10 invoices export without watermark
- [ ] First 10 quotations export without watermark
- [ ] First 3 NDAs export without watermark
- [ ] First 3 service agreements export without watermark
- [ ] After allowance exhausted, watermark appears
- [ ] Can continue exporting with watermark (unlimited)
- [ ] Banner shows correct remaining count per template
- [ ] Can use PDF Merge tool
- [ ] Cannot use PDF Split tool (locked)
- [ ] Cannot use PDF Watermark tool (locked)
- [ ] Subscription banner shows on generator page

**Document Tracking (NEW):**
- [ ] Can track up to 10 active documents
- [ ] Limit indicator shows remaining slots
- [ ] 11th document triggers upgrade prompt
- [ ] Can set up to 5 active reminders
- [ ] Reminder limit indicator shows remaining slots
- [ ] 6th reminder triggers upgrade prompt
- [ ] Duplicate feature checks limit
- [ ] DocumentTrackingDialog checks limit
- [ ] Client grouping button shows Pro badge
- [ ] Clicking client grouping shows upgrade prompt
- [ ] Completion rate hidden on dashboard
- [ ] "View completion rate" link shows upgrade prompt
- [ ] Search and filtering work correctly
- [ ] Upgrade prompts show value-focused messaging

### **Pro Tier Testing**

**Document Generation:**
- [ ] Can access all 5 templates
- [ ] No lock icons on templates
- [ ] Unlimited exports (no limits)
- [ ] No watermarks on any exports
- [ ] Can use all PDF tools
- [ ] No subscription banner shown
- [ ] Export tracking still works (for analytics)
- [ ] No usage counters displayed

**Document Tracking (NEW):**
- [ ] Can track unlimited documents
- [ ] No limit indicators shown
- [ ] Can create unlimited reminders
- [ ] No reminder limit indicators
- [ ] Client grouping view accessible
- [ ] No Pro badge on client grouping button
- [ ] Completion rate visible on dashboard
- [ ] All advanced insights available
- [ ] Duplicate feature works without limits
- [ ] No upgrade prompts for tracking features

### **Edge Cases**
- [ ] Lifetime usage persists across sessions
- [ ] Switching templates updates allowance display
- [ ] Upgrade prompt can be dismissed
- [ ] Multiple upgrade prompts don't stack
- [ ] Handles missing subscription data gracefully
- [ ] Template usage counts are accurate

---

## � Monetization Strategy

### **Primary Value Proposition**

ClientDocs' monetization has shifted from "pay for tools" to "pay for business value and workflow control":

**Free Tier (Acquisition):**
- Access all 5 templates immediately
- Generous lifetime allowances per template
- Experience full value before restrictions
- Watermarks only after meaningful usage
- Try document tracking with limits (10 docs, 5 reminders)

**Pro Tier (Conversion):**
- Unlimited exports, no watermarks ever
- Unlimited tracking as business scales
- Advanced organization (client grouping)
- Business insights (completion rates, metrics)
- Professional output for client presentations

### **Conversion Triggers**

1. **Watermark Appearance** (after free allowance)
   - User needs professional output
   - "Remove watermarks for client-ready documents"
   
2. **High Template Usage** (approaching/exceeding allowance)
   - Clear business activity indicator
   - "You've generated 10 invoices - upgrade for unlimited watermark-free exports"
   
3. **Document Tracking Limit** (10 active documents)
   - Natural growth indicator
   - "Track unlimited documents and scale your business"
   
4. **Client Grouping & Insights**
   - Professional workflow needs
   - "Organize by client and get business insights"

### **Why This Works**

- **Free users** get real value (5-10 free exports per template)
- **Lifetime allowances** feel generous, not restrictive
- **No hard blocks** - users can always export (with watermark)
- **Natural conversion** - when they need clean docs for clients
- **Template-specific** - high-value templates (invoices) get more allowance
- **Growing businesses** naturally exhaust allowances
- **Upgrade prompts** focus on professionalism, not restrictions

## �� Future Enhancements

### **Phase 4 - Monetization**
- Stripe payment integration
- Subscription management UI
- Invoice generation
- Billing history
- Cancel/resume subscription

### **Phase 5 - Polish**
- Pro badge in navbar
- Usage analytics dashboard
- Email notifications for limits
- Referral program
- Team plans

### **Phase 6 - Advanced Tracking Features (Pro)**
- Custom document fields
- Bulk operations
- Export tracking data
- Advanced filtering and saved views
- Team collaboration on tracked documents

---

## 📚 Related Documentation

- [Google OAuth Setup](./GOOGLE_OAUTH_SETUP.md)
- [Implementation Progress](./IMPLEMENTATION_PROGRESS.md)
- [API Documentation](../server/routes.ts)

---

**Last Updated:** February 16, 2026  
**Status:** ✅ Fully Implemented
