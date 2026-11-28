import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ErrorBoundary } from "./components/States";
import { AppProvider, useApp } from "./context/AppContext";
import { ComfortProvider } from "./context/ComfortContext";
import { ToastProvider } from "./context/ToastContext";
import { Auth } from "./pages/Auth";
import { Create } from "./pages/Create";
import { Landing } from "./pages/Landing";
import { Library } from "./pages/Library";
import { LearningProfile } from "./pages/LearningProfile";
import { Onboarding } from "./pages/Onboarding";
import { Canvas } from "./pages/Canvas";
import { Professor } from "./pages/Professor";
import { Progress } from "./pages/Progress";
import { Settings } from "./pages/Settings";
import { StudySet } from "./pages/StudySet";

function AppRoutes() {
  const { loading } = useApp();
  if (loading) return <div className="min-h-screen bg-[var(--bg-canvas)]" aria-busy="true" />;
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/library" element={<Library />} />
      <Route path="/create" element={<Create />} />
      <Route path="/set/:id" element={<StudySet />} />
      <Route path="/canvas" element={<Canvas />} />
      <Route path="/professor" element={<Professor />} />
      <Route path="/progress" element={<Progress />} />
      <Route path="/learning" element={<LearningProfile />} />
      <Route path="/profile" element={<Navigate to="/learning" replace />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <ComfortProvider>
          <ToastProvider>
            <BrowserRouter>
              <AppRoutes />
            </BrowserRouter>
          </ToastProvider>
        </ComfortProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}
