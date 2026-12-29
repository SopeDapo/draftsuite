import SecuritySettings from '@/pages/settings/SecuritySettings';
import { Suspense, lazy } from "react";
import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/ThemeProvider";
import { ScrollToTop } from "@/components/ScrollToTop";
import { useAuth } from "@/hooks/useAuth";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
const LegacyGeneratorRedirect = lazy(() => import("@/pages/billing/LegacyGeneratorRedirect"));
const SelfSign = lazy(() => import("@/pages/pdf-tools/SelfSign"));
const Signatures = lazy(() => import("@/pages/Signatures"));
const GuestSignature = lazy(() => import("@/pages/GuestSignature"));
const PdfToolsIndex = lazy(() => import("@/pages/pdf-tools"));
const MergePdfPage = lazy(() => import("@/pages/pdf-tools/PublicPdfTool"));
const ExtractPdfPage = lazy(() => import("@/pages/pdf-tools/PublicPdfTool"));
const WatermarkPdfPage = lazy(() => import("@/pages/pdf-tools/PublicPdfTool"));
import Pricing from "@/pages/Pricing";
import Dashboard from "@/pages/Dashboard";
import Documents from "@/pages/Documents";
import FollowUps from "@/pages/FollowUps";
import Drafts from "@/pages/Drafts";
import Clients from "@/pages/Clients";
import NewClient from "@/pages/NewClient";
import ClientDetail from "@/pages/ClientDetail";
import Legal from "@/pages/Legal";
import Login from "@/pages/Login";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import About from "@/pages/About";
import Contact from "@/pages/Contact";
import Terms from "@/pages/Terms";
import Privacy from "@/pages/Privacy";
import AdminDashboard from "@/pages/admin/adminDashboard";
import ManageUsers from "@/pages/admin/manageUsers";
import ManageSubscriptions from "@/pages/admin/manageSubscriptions";
import AdminSettings from "@/pages/admin/adminSettings";
import PaymentApprovals from "@/pages/admin/PaymentApprovals";
import Checkout from "@/pages/Checkout";
import PaymentSuccess from "@/pages/PaymentSuccess";
import PaymentPending from "@/pages/PaymentPending";
import BusinessProfile from "@/pages/BusinessProfile";
import ProfileSettings from "@/pages/settings/ProfileSettings";
import AccountSettings from "@/pages/settings/AccountSettings";
import DocumentRequests from "@/pages/DocumentRequests";
import GuestDocumentRequest from "@/pages/GuestDocumentRequest";
import { InvoiceList, InvoiceNew, InvoiceDetail, QuotationList, QuotationNew, QuotationDetail, Receipts, ReceiptDetailRoute } from "@/pages/billing/routes";
import { adminAccessDecision } from "@/lib/adminAccess";

function PageLoader() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
    </div>
  );
}

function ProtectedRoute({ component: Component, ...rest }: any) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Redirect to={"/login?returnTo=" + encodeURIComponent(window.location.pathname + window.location.search)} />;
  }

  return <Component {...rest} />;
}

function AdminRoute({ component: Component, ...rest }: any) {
  const { user, loading } = useAuth();
  const decision = adminAccessDecision(loading, user);
  if (decision === "loading") return <PageLoader />;
  if (decision === "login") return <Redirect to="/login" />;
  if (decision === "denied") return <Redirect to="/dashboard" />;
  return <Component {...rest} />;
}

function Router() {
  return (
    <>
      <ScrollToTop />
      <Switch>
      <Route path="/" component={Home} />
      <Route path="/login" component={Login} />
      <Route path="/forgot-password" component={ForgotPassword} />
      <Route path="/reset-password" component={ResetPassword} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/about" component={About} />
      <Route path="/contact" component={Contact} />
      <Route path="/terms" component={Terms} />
      <Route path="/privacy" component={Privacy} />
      <Route path="/request/:token" component={GuestDocumentRequest} />
      <Route path="/pdf/sign">{() => <Suspense fallback={<PageLoader />}><SelfSign /></Suspense>}</Route>
      <Route path="/signature-link/:token">{() => <Suspense fallback={<PageLoader />}><GuestSignature /></Suspense>}</Route>
      <Route path="/signatures/new">{() => <Suspense fallback={<PageLoader />}><ProtectedRoute component={Signatures} /></Suspense>}</Route>
      <Route path="/signatures/:id">{() => <Suspense fallback={<PageLoader />}><ProtectedRoute component={Signatures} /></Suspense>}</Route>
      <Route path="/signatures">{() => <Suspense fallback={<PageLoader />}><ProtectedRoute component={Signatures} /></Suspense>}</Route>
      <Route path="/dashboard">
        {() => <ProtectedRoute component={Dashboard} />}
      </Route>
      <Route path="/documents">
        {() => <ProtectedRoute component={Documents} />}
      </Route>
      <Route path="/clients">
        {() => <ProtectedRoute component={Clients} />}
      </Route>
      <Route path="/clients/new">{() => <ProtectedRoute component={NewClient} />}</Route>
      <Route path="/clients/:id">
        {() => <ProtectedRoute component={ClientDetail} />}
      </Route>
      <Route path="/follow-ups">
        {() => <ProtectedRoute component={FollowUps} />}
      </Route>
      <Route path="/drafts">
        {() => <ProtectedRoute component={Drafts} />}
      </Route>
      <Route path="/billing/invoices/new">{() => <ProtectedRoute component={InvoiceNew} />}</Route>
      <Route path="/billing/invoices/:id">{() => <ProtectedRoute component={InvoiceDetail} />}</Route>
      <Route path="/billing/invoices">{() => <ProtectedRoute component={InvoiceList} />}</Route>
      <Route path="/billing/quotations/new">{() => <ProtectedRoute component={QuotationNew} />}</Route>
      <Route path="/billing/quotations/:id">{() => <ProtectedRoute component={QuotationDetail} />}</Route>
      <Route path="/billing/quotations">{() => <ProtectedRoute component={QuotationList} />}</Route>
      <Route path="/billing/receipts/:id">{() => <ProtectedRoute component={ReceiptDetailRoute} />}</Route>
      <Route path="/billing/receipts">{() => <ProtectedRoute component={Receipts} />}</Route>
      <Route path="/generator">
        {() => <Suspense fallback={<PageLoader />}><ProtectedRoute component={LegacyGeneratorRedirect} /></Suspense>}
      </Route>
      <Route path="/settings/security">{() => <ProtectedRoute component={SecuritySettings} />}</Route>
      <Route path="/settings/profile">{() => <ProtectedRoute component={ProfileSettings} />}</Route>
      <Route path="/settings/business">{() => <ProtectedRoute component={BusinessProfile} />}</Route>
      <Route path="/settings/account">{() => <ProtectedRoute component={AccountSettings} />}</Route>
      <Route path="/settings">{() => <Redirect to="/settings/business" />}</Route>
      <Route path="/requests">
        {() => <ProtectedRoute component={DocumentRequests} />}
      </Route>
      <Route path="/pdf-tools">{() => <Suspense fallback={<PageLoader />}><PdfToolsIndex /></Suspense>}</Route>
      <Route path="/pdf-tools/merge">{() => <Suspense fallback={<PageLoader />}><MergePdfPage tool="merge" /></Suspense>}</Route>
      <Route path="/pdf-tools/split">{() => <Redirect to="/pdf-tools/extract" />}</Route>
      <Route path="/pdf-tools/extract">{() => <Suspense fallback={<PageLoader />}><ExtractPdfPage tool="extract" /></Suspense>}</Route>
      <Route path="/pdf-tools/watermark">{() => <Suspense fallback={<PageLoader />}><WatermarkPdfPage tool="watermark" /></Suspense>}</Route>
      <Route path="/admin">
        {() => <AdminRoute component={AdminDashboard} />}
      </Route>
      <Route path="/admin/users">
        {() => <AdminRoute component={ManageUsers} />}
      </Route>
      <Route path="/admin/subscriptions">
        {() => <AdminRoute component={ManageSubscriptions} />}
      </Route>
      <Route path="/admin/settings">
        {() => <AdminRoute component={AdminSettings} />}
      </Route>
      <Route path="/admin/payments">
        {() => <AdminRoute component={PaymentApprovals} />}
      </Route>
      
      {/* Payment Routes */}
      <Route path="/checkout">
        {() => <ProtectedRoute component={Checkout} />}
      </Route>
      <Route path="/payment/success" component={PaymentSuccess} />
      <Route path="/payment/pending" component={PaymentPending} />
      
      <Route component={NotFound} />
    </Switch>
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider
        attribute="class"
        defaultTheme="system"
        enableSystem
        disableTransitionOnChange
      >
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
