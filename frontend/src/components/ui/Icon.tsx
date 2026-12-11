type IconProps = {
  /** Nome do ícone Material Symbols, ex.: "search", "shopping_cart". */
  name: string;
  /** Classes extras. O tamanho pode vir como `text-[18px]` (vira estilo inline, veja abaixo). */
  className?: string;
  /** Tamanho em px (alternativa a `text-[Npx]` no className). */
  size?: number;
  filled?: boolean;
  /** Texto para leitores de tela. Sem label, o ícone é decorativo. */
  label?: string;
};

const SIZE_CLASS = /(?:^|\s)text-\[(\d+)px\](?=\s|$)/;

export function Icon({ name, className = "", size, filled = false, label }: IconProps) {
  // A folha de estilo do Google Fonts define `font-size: 24px` fora das camadas do Tailwind,
  // e CSS fora de camada sempre vence utilitários. Por isso o tamanho vai como estilo inline.
  const match = className.match(SIZE_CLASS);
  const px = size ?? (match ? Number(match[1]) : undefined);
  const classes = match ? className.replace(SIZE_CLASS, " ") : className;

  return (
    <span
      className={`material-symbols-outlined ${filled ? "icon-filled" : ""} ${classes}`}
      style={px ? { fontSize: `${px}px` } : undefined}
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      {name}
    </span>
  );
}
