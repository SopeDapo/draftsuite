import {installSafeDiagnostics} from './security/diagnostics';
import {QuarantineError} from './security/uploadQuarantine';
import {validateReleaseSecrets} from './config/releaseSecurity';
import { privateLogPath } from "./security/requestPrivacy";
import { limitStructuredInput } from "./security/structuredInput";
import "./config/loadEnv";
import { assertDurablePrivateStorage } from "./documentRequests/fileStorage";
import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { startReminderScheduler } from "./services/reminderScheduler";
import { startDocumentRequestReminderScheduler } from "./services/requestReminderScheduler";
import { startJobScheduler } from "./services/jobScheduler";
import { createServer } from "http";
import cors from "cors";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import pg from "pg";
import { databaseSsl, utcPgTypes } from './config/database';
import passport from "./auth";
import { REQUEST_LIMITS, getCookieDomain, getRequestTokenEncryptionKey, getSessionSecret } from './config/security';
import { enforceBrowserOrigin, privateRouteNoIndex, securityHeaders } from './middleware/security';

installSafeDiagnostics();
validateReleaseSecrets();
const app = express();
const httpServer = createServer(app);
const sessionSecret = getSessionSecret();
getRequestTokenEncryptionKey();
const cookieDomain = getCookieDomain();

// Trust proxy for production (required for cookies behind Nginx/reverse proxy)
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

declare module "http" {
  interface IncomingMessage {
    rawBody: unknown;
  }
}

// Enable CORS for all routes
app.use(cors({
  origin: process.env.NODE_ENV === "production" 
    ? process.env.FRONTEND_URL || "http://localhost:8847"
    : "http://localhost:8847",
  credentials: true
}));

app.use(securityHeaders);
app.use(privateRouteNoIndex);
app.use(['/api/email/send-document', '/api/signature-requests'], express.json({ limit: REQUEST_LIMITS.pdfJson }));
app.use(
  express.json({
    limit: REQUEST_LIMITS.globalJson,
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);

app.use(express.urlencoded({ extended: false }));
app.use(limitStructuredInput);
app.use(enforceBrowserOrigin);

// Security middleware: Block path traversal attempts and malformed URIs
app.use((req, res, next) => {
  const suspiciousPatterns = [
    /\.\./,           // Parent directory traversal
    /%2e%2e/i,        // URL-encoded ..
    /%c0%af/i,        // Unicode-encoded /
    /%252e/i,         // Double-encoded .
    /\.\.\\/,         // Windows path traversal
    /\.\.\//,         // Unix path traversal
  ];

  // Try to decode the path, block if it fails (malformed URI)
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(req.path);
  } catch (e) {
    log(`Blocked malformed URI: ${req.method}`, "security");
    return res.status(400).json({ error: "Invalid request" });
  }
  
  for (const pattern of suspiciousPatterns) {
    if (pattern.test(req.path) || pattern.test(decodedPath)) {
      log(`Blocked suspicious request: ${req.method}`, "security");
      return res.status(400).json({ error: "Invalid request" });
    }
  }
  
  next();
});

// PostgreSQL session store for persistent sessions
const PgSession = connectPgSimple(session);
const pgPool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: databaseSsl(), types:utcPgTypes, options:"-c timezone=UTC",
});

// Session configuration with PostgreSQL store
app.use(
  session({
    store: new PgSession({
      pool: pgPool,
      tableName: 'session', // Uses 'session' table in database
      createTableIfMissing: process.env.NODE_ENV !== 'production', // Production schema is migration-managed.
    }),
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production", // Only require HTTPS in production
      httpOnly: true,
      sameSite: "lax", // Use lax for OAuth compatibility in both dev and production
      maxAge: 1000 * 60 * 60 * 24 * 30, // 30 days for persistent login
      path: "/", // Ensure cookie is sent for all paths
      domain: cookieDomain,
    },
    name: "connect.sid", // Explicit session cookie name
    rolling: true, // Refresh session expiry on each request
    proxy: process.env.NODE_ENV === "production", // Trust proxy in production
  })
);

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = privateLogPath(req.path);

  res.on("finish", () => {
    const duration = Date.now() - start;
    // Only log errors (4xx, 5xx status codes)
    if (path.startsWith("/api") && res.statusCode >= 400) {
      log(`${req.method} ${path} ${res.statusCode} in ${duration}ms`);
    }
  });

  next();
});

(async () => {
  await assertDurablePrivateStorage();
  await registerRoutes(httpServer, app);
  startReminderScheduler();
  startDocumentRequestReminderScheduler();
  startJobScheduler();

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err instanceof QuarantineError ? err.message : status >= 500 ? "Internal Server Error" : "Request could not be processed";

    console.error("Request failed", {status});

    if (res.headersSent) {
      return next(err);
    }

    return res.status(status).json({ message });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 8847 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || "8847", 10);
  httpServer.listen(
    {
      port,
      host: process.env.HOST || "0.0.0.0",
      reusePort: false,
    },
    () => {
      console.log(`ClientDocs server running on port ${port}`);
    },
  );
})();
