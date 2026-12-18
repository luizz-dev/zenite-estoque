"use client";

import { Eye, EyeOff } from "lucide-react";
import React from "react";
import Image from "next/image";
import { C } from "@/lib/constants";
import logoBranco from "@/img/logo_principal_branco_zenite.png";

// CSS responsivo das telas de login/cadastro (celular: até 768px)
const CSS_AUTH = `
@media (max-width: 768px) {
  .zn-auth-card { width: 100% !important; flex-direction: column !important; }
  .zn-auth-orange { flex: none !important; padding: 18px !important; min-height: 0 !important; }
  .zn-auth-logo { width: 110px !important; height: auto !important; }
  .zn-auth-form { flex: none !important; padding: 24px 20px !important; }
  .zn-auth-wrap { padding: 16px 12px !important; }
}
`;

// 1. Fundo da tela (Sem a malha de pontos)
export function AuthBackground({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="zn-auth-wrap"
      style={{
        minHeight: "100dvh",
        backgroundColor: C.bg, // Mantém a cor escura de fundo padrão
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px 16px",
        position: "relative",
        overflowX: "hidden",
      }}
    >
      <style>{CSS_AUTH}</style>
      {children}
    </div>
  );
}

// 2. Card dividido (Lado laranja com a imagem + Formulário)
export function AuthSplitCard({
  children,
  orangeSide = "left",
}: {
  children: React.ReactNode;
  orangeSide?: "left" | "right";
}) {
  const isLeft = orangeSide === "left";

  const OrangeSideContent = (
    <div
      className="zn-auth-orange"
      style={{
        flex: 1,
        backgroundColor: C.orange,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 32,
        minHeight: 240,
      }}
    >
      <Image
        className="zn-auth-logo"
        src={logoBranco}
        alt="Logo"
        width={250}
        height={250}
        style={{ objectFit: "contain" }}
      />
    </div>
  );

  const FormSideContent = (
    <div
      className="zn-auth-form"
      style={{
        flex: 1.2,
        minWidth: 0,
        backgroundColor: "#0F172A",
        padding: 42,
        paddingLeft: 60,
        paddingRight: 60,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      {children}
    </div>
  );

  return (
    <div
      className="zn-auth-card"
      style={{
        width: "60vw",
        borderRadius: 16,
        overflow: "hidden",
        border: `1px solid ${C.border}`,
        boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.5)",
        display: "flex",
        flexDirection: isLeft ? "row" : "row-reverse",
      }}
    >
      {OrangeSideContent}
      {FormSideContent}
    </div>
  );
}

// 3. Indicador de passos (Stepper)
export function OnboardingStepper({
  atual,
  total,
}: {
  atual: number;
  total: number;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        marginBottom: 24,
      }}
    >
      {Array.from({ length: total }).map((_, i) => {
        const passo = i + 1;
        const ativo = passo === atual;
        return (
          <React.Fragment key={passo}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: "50%",
                backgroundColor: ativo ? C.orange : "rgba(255,255,255,0.1)",
                color: ativo ? C.white : C.textMuted,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              {passo}
            </div>
            {passo < total && (
              <div
                style={{
                  width: 40,
                  height: 2,
                  backgroundColor: "rgba(255,255,255,0.1)",
                }}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}

// 4. Campos de Input reutilizáveis do formulário
export function AuthField({
  label,
  icon,
  type = "text",
  value,
  onChange,
  placeholder,
  onKeyDown,
  inputMode,
  maxLength,
  autoComplete,
  rightElement,
}: {
  label: string;
  icon?: React.ReactNode;
  type?: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  maxLength?: number;
  autoComplete?: string;
  rightElement?: React.ReactNode;
}) {
  const [verSenha, setVerSenha] = React.useState(false);

  // Campo de senha sem olho próprio ganha o olho automaticamente
  const ehSenha = type === "password" && !rightElement;
  const lado = ehSenha ? (
    <button
      type="button"
      onClick={() => setVerSenha((v) => !v)}
      aria-label={verSenha ? "Ocultar senha" : "Mostrar senha"}
      aria-pressed={verSenha}
      style={{ background: "none", border: "none", padding: 4, color: C.textMuted, cursor: "pointer", display: "flex" }}
    >
      {verSenha ? <EyeOff size={16} /> : <Eye size={16} />}
    </button>
  ) : (
    rightElement
  );

  return (
    <div style={{ marginBottom: 16 }}>
      <label
        style={{
          display: "block",
          fontSize: 16,
          color: C.textMuted,
          marginBottom: 6,
          fontWeight: 500,
        }}
      >
        {label}
      </label>
      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
        {icon && (
          <span
            style={{
              position: "absolute",
              left: 12,
              color: C.textMuted,
              display: "flex",
            }}
          >
            {icon}
          </span>
        )}
        <input
          type={ehSenha && verSenha ? "text" : type}
          value={value}
          onChange={onChange}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          inputMode={inputMode}
          maxLength={maxLength}
          autoComplete={autoComplete}
          style={{
            width: "100%",
            backgroundColor: "rgba(255,255,255,0.05)",
            border: `1px solid ${C.border}`,
            borderRadius: 8,
            padding: "10px 12px",
            paddingLeft: icon ? 36 : 12,
            paddingRight: lado ? 40 : 12,
            color: C.white,
            fontSize: 16,
            outline: "none",
          }}
        />
        {lado && (
          <span style={{ position: "absolute", right: 10, display: "flex" }}>
            {lado}
          </span>
        )}
      </div>
    </div>
  );
}