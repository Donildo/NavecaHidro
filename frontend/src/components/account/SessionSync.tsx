"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

/**
 * Quando muda quem está vendo (login, logout, seletor de preço), descarta as respostas
 * guardadas no navegador (carrinho, comparador, sugestões): o preço depende do perfil.
 */
export function SessionSync({ id }: { id: string }) {
  const qc = useQueryClient();
  const last = useRef(id);
  useEffect(() => {
    if (last.current === id) return;
    last.current = id;
    void qc.invalidateQueries();
  }, [id, qc]);
  return null;
}
