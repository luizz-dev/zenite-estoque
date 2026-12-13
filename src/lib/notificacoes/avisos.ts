// Somente servidor (usa o banco). Não importe este arquivo em componentes de tela.
import { prisma } from "@/lib/db";
import { TITULO_AVISO_DADOS_FISCAIS, DESCRICAO_AVISO_DADOS_FISCAIS } from "@/lib/notificacoes/notificacoes";

// Garante que o usuário que ainda não configurou os dados fiscais tenha UM aviso na
// Central de Alertas. Não repete: se o aviso já existe (lido ou não), não cria outro.
// Quando os dados fiscais são salvos, o app esconde o aviso sozinho.
export async function garantirAvisoDadosFiscais(usuarioId: string): Promise<void> {
  const empresa = await prisma.empresa.findUnique({ where: { usuarioId }, select: { configurada: true } });
  if (empresa?.configurada) return;

  const jaExiste = await prisma.notificacao.findFirst({
    where: { usuarioId, titulo: TITULO_AVISO_DADOS_FISCAIS },
    select: { id: true },
  });
  if (jaExiste) return;

  await prisma.notificacao.create({
    data: { usuarioId, tipo: "fiscal", titulo: TITULO_AVISO_DADOS_FISCAIS, descricao: DESCRICAO_AVISO_DADOS_FISCAIS, prioridade: "alta" },
  });
}