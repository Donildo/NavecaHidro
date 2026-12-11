import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";

export default function LojaLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-primary focus:px-3 focus:py-2 focus:text-on-primary"
      >
        Pular para o conteúdo
      </a>
      <Header />
      <main id="conteudo" className="mx-auto w-full max-w-[1440px] flex-1 px-page-margin py-section">
        {children}
      </main>
      <Footer />
    </>
  );
}
