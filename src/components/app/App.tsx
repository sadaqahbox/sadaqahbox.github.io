import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

const LandingPage = lazy(() =>
  import("@/components/landing").then((m) => ({ default: m.LandingPage }))
);
const ProtectedDashboard = lazy(() =>
  import("@/components/dashboard").then((m) => ({ default: m.ProtectedDashboard }))
);
const AuthPage = lazy(() =>
  import("@/components/auth").then((m) => ({ default: m.AuthPage }))
);
const AccountPage = lazy(() =>
  import("@/components/account").then((m) => ({ default: m.AccountPage }))
);
const DocsPage = lazy(() =>
  import("@/components/docs").then((m) => ({ default: m.DocsPage }))
);

function RouteFallback() {
  return (
    <div className="flex h-screen items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );
}

function App() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/dashboard" element={<ProtectedDashboard />} />
        <Route path="/auth/:pathname" element={<AuthPage />} />
        <Route path="/account/:pathname" element={<AccountPage />} />
        <Route path="/api/docs" element={<DocsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
