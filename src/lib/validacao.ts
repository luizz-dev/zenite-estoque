// Destino: src/lib/validacao.ts
// Ajudantes de validação (zod) compartilhados pelas rotas de autenticação.
import { z } from "zod";

/** String obrigatória com mensagem única para "faltou" e "tipo errado". */
export const texto = (msg: string) => z.string({ required_error: msg, invalid_type_error: msg });

export const emailSchema = texto("Informe o e-mail.")
  .trim()
  .toLowerCase()
  .min(1, "Informe o e-mail.")
  .max(200, "E-mail muito longo.")
  .email("Informe um e-mail válido.");

/** Senha NOVA (cadastro e redefinição). O bcrypt só lê os primeiros 72 bytes, por isso o teto. */
export const senhaNovaSchema = texto("Informe a senha.")
  .min(8, "A senha precisa ter pelo menos 8 caracteres.")
  .refine((s) => Buffer.byteLength(s, "utf8") <= 72, "A senha é longa demais (máximo de 72 caracteres).");

/** Texto que, sem máscara, tem entre min e max dígitos (aceita "(11) 99999-9999", "12.345.678/0001-90"...). */
export const comDigitos = (msg: string, validos: number[]) =>
  texto(msg).trim().refine((s) => validos.includes(s.replace(/\D/g, "").length), msg);

/** Lê o corpo JSON; null se estiver malformado. */
export async function lerJson(req: Request): Promise<unknown | null> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

/** Primeira mensagem de erro do zod, pronta para mostrar ao usuário. */
export function primeiroErro(erro: z.ZodError): string {
  return erro.issues[0]?.message ?? "Dados inválidos.";
}