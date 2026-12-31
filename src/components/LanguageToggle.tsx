import { Languages } from "lucide-react";
import { useLanguage, type Lang } from "../lib/i18n";

// Sélecteur de langue FR / EN — toujours accessible (bilinguisme camerounais).
// Deux variantes : sur fond clair (header public connecté) et sur fond sombre.
const options: { value: Lang; label: string }[] = [
  { value: "fr", label: "FR" },
  { value: "en", label: "EN" },
];

export function LanguageToggle({ tone = "onLight", className = "" }: { tone?: "onLight" | "onDark"; className?: string }) {
  const { lang, setLang } = useLanguage();
  const dark = tone === "onDark";

  return (
    <div
      role="group"
      aria-label={lang === "fr" ? "Choisir la langue" : "Choose language"}
      className={`flex items-center gap-1 rounded-full border p-1 ${
        dark ? "border-white/20 bg-white/5" : "border-stone-200 bg-white"
      } ${className}`}
    >
      <Languages size={15} aria-hidden="true" className={dark ? "ml-1.5 text-lime-300/80" : "ml-1.5 text-emerald-800"} />
      {options.map((option) => {
        const active = lang === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => setLang(option.value)}
            aria-pressed={active}
            aria-label={option.value === "fr" ? "Français" : "English"}
            title={option.value === "fr" ? "Français" : "English"}
            className={`rounded-full px-2.5 py-1 text-[11px] font-black tracking-wide transition ${
              active
                ? "bg-emerald-950 text-lime-300"
                : dark
                  ? "text-white/65 hover:text-white"
                  : "text-stone-400 hover:text-emerald-950"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
