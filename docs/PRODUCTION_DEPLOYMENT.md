# ClientDocs Production Deployment Guide

This guide covers everything needed to deploy ClientDocs to production.

---

## 📋 Pre-Deployment Checklist

### 1. Database Setup

- [ ] Ensure all tables are created:
  ```bash
  npm run db:push
  ```

- [ ] Create your first admin user (after signing up via the app):
  
  **Option 1: Using the admin script (Recommended)**
  ```bash
  tsx script/create-admin.ts your-email@example.com
  ```
  
  **Option 2: Direct database query**
  ```sql
  UPDATE users SET role = 'admin' WHERE email = 'your-admin-email@example.com';
  ```

### 2. Environment Variables

Ensure all required environment variables are set in production:

```env
# Application Settings
NODE_ENV=production
PORT=8847
VITE_API_URL=https://clientdocs.app/api
FRONTEND_URL=https://clientdocs.app

# Session Security
SESSION_SECRET=generate_a_strong_random_secret_here
COOKIE_DOMAIN=clientdocs.app  # IMPORTANT: Domain only, no https://

# Database
DATABASE_URL=postgresql://user:password@host:5432/clientdocs

# Google OAuth
GOOGLE_CLIENT_ID=your_production_client_id
GOOGLE_CLIENT_SECRET=your_production_client_secret
GOOGLE_CALLBACK_URL=https://clientdocs.app/api/auth/google/callback

# Manual Payment Methods
CRYPTO_WALLET_USDT_BEP20=your_usdt_bep20_wallet_address
PAYPAL_MANUAL_EMAIL=your-paypal@email.com

# Email Configuration (Optional)
EMAIL_HOST=smtp.example.com
EMAIL_PORT=465
EMAIL_SECURE=true
EMAIL_USER=noreply@yourdomain.com
EMAIL_PASS=your_email_password
EMAIL_FROM=ClientDocs <noreply@yourdomain.com>
```

**Important:** Generate a strong SESSION_SECRET:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('base64'))"
```

**Critical Cookie Configuration:**
- `COOKIE_DOMAIN` must be the domain name ONLY (e.g., `clientdocs.app`)
- Do NOT include `https://` or `http://` in COOKIE_DOMAIN
- This is essential for session persistence in production

### 3. Domain & DNS

- [ ] Point `clientdocs.app` to your server IP
- [ ] Set up SSL certificate (use Let's Encrypt/Certbot)
- [ ] Configure HTTPS redirect

### 4. Google OAuth Production Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Update OAuth consent screen to "Production" mode
3. Add production redirect URIs:
   ```
   https://clientdocs.app/api/auth/google/callback
   ```
4. Add authorized JavaScript origins:
   ```
   https://clientdocs.app
   ```
5. Update `.env.production` with production credentials

### 5. Payment Setup (Manual Verification)

**USDT Crypto Payments:**
- Add your USDT BEP20 wallet address to `CRYPTO_WALLET_USDT_BEP20`
- Users send USDT on BSC network
- Payments appear in admin dashboard for approval
- Verify transactions on [BSCScan](https://bscscan.com/)

**PayPal Payments:**
- Add your PayPal email to `PAYPAL_MANUAL_EMAIL`
- Users send payment and submit transaction ID
- Payments appear in admin dashboard for approval
- Verify in your PayPal transaction history

**Admin Approval Process:**
1. User submits payment with transaction hash/ID
2. Login to admin dashboard: `https://clientdocs.app/admin`
3. Navigate to "Payment Approvals"
4. Verify transaction on blockchain/PayPal
5. Click "Approve" - user is automatically upgraded to Pro
6. Or click "Reject" with reason if payment invalid

---

## 🚀 Deployment Steps

### Option 1: Traditional VPS (DigitalOcean, Linode, etc.)

1. **Install Dependencies**
   ```bash
   # Install Node.js 18+
   curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
   sudo apt-get install -y nodejs
   
   # Install PostgreSQL
   sudo apt-get install postgresql postgresql-contrib
   ```

2. **Clone & Build**
   ```bash
   git clone https://github.com/SopeDapo/clientdocs.git
   cd clientdocs
   npm install
   npm run build
   ```

3. **Set Up Database**
   ```bash
   # Create database
   sudo -u postgres createdb clientdocs
   
   # Run migrations
   npm run db:push
   ```

4. **Configure Environment**
   ```bash
   cp .env.example .env
   nano .env  # Edit with production values
   ```

5. **Set Up Process Manager (PM2)**
   ```bash
   npm install -g pm2
   pm2 start npm --name "clientdocs" -- start
   pm2 save
   pm2 startup
   ```

6. **Configure Nginx**
   ```nginx
   server {
       listen 80;
       server_name clientdocs.app;
       return 301 https://$server_name$request_uri;
   }

   server {
       listen 443 ssl http2;
       server_name clientdocs.app;

       ssl_certificate /etc/letsencrypt/live/clientdocs.app/fullchain.pem;
       ssl_certificate_key /etc/letsencrypt/live/clientdocs.app/privkey.pem;

       location / {
           proxy_pass http://localhost:5000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```

7. **SSL Certificate**
   ```bash
   sudo apt-get install certbot python3-certbot-nginx
   sudo certbot --nginx -d clientdocs.app
   ```

### Option 2: Platform as a Service (Render, Railway, Fly.io)

#### Render.com Deployment

1. **Create New Web Service**
   - Connect your GitHub repository
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`

2. **Add Environment Variables**
   - Add all variables from `.env.example`
   - Render provides PostgreSQL addon

3. **Configure Custom Domain**
   - Add `clientdocs.app` in Render dashboard
   - Update DNS records as instructed

#### Railway Deployment

1. **Create New Project**
   - Connect GitHub repository
   - Add PostgreSQL database

2. **Configure Build**
   - Build Command: `npm install && npm run build`
   - Start Command: `npm start`

3. **Set Environment Variables**
   - Copy from `.env.example`
   - Use Railway's PostgreSQL connection string

---

## 🔒 Security Hardening

### 1. Database Security

```sql
-- Create dedicated database user
CREATE USER clientdocs_app WITH PASSWORD 'strong_password_here';
GRANT ALL PRIVILEGES ON DATABASE clientdocs TO clientdocs_app;

-- Revoke public access
REVOKE ALL ON DATABASE clientdocs FROM PUBLIC;
```

### 2. Rate Limiting

Add to `server/index.ts`:
```typescript
import rateLimit from 'express-rate-limit';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});

app.use('/api/', limiter);
```

Install: `npm install express-rate-limit`

### 3. Security Headers

Add to `server/index.ts`:
```typescript
import helmet from 'helmet';

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'"],
    },
  },
}));
```

Install: `npm install helmet`

### 4. CORS Configuration

Update `server/index.ts`:
```typescript
app.use(cors({
  origin: process.env.NODE_ENV === 'production' 
    ? 'https://clientdocs.app' 
    : 'http://localhost:5000',
  credentials: true
}));
```

---

## 📊 Monitoring & Logging

### 1. Application Monitoring

**Recommended Tools:**
- [Sentry](https://sentry.io/) - Error tracking
- [LogRocket](https://logrocket.com/) - Session replay
- [Datadog](https://www.datadoghq.com/) - Full-stack monitoring

**Basic Setup (Sentry):**
```bash
npm install @sentry/node @sentry/tracing
```

Add to `server/index.ts`:
```typescript
import * as Sentry from "@sentry/node";

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV,
  tracesSampleRate: 1.0,
});
```

### 2. Database Monitoring

- Enable PostgreSQL slow query log
- Set up automated backups (daily recommended)
- Monitor connection pool usage

### 3. Uptime Monitoring

**Free Options:**
- [UptimeRobot](https://uptimerobot.com/)
- [Pingdom](https://www.pingdom.com/)
- [StatusCake](https://www.statuscake.com/)

---

## 💾 Backup Strategy

### 1. Database Backups

**Automated Daily Backups:**
```bash
#!/bin/bash
# /home/deploy/backup-db.sh

BACKUP_DIR="/home/deploy/backups"
DATE=$(date +%Y%m%d_%H%M%S)
FILENAME="clientdocs_$DATE.sql"

pg_dump clientdocs > "$BACKUP_DIR/$FILENAME"
gzip "$BACKUP_DIR/$FILENAME"

# Keep only last 30 days
find $BACKUP_DIR -name "*.gz" -mtime +30 -delete
```

**Cron Job:**
```bash
0 2 * * * /home/deploy/backup-db.sh
```

### 2. Off-Site Backups

Upload to S3, Backblaze B2, or similar:
```bash
# Install AWS CLI
aws s3 cp /home/deploy/backups/ s3://clientdocs-backups/ --recursive
```

---

## 🔧 Admin User Management

### Creating Admin Users

**Method 1: Using Admin Script (Recommended)**
```bash
# After user has signed up via the app
tsx script/create-admin.ts admin@example.com
```

**Method 2: Via Database**
```sql
-- Promote user to admin
UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';

-- Demote admin to user
UPDATE users SET role = 'user' WHERE email = 'user@example.com';
```

**Method 3: Via Admin Dashboard**
- Only existing admins can promote other users
- Cannot remove your own admin role (safety feature)

### Admin Capabilities

Admins can:
- **User Management:**
  - View all users with pagination
  - View user details (subscriptions, documents, exports)
  - Manually upgrade/downgrade users
  - Change user roles (user ↔ admin)
  - Deactivate user accounts

- **Payment Management:**
  - View pending USDT/PayPal payments
  - Approve payments (auto-upgrades user to Pro)
  - Reject payments with reason
  - View payment history (pending/approved/rejected)
  - Verify transactions on BSCScan/PayPal
  - Manual user upgrades for special cases
  - Cancel subscriptions

- **Dashboard & Analytics:**
  - View system statistics (users, documents, exports)
  - See free vs pro user breakdown
  - Monitor recent signups
  - Track subscription status

### Accessing Admin Dashboard

1. Sign up for an account at `https://clientdocs.app`
2. Make yourself admin using one of the methods above
3. Access admin dashboard at: `https://clientdocs.app/admin`
4. Navigate to "Payment Approvals" to manage manual payments

---

## 📈 Performance Optimization

### 1. Database Indexes

```sql
-- Add indexes for common queries
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_tracked_documents_user_id ON tracked_documents(user_id);
CREATE INDEX idx_tracked_documents_status ON tracked_documents(status);
CREATE INDEX idx_reminders_user_id ON reminders(user_id);
CREATE INDEX idx_reminders_document_id ON reminders(document_id);
CREATE INDEX idx_export_logs_user_id ON export_logs(user_id);
CREATE INDEX idx_export_logs_date ON export_logs(export_date);
```

### 2. Connection Pooling

Already configured in `server/db.ts`. Adjust if needed:
```typescript
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20, // maximum pool size
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});
```

### 3. Caching

Consider adding Redis for:
- Session storage
- Rate limiting
- Temporary data caching

---

## 🧪 Testing Before Launch

### Pre-Launch Checklist

- [ ] Test Google OAuth login flow
- [ ] Test document generation (all templates)
- [ ] Test PDF tools (merge, split, watermark)
- [ ] Test document tracking and reminders
- [ ] Test subscription upgrade/downgrade
- [ ] Test admin dashboard access
- [ ] Test all public pages (About, Contact, Terms, Privacy)
- [ ] Test mobile responsiveness
- [ ] Test with different browsers (Chrome, Firefox, Safari, Edge)
- [ ] Verify SSL certificate is valid
- [ ] Test email notifications (if implemented)
- [ ] Load test with expected traffic

### Load Testing

```bash
# Install Apache Bench
sudo apt-get install apache2-utils

# Test homepage
ab -n 1000 -c 10 https://clientdocs.app/

# Test API endpoint
ab -n 100 -c 5 https://clientdocs.app/api/auth/user
```

---

## 📧 Email Setup (Optional)

For sending transactional emails (password resets, notifications):

**Recommended Services:**
- [SendGrid](https://sendgrid.com/) - 100 emails/day free
- [Mailgun](https://www.mailgun.com/) - 5,000 emails/month free
- [AWS SES](https://aws.amazon.com/ses/) - Very cheap

**Basic Setup:**
```bash
npm install nodemailer
```

---

## 🚨 Incident Response

### Common Issues

**1. Users Can't Stay Logged In (Session Issues)**
- **Symptom:** Users login successfully but immediately redirected to login page
- **Cause:** Incorrect `COOKIE_DOMAIN` configuration
- **Fix:** Ensure `COOKIE_DOMAIN=clientdocs.app` (no https://, no trailing slash)
- **Fix:** Verify `app.set('trust proxy', 1)` is enabled in production
- **Check:** Browser dev tools > Application > Cookies - verify `connect.sid` cookie is set

**2. Database Connection Errors**
- Check DATABASE_URL is correct
- Verify PostgreSQL is running
- Check connection pool limits
- Ensure session table exists (auto-created by connect-pg-simple)

**3. OAuth Failures**
- Verify redirect URI matches exactly in Google Console
- Check Google OAuth credentials are production credentials
- Ensure app is in Production mode (not Testing)
- Verify `GOOGLE_CALLBACK_URL` matches exactly
- Check authorized JavaScript origins include your domain

**4. Path Traversal / Malformed URI Errors**
- **Symptom:** `URIError: Failed to decode param` in logs
- **Cause:** Security scanning/attacks on your server
- **Status:** Already handled - security middleware blocks these automatically
- **Action:** Monitor logs, these are expected and safely blocked

**5. Payment Verification Issues**
- **USDT:** Verify transaction on BSCScan using transaction hash
- **PayPal:** Check PayPal transaction history for matching transaction ID
- Ensure payment amount matches plan price
- Check payment reference matches

**6. High Memory Usage**
- Check for memory leaks in long-running processes
- Restart PM2 process: `pm2 restart clientdocs`
- Consider increasing server resources

**7. Slow Performance**
- Check database query performance
- Review slow query logs
- Add missing indexes
- Consider upgrading server resources

---

## 📱 Post-Launch Monitoring

### Week 1 Checklist

- [ ] Monitor error rates daily
- [ ] Check server resource usage (CPU, RAM, Disk)
- [ ] Review user signup conversion rate
- [ ] Monitor database size growth
- [ ] Check backup system is working
- [ ] Review security logs for suspicious activity

### Monthly Tasks

- [ ] Review and optimize slow database queries
- [ ] Update dependencies (`npm outdated`)
- [ ] Review and rotate logs
- [ ] Test backup restoration process
- [ ] Review admin dashboard for unusual patterns
- [ ] Update documentation as needed

---

## 🎯 Success Metrics

Track these KPIs:

**Technical:**
- Uptime percentage (target: 99.9%)
- Average response time (target: <500ms)
- Error rate (target: <0.1%)
- Database query performance

**Business:**
- Daily active users (DAU)
- Free to Pro conversion rate
- Monthly recurring revenue (MRR)
- Customer churn rate
- Documents created per user
- Average session duration

---

## 📞 Support & Maintenance

### Support Channels

- Email: support@clientdocs.app
- Admin dashboard for user management
- Database access for critical issues

### Regular Maintenance

**Weekly:**
- Review error logs
- Check backup integrity
- Monitor resource usage

**Monthly:**
- Update dependencies
- Review security advisories
- Optimize database
- Review and improve documentation

**Quarterly:**
- Security audit
- Performance review
- User feedback analysis
- Feature planning

---

## ✅ Production Ready Checklist

### Pre-Deployment
- [ ] Database migrations applied (`npm run db:push`)
- [ ] Environment variables configured in `.env.production`
- [ ] `COOKIE_DOMAIN` set correctly (domain only, no https://)
- [ ] Payment addresses configured (USDT wallet + PayPal email)
- [ ] SSL certificate installed
- [ ] Google OAuth configured for production
- [ ] Domain DNS configured

### Post-Deployment
- [ ] Application deployed and running
- [ ] Sign up for first account
- [ ] Create admin user (`tsx script/create-admin.ts your@email.com`)
- [ ] Test Google OAuth login flow
- [ ] Verify session persistence (login, refresh page, still logged in)
- [ ] Test USDT payment flow (initiate, submit hash)
- [ ] Test PayPal payment flow (initiate, submit transaction ID)
- [ ] Access admin dashboard at `/admin`
- [ ] Test payment approval workflow
- [ ] Test manual user upgrade

### Security & Monitoring
- [ ] Backups automated and tested
- [ ] Monitoring and alerting set up
- [ ] Security headers configured
- [ ] Rate limiting enabled (optional)
- [ ] Error tracking configured (Sentry - optional)
- [ ] Terms of Service and Privacy Policy reviewed
- [ ] Support email configured

### Testing
- [ ] Test all document templates
- [ ] Test PDF tools (merge, split, watermark)
- [ ] Test document tracking and reminders
- [ ] Test mobile responsiveness
- [ ] Test with different browsers
- [ ] Load testing completed (optional)

---

## 🎉 Launch!

Once all checklist items are complete, you're ready to launch ClientDocs!

**Post-Launch:**
1. Announce on social media
2. Monitor closely for first 24-48 hours
3. Be ready to respond to user feedback
4. Iterate based on real usage patterns

**Good luck with your launch! 🚀**

---

## 📚 Additional Resources

- [PostgreSQL Performance Tuning](https://wiki.postgresql.org/wiki/Performance_Optimization)
- [Node.js Production Best Practices](https://nodejs.org/en/docs/guides/nodejs-docker-webapp/)
- [Express Security Best Practices](https://expressjs.com/en/advanced/best-practice-security.html)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)

---

**Questions or Issues?**
Contact: support@clientdocs.app
