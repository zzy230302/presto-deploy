import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LandingPage from "./pages/Landing/LandingPage";
import LoginPage from "./pages/Login/LoginPage";
import RegisterPage from "./pages/Register/RegisterPage";
import DashboardPage from "./pages/Dashboard/DashboardPage";
import PresentationEditPage from "./pages/PresentationEdit/PresentationEditPage";
import PreviewPage from "./pages/Preview/PreviewPage";
import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import { ErrorProvider } from "./context/ErrorContext";
import ErrorModal from "./components/ErrorModal/ErrorModal";

function App() {
  return (
    <AuthProvider>
      <ErrorProvider>
        <BrowserRouter>
          <ErrorModal />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/presentation/:presentationId/slide/:slideNumber"
              element={
                <ProtectedRoute>
                  <PresentationEditPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/preview/presentation/:presentationId/slide/:slideNumber"
              element={
                <ProtectedRoute>
                  <PreviewPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ErrorProvider>
    </AuthProvider>
  );
}

export default App;
