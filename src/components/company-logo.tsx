import albericiLogo from "../../codex_context/Alberici_logo.png?inline";
import flintcoLogo from "../../codex_context/Flintco_logo.png?inline";

export function CompanyLogo({
  companyLabel,
  className,
}: {
  companyLabel: string;
  className?: string;
}) {
  const useFlintco = companyLabel.toLowerCase() === "flintco";
  const src = useFlintco ? flintcoLogo : albericiLogo;
  const alt = useFlintco ? "Flintco" : "Alberici";

  return <img className={className} src={src} alt={alt} />;
}
