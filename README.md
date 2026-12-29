# 📄 ClientDocs

A modern, privacy-first client document platform for freelancers and small businesses. Built with React, TypeScript, Node.js, and PostgreSQL.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-blue)](https://reactjs.org/)

---

## ✨ Features

ClientDocs is a comprehensive client document toolkit that helps freelancers and small businesses create professional documents (invoices, proposals, contracts) and track them through completion. All document processing happens client-side in your browser for maximum privacy.

### 📝 Document Templates
- **Business Proposal** - Professional project proposals
- **Service Agreement** - Service level agreements
- **NDA** - Non-disclosure agreements
- **Invoice** - Professional invoices with itemization
- **Quotation** - Price quotes and estimates

### 🔐 Authentication
- Google OAuth 2.0 integration
- Secure session management
- User profile management

### 💎 Freemium System
- **Free Tier**: 1 template, 3 exports/day, watermarked PDFs
- **Pro Tier**: All templates, unlimited exports, no watermarks, advanced PDF tools

### 🛠️ PDF Toolkit
- **Merge PDFs** - Combine multiple PDFs into one
- **Split PDFs** - Extract individual pages (Pro)
- **Watermark** - Add custom watermarks (Pro)
- 100% client-side processing (privacy-first)

### 🎨 Modern UI/UX
- Dark/Light theme support
- Responsive design (mobile-first)
- Real-time preview
- Auto-save drafts
- Professional templates

### 📈 Client Document Tracking
- Track sent documents
- Set reminders
- Organize by client

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- PostgreSQL database
- Google OAuth credentials

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/SopeDapo/clientdocs.git
   cd clientdocs
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and add your credentials:
   ```env
   DATABASE_URL=postgresql://user:password@localhost:5432/clientdocs
   GOOGLE_CLIENT_ID=your_google_client_id
   GOOGLE_CLIENT_SECRET=your_google_client_secret
   GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
   SESSION_SECRET=your_random_secret_key
   ```

4. **Set up the database**
   ```bash
   npm run db:push
   ```

5. **Start the development server**
   ```bash
   npm run dev
   ```

6. **Open your browser**
   ```
   http://localhost:5000
   ```

---

## 📚 Documentation

- [Google OAuth Setup Guide](./docs/GOOGLE_OAUTH_SETUP.md)
- [Freemium System Documentation](./docs/FREEMIUM_SYSTEM.md)
- [Implementation Progress](./docs/IMPLEMENTATION_PROGRESS.md)

---

## 🏗️ Tech Stack

### Frontend
- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **TailwindCSS** - Styling
- **shadcn/ui** - UI components
- **Wouter** - Routing
- **jsPDF** - PDF generation
- **pdf-lib** - PDF manipulation

### Backend
- **Node.js** - Runtime
- **Express** - Web framework
- **PostgreSQL** - Database
- **Drizzle ORM** - Database ORM
- **Passport.js** - Authentication
- **Express Session** - Session management

### DevOps
- **Git** - Version control
- **npm** - Package manager
- **Drizzle Kit** - Database migrations

---

## 📁 Project Structure

```
clientdocs/
├── client/                 # Frontend React application
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   ├── pages/         # Page components
│   │   ├── hooks/         # Custom React hooks
│   │   ├── lib/           # Utility functions
│   │   └── types/         # TypeScript types
│   └── public/            # Static assets
├── server/                # Backend Express application
│   ├── auth.ts           # Passport authentication config
│   ├── db.ts             # Database connection
│   ├── routes.ts         # API routes
│   ├── middleware/       # Express middleware
│   └── index.ts          # Server entry point
├── shared/               # Shared code between client/server
│   └── schema.ts         # Database schema (Drizzle)
├── docs/                 # Documentation
├── migrations/           # Database migrations
└── package.json          # Dependencies and scripts
```

---

## 🔧 Available Scripts

```bash
# Development
npm run dev              # Start dev server (client + server)
npm run build            # Build for production
npm run preview          # Preview production build

# Database
npm run db:push          # Push schema changes to database
npm run db:studio        # Open Drizzle Studio (database GUI)

# Code Quality
npm run check            # Type check TypeScript
```

---

## 🌟 Key Features Explained

### Privacy-First Architecture
- **Client-side PDF processing** - Files never leave your browser
- **Local draft storage** - Drafts saved in browser localStorage
- **Secure authentication** - OAuth 2.0 with session management
- **No data tracking** - Your documents are yours

### Freemium Business Model
- **Free Tier** - Perfect for individuals and testing
- **Pro Tier** - Unlimited access for professionals
- **Fair pricing** - Pay only for what you need
- **No hidden fees** - Transparent pricing

### Developer Experience
- **TypeScript** - Full type safety across the stack
- **Modern tooling** - Vite, Drizzle, TailwindCSS
- **Component library** - shadcn/ui for consistent UI
- **Hot reload** - Fast development iteration

---

## 🗺️ Roadmap

### ✅ Phase 1: Core Features (Complete)
- Theme system
- Document templates
- PDF toolkit
- Draft management

### ✅ Phase 2: Authentication (Complete)
- Google OAuth integration
- User management
- Protected routes

### ✅ Phase 3: Freemium System (Complete)
- Tier-based access control
- Export tracking
- Feature gating
- Upgrade prompts

### 🔄 Phase 4: Monetization (In Progress)
- Stripe payment integration
- Subscription management
- Billing portal
- Invoice generation

### 📋 Phase 5: Polish & Launch (Planned)
- Email notifications
- Usage analytics
- Team collaboration
- Mobile app
- API access

---

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 📝 Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | Yes |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | Yes |
| `GOOGLE_CALLBACK_URL` | OAuth callback URL | Yes |
| `SESSION_SECRET` | Session encryption key | Yes |
| `NODE_ENV` | Environment (development/production) | No |
| `PORT` | Server port (default: 5000) | No |

---

## 🐛 Troubleshooting

### Database Connection Issues
```bash
# Check if PostgreSQL is running
psql -U postgres

# Verify DATABASE_URL format
postgresql://username:password@host:port/database
```

### OAuth Authentication Issues
- Verify Google OAuth credentials in `.env`
- Check callback URL matches Google Console
- Ensure user is added as test user in Google Console

### Build Issues
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install

# Clear build cache
rm -rf dist .vite
npm run build
```

---

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 👨‍💻 Author

**Sope Dapo**
- GitHub: [@SopeDapo](https://github.com/SopeDapo)
- Project: [ClientDocs](https://github.com/SopeDapo/clientdocs)

---

## 🙏 Acknowledgments

- [shadcn/ui](https://ui.shadcn.com/) - Beautiful UI components
- [Lucide Icons](https://lucide.dev/) - Icon library
- [TailwindCSS](https://tailwindcss.com/) - CSS framework
- [Drizzle ORM](https://orm.drizzle.team/) - TypeScript ORM
- [jsPDF](https://github.com/parallax/jsPDF) - PDF generation

---

## 📊 Project Stats

- **Current Version**: 1.0.0
- **Completion**: 80%
- **Templates**: 5
- **Lines of Code**: ~10,000+
- **Components**: 30+

---

## 💬 Support

For support, email support@clientdocs.app or open an issue on GitHub.

---

<div align="center">
  <strong>Built with ❤️ using React, TypeScript, and Node.js</strong>
</div>
