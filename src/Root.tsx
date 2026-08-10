import { useState } from "react";
import { ErrorBoundary } from "react-error-boundary";

import App from "./App";
import { ErrorFallback } from "./ErrorFallback";
import { AuthProvider } from "./hooks/use-auth";
import { bootstrapAuth, type IAuthService } from "./services/rayfin-auth.service";

function Startup() {
  const [authService] = useState<IAuthService>(bootstrapAuth);
  return <AuthProvider rayfinAuthService={authService}><App /></AuthProvider>;
}

export function Root() {
  return <ErrorBoundary FallbackComponent={ErrorFallback}><Startup /></ErrorBoundary>;
}
