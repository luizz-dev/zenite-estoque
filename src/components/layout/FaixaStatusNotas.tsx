"use client";

// Destino: src/components/layout/FaixaStatusNotas.tsx
// O aviso do emissor/SEFAZ só faz sentido onde se emite nota fiscal:
//  - /estoque   (Visualização do Estoque: emitir nota dos produtos)
//  - /historico (vendas sem nota: "Emitir NF-e")
// No computador aparece como faixa no topo; no celular, como popup que o usuário pode fechar.
import { usePathname } from "next/navigation";
import { FaixaStatus, AvisoEmissorPopup } from "@/components/layout/StatusConexao";

const ROTAS_COM_EMISSAO = ["/estoque", "/historico"];

export function FaixaStatusNotas() {
  const pathname = usePathname();
  if (!ROTAS_COM_EMISSAO.includes(pathname)) return null;
  return (
    <>
      <div className="zn-desktop-only">
        <FaixaStatus />
      </div>
      <div className="zn-mobile-only">
        <AvisoEmissorPopup />
      </div>
    </>
  );
}