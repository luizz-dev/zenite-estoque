// Destino: src/app/termos/page.tsx
import Link from "next/link";
import { PaginaLegal, H2, P, UL } from "@/components/legal/PaginaLegal";
import { EMAIL_PRIVACIDADE } from "@/lib/legal/termos";

export const metadata = { title: "Termos de Uso — Zênite" };

export default function TermosPage() {
  return (
    <PaginaLegal titulo="Termos de Uso">
      <P>Estes Termos regulam o uso do Zênite Gestão (&quot;Zênite&quot;), plataforma online de controle de estoque, emissão de NF-e e relatórios para microempreendedores individuais (MEI) e microempresas. Ao criar uma conta ou usar o sistema, você declara que leu e concorda com estas regras e com a <Link href="/privacidade" style={{ color: "#5CC8E8" }}>Política de Privacidade</Link>.</P>

      <H2>1. O que o Zênite oferece</H2>
      <UL>
        <li>Cadastro de produtos com variações (tamanho e cor) e controle de estoque.</li>
        <li>Registro de vendas e movimentações, contas fixas e eventuais, e indicadores como o Lucro do Mês.</li>
        <li>Emissão de NF-e por meio de integração com a SEFAZ, conforme os dados fiscais e o certificado digital que você configurar.</li>
      </UL>

      <H2>2. Sua conta</H2>
      <P>Você deve fornecer dados verdadeiros e mantê-los atualizados, guardar sua senha com cuidado e confirmar seu e-mail. Você é responsável pelas atividades feitas na sua conta. Avise-nos imediatamente se suspeitar de uso indevido.</P>

      <H2>3. Responsabilidade fiscal</H2>
      <P>As informações lançadas nas notas fiscais (produtos, NCM, CFOP, valores, destinatário, regime tributário) são de responsabilidade do usuário. O Zênite é uma ferramenta de apoio e não substitui um contador. A autorização de uma NF-e depende da SEFAZ; indisponibilidades, rejeições e prazos fora do nosso controle podem ocorrer. Notas pendentes são consultadas novamente de forma automática, mas o usuário deve acompanhar a situação no Histórico.</P>

      <H2>4. Planos, pagamento e cancelamento</H2>
      <UL>
        <li>O acesso depende de uma assinatura ativa (planos Lite e Zênite, mensais ou anuais), com os valores informados na contratação.</li>
        <li>Ao cancelar, sua conta e seus dados <strong>não são apagados</strong>, mas o acesso fica bloqueado até uma nova contratação.</li>
        <li>Alterações de preço serão informadas com antecedência razoável.</li>
      </UL>

      <H2>5. Uso adequado</H2>
      <P>É proibido usar o Zênite para fraude, emissão de notas sem operação real, tentativa de acessar dados de outros usuários, engenharia reversa, sobrecarga dos servidores ou qualquer atividade ilegal. Podemos suspender contas que violem estas regras.</P>

      <H2>6. Disponibilidade</H2>
      <P>Trabalhamos para manter o serviço disponível, mas ele pode ficar indisponível por manutenção, falhas de terceiros (internet, provedores, SEFAZ) ou casos fortuitos. Recomendamos exportar e guardar seus XMLs e documentos fiscais.</P>

      <H2>7. Propriedade intelectual</H2>
      <P>O sistema, a marca e o layout do Zênite pertencem aos seus desenvolvedores. Os dados que você cadastra continuam sendo seus.</P>

      <H2>8. Limitação de responsabilidade</H2>
      <P>Na medida permitida pela lei, o Zênite não responde por prejuízos decorrentes de dados incorretos informados pelo usuário, de rejeições ou atrasos da SEFAZ, de indisponibilidade de terceiros ou de uso do sistema em desacordo com estes Termos.</P>

      <H2>9. Alterações destes Termos</H2>
      <P>Podemos atualizar estes Termos. Quando houver mudança relevante, você será convidado a aceitar a nova versão ao entrar no sistema.</P>

      <H2>10. Contato e foro</H2>
      <P>Dúvidas: <strong>{EMAIL_PRIVACIDADE}</strong>. Estes Termos seguem as leis brasileiras; fica eleito o foro do domicílio do usuário para dirimir controvérsias, quando se tratar de relação de consumo.</P>
    </PaginaLegal>
  );
}