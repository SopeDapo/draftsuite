import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import ProposalGenerator from "@/pages/ProposalGenerator";
import PdfToolkit from "@/pages/PdfToolkit";
import Pricing from "@/pages/Pricing";
import Dashboard from "@/pages/Dashboard";
import Legal from "@/pages/Legal";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/generator" component={ProposalGenerator} />
      <Route path="/pdf-tools" component={PdfToolkit} />
      <Route path="/pricing" component={Pricing} />
      <Route path="/privacy" component={Legal} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
