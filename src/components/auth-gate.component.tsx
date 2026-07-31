import type { ReactNode } from "react";
import { useAuth } from "@/hooks/auth.context";

interface AuthGateProps { children: ReactNode; }

export function AuthGate({ children }: AuthGateProps) {
  const { isLoading, isAuthenticated, error } = useAuth();

  if (isLoading) return <div className="app-full-state"><p className="state-message">Connecting to Fabric...</p></div>;

  if (error) return <div className="app-full-state"><div className="auth-state-card error"><p className="eyebrow">Authentication unavailable</p><h2>Fabric authentication could not initialize</h2><p>{safeAuthMessage(error)}</p></div></div>;

  if (!isAuthenticated) return <div className="app-full-state"><div className="auth-state-card"><h2>Open this app in Fabric</h2><p>Apps connected to semantic models must be opened from a signed-in Fabric portal session.</p></div></div>;

  return <>{children}</>;
}

function safeAuthMessage(error: Error): string {
  const message = error.message
    .replace(/Bearer\s+[^\s]+/gi, "Bearer [redacted]")
    .replace(/(token|secret|cookie|authorization)\s*[:=]\s*[^\s]+/gi, "$1 [redacted]");
  return message || "Open the app from a signed-in Fabric portal session.";
}
