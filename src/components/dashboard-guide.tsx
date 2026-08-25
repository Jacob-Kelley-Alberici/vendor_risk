import { X } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/use-dismissible-layer";

export function DashboardGuide({ onClose }: { onClose: () => void }) {
  const panelRef = useDismissibleLayer<HTMLDivElement>({ open: true, onDismiss: onClose });

  return (
    <div className="dialog-backdrop guide-backdrop" role="presentation" onClick={onClose}>
      <section
        ref={panelRef}
        className="guide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-guide-title"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="icon-button close-guide" onClick={onClose} title="Close user guide" aria-label="Close user guide">
          <X size={20} />
        </button>
        <div className="guide-header">
          <p>Dashboard map</p>
          <h2 id="dashboard-guide-title">Vendor Analytics User Guide</h2>
        </div>
        <div className="guide-art" aria-label="Annotated dashboard guide">
          <div className="guide-side">
            <span>1</span>
            Brand, data date, tabs, and theme
          </div>
          <div className="guide-main">
            <div className="guide-top">
              <span>2</span>
              Page actions and filters
            </div>
            <div className="guide-panels">
              <div className="guide-chart">
                <span>3</span>
                Scatter plot
              </div>
              <div className="guide-metrics">
                <span>4</span>
                Summary cards and risk mix
              </div>
            </div>
            <div className="guide-table">
              <span>5</span>
              Vendor table, definitions, search, and hover detail
            </div>
          </div>
        </div>
        <div className="guide-grid">
          <article>
            <b>1. Navigation</b>
            <p>Switch between monitoring and team building, check the model refresh date, and change light or dark mode.</p>
          </article>
          <article>
            <b>2. Filters</b>
            <p>Use company, CSI division, and project selections to narrow the live semantic model query results.</p>
          </article>
          <article>
            <b>3. Scatter Plot</b>
            <p>Each bubble is a vendor. Position shows timing and change rate; size shows contract value; color shows attention.</p>
          </article>
          <article>
            <b>4. Summary</b>
            <p>Cards and the donut summarize the current filtered population and attention distribution.</p>
          </article>
          <article>
            <b>5. Vendor Table</b>
            <p>Search, sort, reorder columns, and hover vendors to inspect supporting change-order detail.</p>
          </article>
        </div>
      </section>
    </div>
  );
}
