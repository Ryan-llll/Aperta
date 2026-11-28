import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppProvider, useApp } from "./context/AppContext";
import { Auth } from "./pages/Auth";
import { Create } from "./pages/Create";
import { Landing } from "./pages/Landing";
import { Library } from "./pages/Library";
import { MyData } from "./pages/MyData";
import { Onboarding } from "./pages/Onboarding";
import { Progress } from "./pages/Progress";
import { StudySet } from "./pages/StudySet";

// All screens of the app. Pages inside the Shell send logged-out visitors to /auth.
function AppRoutes() {
  const { loading } = useApp();
  if (loading) return <p className="p-8 text-sm muted">Loading Aperta...</p>;
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/auth" element={<Auth />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/library" element={<Library />} />
      <Route path="/create" element={<Create />} />
      <Route path="/set/:id" element={<StudySet />} />
      <Route path="/progress" element={<Progress />} />
      <Route path="/data" element={<MyData />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

// The root component.
export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AppProvider>
  );
}
