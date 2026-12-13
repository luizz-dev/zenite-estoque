// Destino: src/app/privacidade/page.tsx
import Link from "next/link";
import { PaginaLegal, H2, P, UL } from "@/components/legal/PaginaLegal";
import { EMAIL_PRIVACIDADE } from "@/lib/legal/termos";

export const metadata = { title: "Política de Privacidade — Zênite" };

export default function PrivacidadePage() {
  return (
    <PaginaLegal titulo="Política de Privacidade">
      <P>Esta Política explica como o Zênite Gestão trata seus dados pessoais, em conformidade com a Lei Geral de Proteção de Dados (LGPD — Lei 13.709/2018). Veja também os <Link href="/termos" style={{ color: "#5CC8E8" }}>Termos de Uso</Link>.</P>

      <H2>1. Quem é o controlador</H2>
      <P>O controlador dos dados é o Zênite Gestão. Canal de privacidade: <strong>{EMAIL_PRIVACIDADE}</strong>.</P>

      <H2>2. Quais dados coletamos</H2>
      <UL>
        <li><strong>Cadastro:</strong> nome, e-mail, celular, CPF ou CNPJ, CEP e endereço, e a senha (guardada apenas como hash, nunca em texto).</li>
        <li><strong>Login com Google:</strong> nome e e-mail da sua conta Google (não recebemos sua senha do Google).</li>
        <li><strong>Dados fiscais da empresa:</strong> razão social, CNPJ, inscrição estadual, endereço fiscal e dados do certificado digital quando você os configura.</li>
        <li><strong>Dados de operação:</strong> produtos, estoque, vendas, notas fiscais (inclusive dados de destinatários) e contas cadastradas.</li>
        <li><strong>Dados técnicos:</strong> cookie de sessão, necessário para manter você logado.</li>
      </UL>

      <H2>3. Para que usamos</H2>
      <UL>
        <li>Executar o serviço contratado: estoque, emissão de NF-e, relatórios e avisos.</li>
        <li>Cumprir obrigações legais e fiscais.</li>
        <li>Enviar e-mails de segurança e de conta (confirmação de e-mail e redefinição de senha).</li>
        <li>Proteger a conta e prevenir fraudes.</li>
      </UL>
      <P>Não vendemos seus dados nem os usamos para publicidade de terceiros.</P>

      <H2>4. Com quem compartilhamos</H2>
      <P>Apenas com operadores e órgãos necessários ao serviço:</P>
      <UL>
        <li><strong>SEFAZ:</strong> dados da nota fiscal, para a autorização da NF-e.</li>
        <li><strong>Provedor de banco de dados e hospedagem</strong> (infraestrutura em nuvem), onde os dados ficam armazenados.</li>
        <li><strong>Provedor de e-mail</strong> (envio de mensagens de conta) e <strong>Google</strong> (login), quando usados.</li>
        <li><strong>Serviços de consulta</strong> como ViaCEP e BrasilAPI (CEP e NCM), que recebem apenas o CEP ou o NCM consultado.</li>
        <li>Autoridades, quando exigido por lei ou ordem judicial.</li>
      </UL>

      <H2>5. Por quanto tempo guardamos</H2>
      <P>Enquanto sua conta existir e pelo prazo exigido pela legislação fiscal para documentos como NF-e (em regra, 5 anos). Ao cancelar a assinatura, seus dados são mantidos para que você possa retomar o acesso; para pedir a exclusão, veja o item 6.</P>

      <H2>6. Seus direitos</H2>
      <P>Pela LGPD você pode solicitar: confirmação e acesso aos dados, correção, anonimização, bloqueio ou eliminação de dados desnecessários, portabilidade, informação sobre compartilhamento e revogação do consentimento. Escreva para <strong>{EMAIL_PRIVACIDADE}</strong>; respondemos em prazo razoável. Dados que a lei nos obriga a guardar (como notas fiscais emitidas) não podem ser eliminados antes do prazo legal.</P>

      <H2>7. Segurança</H2>
      <P>Usamos sessão assinada, senhas com hash, conexão segura (HTTPS), isolamento dos dados por usuário e tokens de uso único em e-mails. Nenhum sistema é 100% seguro; em caso de incidente relevante, avisaremos você e a autoridade competente conforme a lei.</P>

      <H2>8. Cookies</H2>
      <P>Usamos apenas o cookie essencial de sessão. Não usamos cookies de publicidade.</P>

      <H2>9. Alterações</H2>
      <P>Se esta Política mudar de forma relevante, você será convidado a aceitar a nova versão ao entrar no sistema.</P>
    </PaginaLegal>
  );
}