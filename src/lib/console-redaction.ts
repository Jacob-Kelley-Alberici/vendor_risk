const REDACTION_INSTALLED_KEY = "__vendorRiskConsoleRedactionInstalled";

type RedactedConsole = Console & { [REDACTION_INSTALLED_KEY]?: boolean };

export function installSensitiveConsoleRedaction(): void {
    const target = console as RedactedConsole;
    if (target[REDACTION_INSTALLED_KEY]) return;

    const originalLog = console.log.bind(console);
    const originalWarn = console.warn.bind(console);
    target[REDACTION_INSTALLED_KEY] = true;

    console.log = (...args: unknown[]) => {
        const first = typeof args[0] === "string" ? args[0] : "";
        if (first.includes("POST Success:") && first.includes("/api/auth/v1/token")) {
            originalLog("Rayfin auth token response redacted.");
            return;
        }

        originalLog(...args);
    };

    console.warn = (...args: unknown[]) => {
        const first = typeof args[0] === "string" ? args[0] : "";
        if (first.includes("No active session to sign out from")) {
            return;
        }

        originalWarn(...args);
    };
}
