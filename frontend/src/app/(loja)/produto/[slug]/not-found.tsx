import Link from "next/link";

import { Icon } from "@/components/ui/Icon";

export default function ProdutoNaoEncontrado() {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-gutter-md py-gutter-xl text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-container text-primary">
        <Icon name="search_off" className="text-[28px]" />
      </span>
      <h1 className="font-headline text-headline-lg">Peça não encontrada</h1>
      <p className="font-body text-body-lg text-on-surface-variant">
        O link pode estar desatualizado ou a peça saiu do catálogo. Busque pelo
        nome ou código, ou peça para a loja localizar.
      </p>
      <div className="flex flex-wrap justify-center gap-gutter-md">
        <Link
          href="/"
          className="font-label text-label-lg text-primary hover:underline"
        >
          Voltar ao catálogo
        </Link>
        <Link
          href="/nao-achou"
          className="font-label text-label-lg text-primary hover:underline"
        >
          Pedir para a loja localizar
        </Link>
      </div>
    </div>
  );
}
