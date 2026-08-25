import { useState } from "react";
import { CircleHelp, X } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/use-dismissible-layer";

const attentionLevels = [
  { label: "Low", className: "low" },
  { label: "Medium", className: "medium" },
  { label: "High", className: "high" },
  { label: "Not Classified", className: "unclassified" },
];

export function ScatterLegend() {
  return (
    <div className="scatter-legend" aria-label="Scatter plot legend">
      {attentionLevels.map((level) => (
        <span key={level.label}>
          <i className={level.className} />
          {level.label}
        </span>
      ))}
    </div>
  );
}

export function ScatterDetailsButton({ context }: { context: "monitoring" | "team" }) {
  const [open, setOpen] = useState(false);
  const panelRef = useDismissibleLayer<HTMLDivElement>({ open, onDismiss: () => setOpen(false) });

  return (
    <>
      <button type="button" className="help-button secondary-action scatter-details-trigger" onClick={() => setOpen(true)}>
        <CircleHelp size={16} />
        Scatter details
      </button>
      {open ? (
        <div className="dialog-backdrop" role="presentation" onClick={() => setOpen(false)}>
          <div
            ref={panelRef}
            className="definitions-dialog scatter-details-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${context}-scatter-details-title`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="definitions-dialog-header">
              <div>
                <p>{context === "team" ? "Team Builder" : "Vendor Monitoring"}</p>
                <h2 id={`${context}-scatter-details-title`}>Scatter Plot Details</h2>
              </div>
              <button type="button" className="icon-button definitions-close" aria-label="Close scatter details" onClick={() => setOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="scatter-details-body">
              <article>
                <h3>Position</h3>
                <p>The x-axis is average CO entry time. The y-axis is contract change rate. Vendors farther up or right generally need more attention.</p>
              </article>
              <article>
                <h3>Bubble Size</h3>
                <p>Bubble area represents contract value in the current context. In project view, only the selected project contract value drives the size.</p>
              </article>
              <article>
                <h3>Color</h3>
                <p>Color shows the vendor attention classification: low, medium, high, or not classified.</p>
              </article>
              <article>
                <h3>Interaction</h3>
                <p>Click a bubble or table row to focus a vendor. Use table search to highlight matching vendors in both the grid and chart.</p>
              </article>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
