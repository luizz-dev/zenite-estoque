"use client";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Upload, Check, AlertTriangle, Monitor } from "lucide-react";
import { C } from "@/lib/constants";
import { UFS } from "@/lib/constants";
import { Card } from "@/components/ui/Card";
import { Input, Select, FieldLabel } from "@/components/ui/Input";
import { BtnPrimary, BtnGhost } from "@/components/ui/Button";
import { Topbar } from "@/components/layout/Topbar";
import { useApp } from "@/context/AppContext";
import { mascararCnpj, mascararCep, somenteDigitos } from "@/lib/fiscal/documento";
import { ContadorDigitos } from "@/components/ui/ContadorDigitos";

const REGIMES_TRIBUTARIOS = ["MEI — Simples Nacional", "Simples Nacional — ME", "Lucro Presumido", "Lucro Real"];

function DadosFiscaisForm() {
  const { empresa, salvarDadosFiscais } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const veioDaEmissaoNfe = params.get("motivo") === "nfe";

  const [razaoSocial, setRazaoSocial] = useState(empresa?.razaoSocial || "");
  const [ie, setIe] = useState(empresa?.ie || "");
  const [cnpj, setCnpj] = useState(mascararCnpj(empresa?.cnpj || ""));
  const [certificado, setCertificado] = useState<File | null>(null);
  const [senhaCert, setSenhaCert] = useState("");
  const [regime, setRegime] = useState(empresa?.regime || REGIMES_TRIBUTARIOS[0]);
  const [cep, setCep] = useState(mascararCep(empresa?.cep || ""));
  const [ibge, setIbge] = useState<{ codigo: string; municipio: string; uf: string } | null>(null);
  const [rua, setRua] = useState(empresa?.rua || "");
  const [numero, setNumero] = useState(empresa?.numero || "");
  const [bairro, setBairro] = useState(empresa?.bairro || "");
  const [cidade, setCidade] = useState(empresa?.cidade || "");
  const [uf, setUf] = useState(empresa?.uf || "");
  const [cMunicipio, setCMunicipio] = useState(empresa?.cMunicipio || "");
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  // Consulta o endereço pelo ViaCEP e usa o código IBGE retornado pelo serviço.
  const buscarIbge = async () => {
    const limpo = cep.replace(/\D/g, "");
    if (limpo.length !== 8) return;

    try {
      const base = process.env.NEXT_PUBLIC_VIACEP_URL || "https://viacep.com.br/ws";
      const res = await fetch(`${base}/${limpo}/json/`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      if (data.erro) throw new Error();

      setRua(data.logradouro || "");
      setBairro(data.bairro || "");
      setCidade(data.localidade || "");
      setUf(data.uf || "");
      setCMunicipio(data.ibge || "");
      setIbge({ codigo: data.ibge || "", municipio: data.localidade || "", uf: data.uf || "" });
    } catch {
      setErro("Não foi possível consultar este CEP.");
    }
  };

  const salvar = async () => {
    if (!razaoSocial.trim() || !cnpj.replace(/\D/g, "") || !ie.trim()) return setErro("Preencha Razão Social, CNPJ e Inscrição Estadual.");
    if (somenteDigitos(cnpj).length !== 14) return setErro("O CNPJ precisa ter exatamente 14 dígitos.");
    // A exigência do certificado A1 (.pfx) fica comentada abaixo para
    // facilitar testes — reative removendo o comentário em produção.
    // if (!certificado) return setErro("Envie o Certificado Digital A1 (.pfx).");
    if (!cep.trim() || !rua.trim() || !cidade.trim()) return setErro("Preencha o endereço fiscal completo.");
    if (somenteDigitos(cep).length !== 8) return setErro("O CEP precisa ter exatamente 8 dígitos.");
    setErro("");
    setSalvando(true);
    const resultado = await salvarDadosFiscais({
      razaoSocial, cnpj, ie, regime, uf, cep: somenteDigitos(cep), rua, numero, bairro, cidade, cMunicipio,
      certificadoNome: certificado?.name || "",
    });
    setSalvando(false);
    if (!resultado.ok) return setErro(resultado.erro || "Erro ao salvar.");
    router.push(veioDaEmissaoNfe ? "/estoque" : "/perfil");
  };

  return (
    <div>
      <Topbar titulo="Dados Fiscais" sub="Perfil › Dados Fiscais para NF-e" />

      {/* Celular: tela disponível só no computador (certificado digital e dados fiscais) */}
      <div className="zn-mobile-only" style={{ maxWidth: 640 }}>
        <Card>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 12, padding: "10px 0" }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: "rgba(72,55,232,0.15)", display: "flex", alignItems: "center", justifyContent: "center", color: C.purpleText }}>
              <Monitor size={24} />
            </div>
            <h3 style={{ color: C.white, fontSize: 17, fontWeight: 700, margin: 0 }}>Disponível no computador</h3>
            <p style={{ color: C.textSec, fontSize: 14.5, lineHeight: 1.6, margin: 0 }}>
              Por segurança, os dados fiscais e o certificado digital só podem ser configurados pelo computador. Abra o Zênite em um computador para continuar.
            </p>
            <BtnGhost onClick={() => router.push(veioDaEmissaoNfe ? "/estoque" : "/perfil")}>Voltar</BtnGhost>
          </div>
        </Card>
      </div>

      <div className="zn-desktop-only" style={{ maxWidth: 640 }}>
        {veioDaEmissaoNfe && (
          <div style={{ borderRadius: 12, border: "1px solid rgba(255,169,77,0.3)", background: "rgba(255,169,77,0.08)", padding: "12px 16px", marginBottom: 16, display: "flex", alignItems: "center", gap: 10 }}>
            <AlertTriangle size={16} style={{ color: C.amber, flexShrink: 0 }} />
            <p style={{ color: C.amber, fontSize: 14.5, margin: 0 }}>Você precisa configurar os dados fiscais antes de emitir a primeira nota. Assim que salvar, você volta direto para o Estoque.</p>
          </div>
        )}

        <Card>
          <div className="zn-grid-3" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 14, alignItems: "start" }}>
            <div><FieldLabel>Razão Social</FieldLabel><Input value={razaoSocial} onChange={(e) => setRazaoSocial(e.target.value)} placeholder="Ex: Minha Empresa LTDA" /></div>
            <div>
              <FieldLabel>CNPJ</FieldLabel>
              <Input value={cnpj} inputMode="numeric" onChange={(e) => setCnpj(mascararCnpj(e.target.value))} placeholder="00.000.000/0001-00" />
              <ContadorDigitos atual={somenteDigitos(cnpj).length} total={14} />
            </div>
            <div><FieldLabel>Inscrição Estadual</FieldLabel><Input value={ie} onChange={(e) => setIe(e.target.value)} placeholder="000.000.000.000" /></div>
          </div>

          <div style={{ marginBottom: 14 }}>
            <FieldLabel>Certificado Digital A1 (.pfx)</FieldLabel>
            <label style={{ display: "flex", alignItems: "center", gap: 10, border: `1px dashed ${C.border}`, borderRadius: 10, padding: "12px 14px", cursor: "pointer", background: "rgba(255,255,255,0.02)" }}>
              <Upload size={16} style={{ color: C.cyanText, flexShrink: 0 }} />
              <span style={{ color: certificado ? C.white : C.textMuted, fontSize: 14.5, minWidth: 0, overflowWrap: "anywhere" }}>{certificado ? certificado.name : "Clique para selecionar o arquivo .pfx"}</span>
              <input type="file" accept=".pfx" onChange={(e) => setCertificado(e.target.files?.[0] || null)} style={{ display: "none" }} />
            </label>
          </div>
          <div style={{ marginBottom: 18 }}>
            <FieldLabel>Senha do Certificado</FieldLabel>
            <Input type="password" value={senhaCert} onChange={(e) => setSenhaCert(e.target.value)} placeholder="Senha do arquivo .pfx" />
          </div>

          <div style={{ marginBottom: 18 }}>
            <FieldLabel>Regime Tributário</FieldLabel>
            <Select value={regime} onChange={(e) => setRegime(e.target.value)}>{REGIMES_TRIBUTARIOS.map((r) => <option key={r} value={r}>{r}</option>)}</Select>
          </div>

          <FieldLabel>Endereço Fiscal (com consulta IBGE)</FieldLabel>
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, marginBottom: 12 }}>
            <Input value={cep} inputMode="numeric" onChange={(e) => setCep(mascararCep(e.target.value))} onBlur={buscarIbge} placeholder="CEP — Ex: 01310-100" />
            <BtnGhost onClick={buscarIbge}>Buscar</BtnGhost>
          </div>
          <div style={{ marginTop: -8, marginBottom: 10 }}><ContadorDigitos atual={somenteDigitos(cep).length} total={8} alinhar="left" /></div>
          {ibge && (
            <div style={{ borderRadius: 10, border: "1px solid rgba(0,180,216,0.22)", background: "rgba(0,180,216,0.06)", padding: "9px 12px", marginBottom: 12, display: "flex", alignItems: "center", gap: 8, color: C.cyanText, fontSize: 14.5 }}>
              <Check size={16} style={{ flexShrink: 0 }} /> Código IBGE {ibge.codigo} — {ibge.municipio}/{ibge.uf}
            </div>
          )}
          <div className="zn-grid-2" style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 10, marginBottom: 10 }}>
            <Input value={rua} onChange={(e) => setRua(e.target.value)} placeholder="Rua / Avenida" />
            <Input value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="Número" />
          </div>
          <div className="zn-grid-3" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 80px", gap: 10, marginBottom: 18 }}>
            <Input value={bairro} onChange={(e) => setBairro(e.target.value)} placeholder="Bairro" />
            <Input value={cidade} onChange={(e) => setCidade(e.target.value)} placeholder="Cidade" />
            <Select value={uf} onChange={(e) => setUf(e.target.value)}>{UFS.map((u) => <option key={u} value={u}>{u}</option>)}</Select>
          </div>

          {erro && (
            <div style={{ borderRadius: 10, border: "1px solid rgba(248,113,113,0.3)", background: "rgba(248,113,113,0.08)", padding: "9px 12px", marginBottom: 16, color: C.red, fontSize: 14.5, display: "flex", alignItems: "center", gap: 6 }}>
              <AlertTriangle size={16} style={{ flexShrink: 0 }} /> {erro}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
            <BtnGhost onClick={() => router.push("/perfil")}>Cancelar</BtnGhost>
            <BtnPrimary onClick={salvar} disabled={salvando} icon={<Check size={16} />}>{salvando ? "Salvando..." : "Salvar Dados Fiscais"}</BtnPrimary>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function DadosFiscaisPage() {
  return (
    <Suspense fallback={null}>
      <DadosFiscaisForm />
    </Suspense>
  );
}