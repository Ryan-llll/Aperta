import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppProvider, useApp } from "./context/AppContext";
import { Auth } from "./pages/Auth";
import { Create } from "./pages/Create";
import { Landing } from "./pages/Landing";
import { Lecture } from "./pages/Lecture";
import { Library } from "./pages/Library";
import { Metrics } from "./pages/Metrics";
import { Onboarding } from "./pages/Onboarding";
import { Privacy } from "./pages/Privacy";
import { Progress } from "./pages/Progress";
import { Settings } from "./pages/Settings";

function AppRoutes() {
  const { loading } = useApp();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-sm">
        Loading Claro...
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/library" element={<Library />} />
      <Route path="/create" element={<Create />} />
      <Route path="/lectures/:id" element={<Lecture />} />
      <Route path="/progress" element={<Progress />} />
      <Route path="/metrics" element={<Metrics />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
