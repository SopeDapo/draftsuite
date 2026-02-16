# DraftSuite Freemium System Documentation

This document outlines the complete freemium system implementation for DraftSuite.

---

## 📊 Tier Comparison

| Feature | Free Tier | Pro Tier |
|---------|-----------|----------|
| **Templates** | 1 (Business Proposal) | All 5 Templates |
| **Daily Exports** | 3 per day | Unlimited |
| **Watermarks** | Yes (on all exports) | No watermarks |
| **PDF Merge** | ✅ Available | ✅ Available |
| **PDF Split** | ❌ Locked | ✅ Available |
| **PDF Watermark** | ❌ Locked | ✅ Available |
| **Draft Storage** | Local (browser) | Local (browser) |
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

---

## 🔧 Feature Gating System

### **Client-Side (`client/src/lib/featureGating.ts`)**

```typescript
// Tier limits configuration
const TIER_LIMITS = {
  free: {
    templates: ["proposal"],
    exportsPerDay: 3,
    pdfToolsEnabled: false,
    watermarkOnExport: true,
  },
  pro: {
    templates: ["proposal", "service-agreement", "nda", "invoice", "quotation"],
    exportsPerDay: -1, // Unlimited
    pdfToolsEnabled: true,
    watermarkOnExport: false,
  },
};

// Helper functions
canAccessTemplate(user, templateType) → boolean
canExportToday(user, exportsToday) → boolean
canUsePdfTools(user, toolType) → boolean
shouldAddWatermark(user) → boolean
getRemainingExports(user, exportsToday) → number
```

### **Server-Side (`server/middleware/checkSubscription.ts`)**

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
   - Starts with 3 exports available

2. **Using Templates**
   - Can access Business Proposal template
   - Other templates show lock icon
   - Clicking locked template → Upgrade prompt

3. **Exporting Documents**
   - First 3 exports per day allowed
   - Watermark added to all PDFs: "DRAFTSUITE FREE"
   - Export counter decreases
   - After 3 exports → Upgrade prompt

4. **PDF Tools**
   - Can use Merge tool (free for all)
   - Split and Watermark tabs show lock icons
   - Clicking locked tabs → Upgrade prompt

5. **Upgrade Prompts**
   - Shows all Pro features
   - Clear pricing link
   - "Maybe Later" option

### **Pro User Journey**

1. **After Upgrade**
   - `subscriptionTier` updated to `'pro'`
   - All restrictions lifted immediately

2. **Full Access**
   - All 5 templates unlocked
   - Unlimited exports
   - No watermarks on exports
   - All PDF tools available

3. **Status Display**
   - No subscription banner shown
   - Pro badge in user menu (future)
   - Priority support access (future)

---

## 🎯 Implementation Details

### **Export Tracking**

1. **Check Limit** (before export)
   ```typescript
   if (!canExportToday(user, subscription.exportsToday)) {
     showUpgradePrompt();
     return;
   }
   ```

2. **Add Watermark** (for free users)
   ```typescript
   if (shouldAddWatermark(user)) {
     // Add diagonal watermark to all pages
     pdf.text('DRAFTSUITE FREE', 105, 150, {
       align: 'center',
       angle: 45,
       opacity: 0.1
     });
   }
   ```

3. **Log Export** (after successful export)
   ```typescript
   await logExport(templateType);
   ```

4. **Update Counter**
   ```typescript
   const remaining = getRemainingExports(user, exportsToday + 1);
   toast(`Exported! You have ${remaining} exports remaining today.`);
   ```

### **Template Access Control**

```typescript
const handleTemplateChange = (newTemplate) => {
  if (!canAccessTemplate(user, newTemplate)) {
    setUpgradeReason(`${templateName} template`);
    setShowUpgradePrompt(true);
    return;
  }
  setTemplate(newTemplate);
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
- [ ] Can only access Business Proposal template
- [ ] Other templates show lock icons
- [ ] Clicking locked template shows upgrade prompt
- [ ] Can export 3 documents per day
- [ ] Watermark appears on all exports
- [ ] 4th export attempt shows upgrade prompt
- [ ] Export counter displays correctly
- [ ] Can use PDF Merge tool
- [ ] Cannot use PDF Split tool (locked)
- [ ] Cannot use PDF Watermark tool (locked)
- [ ] Subscription banner shows on generator page

### **Pro Tier Testing**
- [ ] Can access all 5 templates
- [ ] No lock icons on templates
- [ ] Unlimited exports (no counter)
- [ ] No watermarks on exports
- [ ] Can use all PDF tools
- [ ] No subscription banner shown
- [ ] Export tracking still works (for analytics)

### **Edge Cases**
- [ ] Export counter resets at midnight
- [ ] Upgrade prompt can be dismissed
- [ ] Multiple upgrade prompts don't stack
- [ ] Works when offline (localStorage)
- [ ] Handles missing subscription data gracefully

---

## 🚀 Future Enhancements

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

---

## 📚 Related Documentation

- [Google OAuth Setup](./GOOGLE_OAUTH_SETUP.md)
- [Implementation Progress](./IMPLEMENTATION_PROGRESS.md)
- [API Documentation](../server/routes.ts)

---

**Last Updated:** February 16, 2026  
**Status:** ✅ Fully Implemented
