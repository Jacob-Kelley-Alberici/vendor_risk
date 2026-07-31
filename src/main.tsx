import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "react-error-boundary";
import { useState } from "react";

import App from "./App.tsx";
import { ErrorFallback } from "./ErrorFallback";
import { AuthProvider } from "./hooks/use-auth";
import { bootstrapAuth, type IAuthService } from "./services/rayfin-auth.service";
import "./global.css";

function Startup() {
  const [authService] = useState<IAuthService>(bootstrapAuth);
  return <AuthProvider rayfinAuthService={authService}><App /></AuthProvider>;
}

function Root() {
  return <ErrorBoundary FallbackComponent={ErrorFallback}><Startup /></ErrorBoundary>;
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Application root element is missing.");
createRoot(rootElement).render(<Root />);
