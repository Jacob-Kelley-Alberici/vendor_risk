import { createRoot } from "react-dom/client";

import { installSensitiveConsoleRedaction } from "@/lib/console-redaction";
import { Root } from "./Root";
import "./global.css";

installSensitiveConsoleRedaction();

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Application root element is missing.");
createRoot(rootElement).render(<Root />);
