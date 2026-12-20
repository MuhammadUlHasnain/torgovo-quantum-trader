
import React from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@/contexts/ThemeContext";
import Home from "./pages/Home";
import GridBots from "./pages/GridBots";
import SpotBots from "./pages/SpotBots";
import FuturesBots from "./pages/FuturesBots";
import MartingaleBots from "./pages/MartingaleBots";
import Tutorial from "./pages/Tutorial";
import Pricing from "./pages/Pricing";
import About from "./pages/About";
import Terms from "./pages/Terms";
import Dashboard from "./pages/Dashboard";
import NotFound from "./pages/NotFound";
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import InvestmentBots from "./pages/InvestmentBots";
import SignalBots from "./pages/SignalBots";
import DashboardHome from "./pages/dashboard/DashboardHome";
import BotManagement from "./pages/dashboard/BotManagement";
import ExchangeConnections from "./pages/dashboard/ExchangeConnections";
import UserSettings from "./pages/dashboard/UserSettings";
import DashboardLayout from "./components/dashboard/DashboardLayout";
import FAQs from "./pages/FAQs";
import Blog from "./pages/Blog";
import HelpSupport from "./pages/HelpSupport";
import Analytics from "./pages/dashboard/Analytics";
import ScrollToTop from "./components/layout/ScrollToTop";
import CreateBot from "./pages/dashboard/CreateBot";
import Support from "./pages/dashboard/Support";
import CreateSignalBot from "./pages/dashboard/CreateSignalBot";
import Withdrawals from "./pages/dashboard/Withdrawals";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import AdminRoute from "./components/auth/AdminRoute";
import { AuthProvider } from "./contexts/AuthContext";
import ForgotPassword from "./pages/auth/ForgotPassword";
import { AdminDashboard, AdminUsers, AdminBots, AdminTradeLogs, AdminDeposits, AdminEmails, AdminChannels, AdminPayouts } from "./pages/dashboard/admin/AdminPages";
import CustomCursor from "./components/effects/CustomCursor";
import ScrollReveal from "./components/effects/ScrollReveal";
import Referrals from "./pages/dashboard/Referrals";
import Transactions from "./pages/dashboard/Transactions";
import Orders from "./pages/dashboard/Orders";
import Subscriptions from "./pages/dashboard/Subscriptions";
import Payments from "./pages/dashboard/Payments";
import QuantumAI from "./pages/dashboard/QuantumAI";
import VerifyEmail from "./pages/auth/VerifyEmail";
import VerifyPhone from "./pages/auth/VerifyPhone";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ScrollToTop />
          <ScrollReveal />
          <CustomCursor />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/grid-bots" element={<GridBots />} />
            <Route path="/spot-bots" element={<SpotBots />} />
            <Route path="/futures-bots" element={<FuturesBots />} />
            <Route path="/martingale-bots" element={<MartingaleBots />} />
            <Route path="/tutorial" element={<Tutorial />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/about" element={<About />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/faqs" element={<FAQs />} />
            <Route path="/blog" element={<Blog />} />
            <Route path="/help-support" element={<HelpSupport />} />
            <Route path="/investment-bots" element={<InvestmentBots />} />
            <Route path="/signal-bots" element={<SignalBots />} />
            {/* Backwards-compatibility redirect for old /custom-bots URLs */}
            <Route path="/custom-bots" element={<SignalBots />} />
            
            <Route path="/auth/login" element={<Login />} />
            <Route path="/auth/signup" element={<Signup />} />
            <Route path="/auth/forgot-password" element={<ForgotPassword />} />
            <Route path="/auth/verify-email" element={<VerifyEmail />} />
            <Route path="/auth/verify-phone" element={<VerifyPhone />} />
            
            <Route element={<ProtectedRoute />}>
              <Route path="/dashboard" element={<DashboardLayout />}>
                <Route index element={<DashboardHome />} />
                <Route path="bots" element={<BotManagement />} />
                <Route path="exchanges" element={<ExchangeConnections />} />
                <Route path="settings" element={<UserSettings />} />
                {/* Analytics API is IsAdminUser-only — gate the page the same way. */}
                <Route path="analytics" element={<AdminRoute />}>
                  <Route index element={<Analytics />} />
                </Route>
                <Route path="create-bot" element={<CreateBot />} />
                <Route path="support" element={<Support />} />
                <Route path="create-signal-bot" element={<CreateSignalBot />} />
                <Route path="create-custom-bot" element={<CreateSignalBot />} />
                <Route path="withdrawals" element={<Withdrawals />} />
<Route path="referrals" element={<Referrals />} />
<Route path="transactions" element={<Transactions />} />
<Route path="orders" element={<Orders />} />
                <Route path="subscriptions" element={<Subscriptions />} />
                <Route path="payments" element={<Payments />} />
                <Route path="quantum-ai" element={<QuantumAI />} />
                <Route path="admin" element={<AdminRoute />}>
                  <Route index element={<AdminDashboard />} />
                  <Route path="users" element={<AdminUsers />} />
                  <Route path="bots" element={<AdminBots />} />
                  <Route path="trade-logs" element={<AdminTradeLogs />} />
                  <Route path="deposits" element={<AdminDeposits />} />
                  <Route path="emails" element={<AdminEmails />} />
                  <Route path="channels" element={<AdminChannels />} />
                  <Route path="payouts" element={<AdminPayouts />} />
                </Route>
              </Route>
            </Route>
            
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
