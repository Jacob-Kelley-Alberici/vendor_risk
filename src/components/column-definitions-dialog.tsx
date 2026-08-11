import { X } from "lucide-react";
import { useDismissibleLayer } from "@/hooks/use-dismissible-layer";

export interface ColumnDefinitionItem {
  label: string;
  description: string;
}

export function ColumnDefinitionsDialog({
  title,
  definitions,
  open,
  onClose,
}: {
  title: string;
  definitions: ColumnDefinitionItem[];
  open: boolean;
  onClose: () => void;
}) {
  const panelRef = useDismissibleLayer<HTMLDivElement>({ open, onDismiss: onClose });

  if (!open) return null;

  return (
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <div
        ref={panelRef}
        className="definitions-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="definitions-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="definitions-dialog-header">
          <div>
            <p>{title}</p>
            <h2 id="definitions-dialog-title">Table Definitions</h2>
          </div>
          <button type="button" className="icon-button definitions-close" aria-label="Close definitions" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="definitions-list">
          {definitions.map((definition) => (
            <article key={definition.label}>
              <h3>{definition.label}</h3>
              <p>{definition.description}</p>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
