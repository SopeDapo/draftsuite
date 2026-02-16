# Google OAuth Setup Guide

This guide will walk you through setting up Google OAuth authentication for DraftSuite.

---

## 📋 Prerequisites

- Google Account
- DraftSuite project running locally
- Database configured and running

---

## 🔧 Step 1: Create Google Cloud Project

1. **Go to Google Cloud Console**
   - Visit: https://console.cloud.google.com/

2. **Create a New Project**
   - Click "Select a project" dropdown at the top
   - Click "New Project"
   - Enter project name: `DraftSuite` (or your preferred name)
   - Click "Create"

3. **Select Your Project**
   - Once created, make sure your new project is selected in the dropdown

---

## 🔑 Step 2: Enable Google+ API

1. **Navigate to APIs & Services**
   - In the left sidebar, click "APIs & Services" > "Library"

2. **Enable Google+ API**
   - Search for "Google+ API"
   - Click on it
   - Click "Enable"

---

## 🎫 Step 3: Create OAuth Credentials

1. **Go to Credentials**
   - In the left sidebar, click "APIs & Services" > "Credentials"

2. **Configure OAuth Consent Screen**
   - Click "OAuth consent screen" tab
   - Select "External" (unless you have a Google Workspace)
   - Click "Create"

3. **Fill in App Information**
   - **App name**: DraftSuite
   - **User support email**: Your email
   - **Developer contact**: Your email
   - Click "Save and Continue"

4. **Scopes** (Optional for now)
   - Click "Save and Continue"

5. **Test Users** (For development)
   - Add your email as a test user
   - Click "Save and Continue"

6. **Create OAuth Client ID**
   - Go back to "Credentials" tab
   - Click "Create Credentials" > "OAuth client ID"
   - **Application type**: Web application
   - **Name**: DraftSuite Web Client

7. **Configure Authorized Redirect URIs**
   - Add the following URIs:
   ```
   http://localhost:5000/api/auth/google/callback
   ```
   - For production, add:
   ```
   https://yourdomain.com/api/auth/google/callback
   ```

8. **Create**
   - Click "Create"
   - **IMPORTANT**: Copy your Client ID and Client Secret

---

## ⚙️ Step 4: Configure Environment Variables

1. **Open your `.env` file** in the project root

2. **Add your credentials**:
   ```env
   # Google OAuth
   GOOGLE_CLIENT_ID=your_client_id_here
   GOOGLE_CLIENT_SECRET=your_client_secret_here
   GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
   
   # Session Secret (generate a random string)
   SESSION_SECRET=your_random_secret_key_here
   ```

3. **Generate a Session Secret**
   - Use a random string generator or run:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

---

## 🚀 Step 5: Test Authentication

1. **Start your server**
   ```bash
   npm run dev
   ```

2. **Navigate to Login**
   - Open: http://localhost:5000/login

3. **Click "Continue with Google"**
   - You should be redirected to Google's login page
   - Sign in with your Google account
   - Grant permissions
   - You should be redirected back to `/dashboard`

4. **Verify Authentication**
   - Check if your profile picture appears in the navbar
   - Click on it to see the dropdown menu
   - Try logging out

---

## 🔒 Security Best Practices

### For Development
- ✅ Use `http://localhost:5000` for callback URL
- ✅ Keep credentials in `.env` file (never commit!)
- ✅ Add test users in OAuth consent screen

### For Production
- ✅ Use HTTPS for callback URLs
- ✅ Set `NODE_ENV=production`
- ✅ Use strong, random SESSION_SECRET
- ✅ Enable `secure` cookies (automatic in production)
- ✅ Publish OAuth consent screen (remove "Testing" status)
- ✅ Add your production domain to authorized origins

---

## 🐛 Troubleshooting

### Error: "redirect_uri_mismatch"
- **Cause**: Callback URL doesn't match configured URI
- **Fix**: Ensure the callback URL in `.env` matches exactly what's in Google Console

### Error: "Access blocked: This app's request is invalid"
- **Cause**: OAuth consent screen not configured
- **Fix**: Complete OAuth consent screen setup in Google Console

### Error: "This app isn't verified"
- **Cause**: App is in testing mode
- **Fix**: This is normal for development. Click "Advanced" > "Go to DraftSuite (unsafe)"

### Users can't log in
- **Cause**: Not added as test user
- **Fix**: Add their email in OAuth consent screen > Test users

### Session not persisting
- **Cause**: Missing SESSION_SECRET or cookie issues
- **Fix**: 
  - Ensure SESSION_SECRET is set in `.env`
  - Check browser allows cookies
  - Verify `credentials: true` in CORS config

---

## 📚 Additional Resources

- [Google OAuth 2.0 Documentation](https://developers.google.com/identity/protocols/oauth2)
- [Passport.js Google Strategy](http://www.passportjs.org/packages/passport-google-oauth20/)
- [Express Session Documentation](https://github.com/expressjs/session)

---

## ✅ Checklist

- [ ] Google Cloud project created
- [ ] Google+ API enabled
- [ ] OAuth consent screen configured
- [ ] OAuth client ID created
- [ ] Redirect URIs added
- [ ] Credentials copied to `.env`
- [ ] Session secret generated
- [ ] Database schema pushed
- [ ] Server restarted
- [ ] Login tested successfully

---

**Need Help?** Check the troubleshooting section or review the authentication flow in `server/auth.ts`
