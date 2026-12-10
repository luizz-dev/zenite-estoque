// Destino: src/lib/email/enviar.ts
// Envio de e-mails pelo Resend (API HTTP — não precisa instalar pacote).
// Variáveis: RESEND_API_KEY (chave) e EMAIL_FROM (ex.: "Zênite <no-reply@seudominio.com.br>").
// Sem domínio verificado, o Resend só entrega no e-mail da sua própria conta Resend e o
// remetente precisa ser "onboarding@resend.dev" (usado aqui quando EMAIL_FROM não existe).

const escapar = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Endereço público do app (para montar links dos e-mails). */
export function urlBase(req: Request): string {
  return process.env.APP_URL?.replace(/\/$/, "") || new URL(req.url).origin;
}

export function modeloEmail(opts: { titulo: string; paragrafos: string[]; botao: string; link: string; rodape: string }): string {
  const { titulo, paragrafos, botao, link, rodape } = opts;
  return `<!doctype html><html><body style="margin:0;background:#0A1628;padding:24px;font-family:Arial,Helvetica,sans-serif;">
  <div style="max-width:520px;margin:0 auto;background:#1B263B;border-radius:14px;padding:32px;color:#E6ECF8;">
    <p style="margin:0 0 4px;font-size:13px;letter-spacing:.12em;color:#A99AF5;font-weight:700;">ZÊNITE</p>
    <h1 style="margin:0 0 16px;font-size:22px;color:#FFFFFF;">${escapar(titulo)}</h1>
    ${paragrafos.map((p) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55;color:#C7D2E8;">${escapar(p)}</p>`).join("")}
    <p style="margin:22px 0;"><a href="${escapar(link)}" style="background:#4837E8;color:#FFFFFF;text-decoration:none;padding:12px 22px;border-radius:9px;font-weight:700;font-size:15px;display:inline-block;">${escapar(botao)}</a></p>
    <p style="margin:0 0 6px;font-size:12.5px;color:#8C9CC1;">Se o botão não funcionar, copie e cole este endereço no navegador:</p>
    <p style="margin:0 0 18px;font-size:12.5px;word-break:break-all;color:#5FD3EC;">${escapar(link)}</p>
    <p style="margin:0;font-size:12.5px;color:#8C9CC1;">${escapar(rodape)}</p>
  </div></body></html>`;
}

/** Envia o e-mail. Devolve true se o Resend aceitou. Nunca lança erro. */
export async function enviarEmail(opts: { para: string; assunto: string; html: string; texto: string }): Promise<boolean> {
  const chave = process.env.RESEND_API_KEY;
  if (!chave) {
    console.warn("[email] RESEND_API_KEY não configurada: e-mail NÃO enviado.");
    return false;
  }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${chave}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || "Zênite <onboarding@resend.dev>",
        to: [opts.para],
        subject: opts.assunto,
        html: opts.html,
        text: opts.texto,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) {
      console.error("[email] Resend recusou:", r.status, (await r.text()).slice(0, 300));
      return false;
    }
    return true;
  } catch (e) {
    console.error("[email] falha ao chamar o Resend:", e instanceof Error ? e.message : e);
    return false;
  }
}

/** Em desenvolvimento, mostra o link no terminal (útil quando o Resend ainda não entrega). */
export function logLinkDev(rotulo: string, link: string) {
  if (process.env.NODE_ENV !== "production") console.log(`\n[email-dev] ${rotulo}:\n${link}\n`);
}