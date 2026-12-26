"use client";

import { useState } from "react";
import { X, Check, AlertTriangle, CreditCard } from "lucide-react";
import { C, PLANOS_ASSINATURA, infoPlano, type PeriodoPlano } from "@/lib/constants";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { SeletorPlano } from "@/components/perfil/SeletorPlano";
import { BtnPrimary, BtnGhost, BtnIcon } from "@/components/ui/Button";
import { ModalCentralizado } from "@/components/ui/ModalCentralizado";
import { useApp } from "@/context/AppContext";
import { useUsoPlano } from "@/lib/planos/useUsoPlano";
import { LIMITES } from "@/lib/planos/limites";

export function ModalAssinatura({ onClose, modoInicial = "plano" }: { onClose: () => void; modoInicial?: "plano" | "cancelar" }) {
  const { assinatura, trocarPlano, cancelarAssinatura, reativarAssinatura } = useApp();
  const { uso } = useUsoPlano();
  const atual = infoPlano(assinatura?.plano);
  const [confirmandoCancelamento, setConfirmandoCancelamento] = useState(modoInicial === "cancelar");
  const [tier, setTier] = useState<string>(atual.tier);
  const [periodo, setPeriodo] = useState<PeriodoPlano>(atual.periodo);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  // Produtos arquivados automaticamente pela troca (mostra a tela de resultado).
  const [arquivados, setArquivados] = useState<string[] | null>(null);

  const planoSelecionado = PLANOS_ASSINATURA.find((p) => p.tier === tier && p.periodo === periodo)!;
  const mudou = planoSelecionado.v !== atual.v;

  // Aviso antes de confirmar: quantos produtos serão arquivados no plano escolhido.
  const produtosAtivos = uso?.produtos.usado ?? 0;
  const limiteEscolhido = LIMITES[planoSelecionado.tier].produtos;
  const vaiArquivar = mudou && produtosAtivos > limiteEscolhido ? produtosAtivos - limiteEscolhido : 0;

  const trocarDePlano = async () => {
    setErro(""); setSalvando(true);
    const r = await trocarPlano(planoSelecionado.v);
    setSalvando(false);
    if (!r.ok) return setErro(r.erro || "Erro ao trocar de plano.");
    if (r.arquivados && r.arquivados.length > 0) setArquivados(r.arquivados);
    else onClose();
  };

  const confirmarCancelamento = async () => {
    setErro(""); setSalvando(true);
    const r = await cancelarAssinatura();
    setSalvando(false);
    if (!r.ok) setErro(r.erro || "Erro ao cancelar a assinatura.");
    else window.location.assign("/assinatura"); // recarrega: o servidor passa a bloquear o acesso
  };

  const reativar = async () => {
    setErro(""); setSalvando(true);
    const r = await reativarAssinatura();
    setSalvando(false);
    if (!r.ok) setErro(r.erro || "Erro ao reativar a assinatura.");
    else onClose();
  };

  // Resultado da troca: avisa quais produtos foram arquivados.
  if (arquivados) {
    const amostra = arquivados.slice(0, 8).join(", ") + (arquivados.length > 8 ? ` e mais ${arquivados.length - 8}` : "");
    return (
      <ModalCentralizado onClose={onClose} maxWidth={460}>
        <Card>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: "rgba(255,169,77,0.12)", border: "1px solid rgba(255,169,77,0.3)", display: "flex", alignItems: "center", justifyContent: "center", color: C.amber, marginBottom: 16 }}>
            <AlertTriangle size={22} />
          </div>
          <h3 style={{ color: C.white, fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Plano alterado: {planoSelecionado.l}</h3>
          <p style={{ color: C.textSec, fontSize: 14, lineHeight: 1.6, margin: "0 0 10px" }}>
            O plano {planoSelecionado.nome} permite até {limiteEscolhido} produtos ativos. Para ficar dentro do limite, arquivamos <strong style={{ color: C.white }}>{arquivados.length} produto(s)</strong> com menos movimentação:
          </p>
          <p style={{ color: C.white, fontSize: 14, lineHeight: 1.6, margin: "0 0 10px", wordBreak: "break-word" }}>{amostra}</p>
          <p style={{ color: C.textMuted, fontSize: 13.5, lineHeight: 1.6, margin: "0 0 20px" }}>
            Nada foi apagado. Você pode desarquivá-los em Estoque quando houver espaço no plano ou ao voltar para o Zênite.
          </p>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <BtnPrimary onClick={onClose}>Entendi</BtnPrimary>
          </div>
        </Card>
      </ModalCentralizado>
    );
  }

  if (confirmandoCancelamento) {
    return (
      <ModalCentralizado onClose={onClose} maxWidth={420}>
        <Card>
          <div style={{ width: 52, height: 52, borderRadius: 14, background: "rgba(248,113,113,0.12)", border: "1px solid rgba(248,113,113,0.25)", display: "flex", alignItems: "center", justifyContent: "center", color: C.red, marginBottom: 16 }}>
            <AlertTriangle size={22} />
          </div>
          <h3 style={{ color: C.white, fontSize: 16, fontWeight: 700, margin: "0 0 8px" }}>Cancelar assinatura?</h3>
          <p style={{ color: C.textSec, fontSize: 13, lineHeight: 1.6, margin: "0 0 20px" }}>
            Você perde o acesso ao Zênite imediatamente. Seus dados continuam salvos: ao entrar de novo, é só escolher um plano e pagar para voltar de onde parou.
          </p>
          {erro && <p style={{ color: C.red, fontSize: 12.5, margin: "0 0 14px" }}>{erro}</p>}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, flexWrap: "wrap" }}>
            <BtnGhost onClick={() => setConfirmandoCancelamento(false)}>Voltar</BtnGhost>
            <BtnPrimary style={{ background: C.red, boxShadow: "0 4px 16px rgba(248,113,113,0.28)" }} onClick={confirmarCancelamento} disabled={salvando}>
              {salvando ? "Cancelando..." : "Confirmar Cancelamento"}
            </BtnPrimary>
          </div>
        </Card>
      </ModalCentralizado>
    );
  }

  return (
    <ModalCentralizado onClose={onClose} maxWidth={540}>
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <h3 style={{ color: C.white, fontSize: 16, fontWeight: 700, margin: 0 }}>Sua Assinatura</h3>
          <BtnIcon onClick={onClose}><X size={16} /></BtnIcon>
        </div>
        <p style={{ color: C.textMuted, fontSize: 12.5, margin: "0 0 18px" }}>
          Plano atual: <strong style={{ color: C.white }}>{atual.l}</strong>{" "}
          {assinatura?.status === "cancelada" ? <Badge tone="red">Cancelada</Badge> : <Badge tone="green">Ativa</Badge>}
        </p>

        <div style={{ marginBottom: 16 }}>
          <SeletorPlano tier={tier} periodo={periodo} onTier={setTier} onPeriodo={setPeriodo} planoAtual={atual.v} />
        </div>

        {vaiArquivar > 0 && (
          <div style={{ borderRadius: 10, border: "1px solid rgba(255,169,77,0.3)", background: "rgba(255,169,77,0.08)", padding: "10px 14px", display: "flex", gap: 10, marginBottom: 16 }}>
            <AlertTriangle size={16} style={{ color: C.amber, flexShrink: 0, marginTop: 2 }} />
            <p style={{ color: C.amber, fontSize: 13.5, lineHeight: 1.5, margin: 0 }}>
              Você tem {produtosAtivos} produtos ativos e o {planoSelecionado.nome} permite até {limiteEscolhido}. Ao confirmar, arquivamos automaticamente os {vaiArquivar} produtos com menos movimentação. Nada é apagado: você pode desarquivá-los depois.
            </p>
          </div>
        )}

        <div style={{ borderRadius: 10, border: `1px solid ${C.border}`, background: C.cardInner, padding: "10px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
          <span style={{ color: C.textMuted, display: "flex" }}><CreditCard size={14} /></span>
          <p style={{ color: C.textMuted, fontSize: 11.5, margin: 0 }}>Cobrança simulada neste protótipo — nenhum pagamento real é processado.</p>
        </div>

        {erro && <p style={{ color: C.red, fontSize: 12.5, margin: "0 0 14px" }}>{erro}</p>}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", borderTop: `1px solid ${C.border}`, paddingTop: 16 }}>
          {assinatura?.status === "cancelada" ? (
            <BtnGhost onClick={reativar} disabled={salvando}>{salvando ? "Reativando..." : "Reativar assinatura"}</BtnGhost>
          ) : (
            <BtnGhost style={{ color: C.red }} onClick={() => setConfirmandoCancelamento(true)}>Cancelar assinatura</BtnGhost>
          )}
          <BtnPrimary icon={<Check size={15} />} onClick={trocarDePlano} disabled={salvando || !mudou}>
            {salvando ? "Salvando..." : mudou ? `Confirmar ${planoSelecionado.l}` : "Confirmar Plano"}
          </BtnPrimary>
        </div>
      </Card>
    </ModalCentralizado>
  );
}