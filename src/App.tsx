import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/contexts/AuthContext";
import { AuthGuard, AdminGuard } from "@/components/AuthGuard";
import { NetworkStatus } from "@/components/NetworkStatus";
import Onboarding from "./pages/Onboarding";
import VerificationPending from "./pages/VerificationPending";
import VerificationRejected from "./pages/VerificationRejected";
import HomePage from "./pages/HomePage";
import JournalsPage from "./pages/JournalsPage";
import EventsPage from "./pages/EventsPage";
import PaymentsPage from "./pages/PaymentsPage";
import ProfilePage from "./pages/ProfilePage";
import AdminPanel from "./pages/AdminPanel";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <NetworkStatus />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/onboarding" replace />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/verification-pending" element={<VerificationPending />} />
            <Route path="/verification-rejected" element={<VerificationRejected />} />
            <Route path="/home" element={<AuthGuard><HomePage /></AuthGuard>} />
            <Route path="/journals" element={<AuthGuard><JournalsPage /></AuthGuard>} />
            <Route path="/events" element={<AuthGuard><EventsPage /></AuthGuard>} />
            <Route path="/payments" element={<AuthGuard><PaymentsPage /></AuthGuard>} />
            <Route path="/profile" element={<AuthGuard><ProfilePage /></AuthGuard>} />
            <Route path="/admin" element={<AuthGuard><AdminGuard><AdminPanel /></AdminGuard></AuthGuard>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
