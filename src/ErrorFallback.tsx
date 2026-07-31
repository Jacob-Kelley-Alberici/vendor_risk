export const ErrorFallback = ({ error, resetErrorBoundary }: { error: unknown; resetErrorBoundary: () => void }) => {
  const message = safeErrorMessage(error);
  if (import.meta.env.DEV) console.error("[ErrorBoundary]", { type: error instanceof Error ? error.name : "UnknownError" });

  return <div className="app-full-state"><div className="auth-state-card error"><p className="eyebrow">Application error</p><h2>Something went wrong</h2><pre>{message}</pre><button type="button" onClick={resetErrorBoundary} className="primary-action">Try again</button></div></div>;
};

function safeErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "The application encountered an unexpected runtime error.";
  return raw
    .replace(/Bearer\s+[^\s]+/gi, "Bearer [redacted]")
    .replace(/(token|secret|cookie|authorization)\s*[:=]\s*[^\s]+/gi, "$1 [redacted]")
    .slice(0, 500);
}
