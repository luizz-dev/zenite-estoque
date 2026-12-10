// Destino: src/lib/email/verificacao.ts
import { criarToken } from "@/lib/email/tokens";
import { enviarEmail, modeloEmail, logLinkDev } from "@/lib/email/enviar";

/** Cria o token e envia o e-mail de confirmação. "limite" = pediu demais; "falha" = Resend não enviou. */
export async function enviarEmailVerificacao(
  baseUrl: string,
  usuario: { id: string; nome: string; email: string }
): Promise<"enviado" | "limite" | "falha"> {
  const token = await criarToken(usuario.id, "verificacao");
  if (!token) return "limite";

  const link = `${baseUrl}/verificar-email?token=${token}`;
  logLinkDev(`Confirmar e-mail de ${usuario.email}`, link);

  const primeiroNome = usuario.nome.trim().split(/\s+/)[0] || "";
  const ok = await enviarEmail({
    para: usuario.email,
    assunto: "Confirme seu e-mail no Zênite",
    html: modeloEmail({
      titulo: "Confirme seu e-mail",
      paragrafos: [
        `Olá${primeiroNome ? `, ${primeiroNome}` : ""}! Falta só confirmar que este e-mail é seu para liberar a emissão de notas fiscais no Zênite.`,
        "O link vale por 24 horas.",
      ],
      botao: "Confirmar meu e-mail",
      link,
      rodape: "Se você não criou uma conta no Zênite, ignore esta mensagem.",
    }),
    texto: `Confirme seu e-mail no Zênite: ${link} (vale por 24 horas). Se você não criou a conta, ignore.`,
  });
  return ok ? "enviado" : "falha";
}