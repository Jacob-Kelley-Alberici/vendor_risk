import { X } from "lucide-react";

export function DashboardGuide({ onClose }: { onClose: () => void }) {
  return (
    <section className="guide" aria-label="User guide">
      <button className="icon-button close-guide" onClick={onClose} title="Close user guide">
        <X size={20} />
      </button>
      <h2>How to use this dashboard</h2>
      <div className="guide-grid">
        <article>
          <b>Filters</b>
          <p>Use Company, CSI Division, and Project to focus the analysis. Qualified scope and reason criteria remain fixed.</p>
        </article>
        <article>
          <b>Scatter plot</b>
          <p>Each bubble is a vendor. Lower-left indicates lower entry time and change rate. Bubble size represents contract value.</p>
        </article>
        <article>
          <b>Attention</b>
          <p>Attention levels are fixed risk classifications. Hover a grid row to see the matching CO detail.</p>
        </article>
        <article>
          <b>Views</b>
          <p>Without a selected project, both views summarize all projects. A selected project adds its project context.</p>
        </article>
      </div>
    </section>
  );
}
