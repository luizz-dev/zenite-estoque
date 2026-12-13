// Destino: src/lib/sessao-token.ts
// Token de sessão ASSINADO (HMAC-SHA256). Usa só a Web Crypto API, que existe tanto no
// servidor (Node) quanto no middleware (Edge) — por isso este arquivo não importa nada.
//
// Formato do token:  <usuarioId>.<expiraEmEpochSeg>.<assinatura base64url>
// Sem o SESSION_SECRET ninguém consegue fabricar um token válido: trocar o id por outro
// usuário (ou esticar a validade) invalida a assinatura.

const enc = new TextEncoder();

function segredo(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error("SESSION_SECRET não configurado: defina no .env uma chave aleatória com pelo menos 32 caracteres.");
  }
  return s;
}

function paraBase64Url(bytes: ArrayBuffer): string {
  let bin = "";
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function deBase64Url(texto: string): ArrayBuffer | null {
  try {
    const b64 = texto.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (texto.length % 4)) % 4);
    const bin = atob(b64);
    const buf = new ArrayBuffer(bin.length);
    const out = new Uint8Array(buf);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return buf;
  } catch {
    return null;
  }
}

async function chave(uso: "sign" | "verify"): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", enc.encode(segredo()), { name: "HMAC", hash: "SHA-256" }, false, [uso]);
}

/** Gera o token que vai no cookie. `duracaoSeg` = quanto tempo a sessão vale. */
export async function assinarSessao(usuarioId: string, duracaoSeg: number): Promise<string> {
  const expira = Math.floor(Date.now() / 1000) + duracaoSeg;
  const corpo = `${usuarioId}.${expira}`;
  const assinatura = await crypto.subtle.sign("HMAC", await chave("sign"), enc.encode(`v1.${corpo}`));
  return `${corpo}.${paraBase64Url(assinatura)}`;
}

/** Devolve o id do usuário se o token for autêntico e não tiver expirado; senão, null. */
export async function verificarSessao(token: string | undefined | null): Promise<string | null> {
  if (!token) return null;
  try {
    const partes = token.split(".");
    if (partes.length !== 3) return null;
    const [usuarioId, expiraTxt, assinaturaTxt] = partes;
    if (!usuarioId || !/^\d+$/.test(expiraTxt)) return null;
    if (Number(expiraTxt) < Math.floor(Date.now() / 1000)) return null;

    const assinatura = deBase64Url(assinaturaTxt);
    if (!assinatura) return null;
    // subtle.verify compara em tempo constante (não vaza a assinatura por tempo de resposta).
    const ok = await crypto.subtle.verify("HMAC", await chave("verify"), assinatura, enc.encode(`v1.${usuarioId}.${expiraTxt}`));
    return ok ? usuarioId : null;
  } catch {
    return null;
  }
}