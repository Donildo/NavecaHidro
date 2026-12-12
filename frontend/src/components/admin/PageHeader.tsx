type Props = { title: string; description?: string; actions?: React.ReactNode };

export function PageHeader({ title, description, actions }: Props) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-gutter-md">
      <div className="flex max-w-3xl flex-col gap-1">
        <h1 className="font-headline text-headline-lg text-on-surface">
          {title}
        </h1>
        {description && (
          <p className="font-body text-body-md text-on-surface-variant">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap gap-gutter-sm">{actions}</div>}
    </header>
  );
}

export const adminButton = {
  primary:
    "inline-flex h-10 items-center gap-gutter-xs whitespace-nowrap rounded bg-primary px-gutter-md font-label text-label-lg text-on-primary hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50",
  secondary:
    "inline-flex h-10 items-center gap-gutter-xs whitespace-nowrap rounded border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface hover:bg-surface-container-low",
};
