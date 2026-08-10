import type { ReactNode } from "react";

export function PageHeader({
  label,
  description,
  actions,
}: {
  label: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div className="page-header-copy">
        <p>{label}</p>
        {description ? <h1>{description}</h1> : null}
      </div>
      {actions ? <div className="page-header-actions">{actions}</div> : null}
    </header>
  );
}
