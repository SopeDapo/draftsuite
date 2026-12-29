import "dotenv/config";
import pg from "pg";

const base = process.env.PILOT_TEST_BASE_URL || "https://clientdocs.app";
if (!process.env.DATABASE_URL || !process.env.EMAIL_USER) throw new Error("DATABASE_URL and EMAIL_USER are required");
const marker = Date.now();
const [mailbox, domain] = process.env.EMAIL_USER.split("@");
if (!domain) throw new Error("EMAIL_USER must be a valid disposable-recipient base");
const email = `${mailbox}+clientdocs-session-${marker}@${domain}`;
const password = `Pilot-${marker}-Safe!`;
let cookie = "";
let userId = "";
const database = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: false });

async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(`${base}${path}`, {
    ...init,
    redirect: "manual",
    headers: { ...(init.body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(init.headers || {}) },
  });
  const setCookie = response.headers.get("set-cookie");
  if (setCookie) cookie = setCookie.split(";", 1)[0];
  return response;
}

await database.connect();
try {
  const signup = await request("/api/auth/signup", { method: "POST", body: JSON.stringify({ email, password, displayName: "Pilot Session Check" }) });
  const signupBody: any = await signup.json().catch(() => null);
  userId = signupBody?.user?.id || "";
  const authenticated = await request("/api/auth/user");
  const refreshed = await request("/api/auth/user", { headers: { "Cache-Control": "no-cache" } });
  const logout = await request("/api/auth/logout", { method: "POST" });
  const afterLogout = await request("/api/auth/user");
  cookie = "";
  const login = await request("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
  const afterLogin = await request("/api/auth/user");
  const result = {
    signup: signup.status === 200 && Boolean(userId) && Boolean(cookie),
    authenticatedRequest: authenticated.status === 200,
    refreshPersistence: refreshed.status === 200,
    logout: logout.status === 200 && afterLogout.status === 401,
    loginAgain: login.status === 200 && afterLogin.status === 200,
  };
  console.log(JSON.stringify(result, null, 2));
  if (!Object.values(result).every(Boolean)) process.exitCode = 1;
} finally {
  if (userId) await database.query("delete from users where id=$1", [userId]);
  await database.end();
}
