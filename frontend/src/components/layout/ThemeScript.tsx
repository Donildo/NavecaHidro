/**
 * Aplica o tema salvo (ou o do sistema) antes da página pintar, para não piscar
 * branco no modo escuro. Roda como script inline no <head>.
 */
const script = `(function(){try{var t=localStorage.getItem("naveca-theme");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;document.documentElement.classList.toggle("dark",d);}catch(e){}})();`;

export function ThemeScript() {
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
