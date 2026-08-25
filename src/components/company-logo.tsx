import albericiLogo from "../../codex_context/Alberici_logo.png?inline";
import flintcoLogo from "../../codex_context/Flintco_logo.png?inline";

export function CompanyLogo({
  companyLabel,
  companyLabels,
  className,
}: {
  companyLabel?: string;
  companyLabels?: string[];
  className?: string;
}) {
  const labels = [...new Set(companyLabels?.length ? companyLabels : [companyLabel ?? "Alberici"])];
  const logos = labels.map((label) => {
    const useFlintco = label.toLowerCase().includes("flintco");
    return {
      src: useFlintco ? flintcoLogo : albericiLogo,
      alt: useFlintco ? "Flintco" : "Alberici",
    };
  });

  if (logos.length === 1) {
    return <img className={className} src={logos[0].src} alt={logos[0].alt} />;
  }

  return (
    <div className={`${className ?? ""} company-logo-pair`} aria-label={logos.map((logo) => logo.alt).join(" and ")}>
      {logos.map((logo) => (
        <span key={logo.alt}>
          <img src={logo.src} alt={logo.alt} />
        </span>
      ))}
    </div>
  );
}
