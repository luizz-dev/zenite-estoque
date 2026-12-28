"use client";

// Destino: src/app/(app)/ajuda/page.tsx
import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Plus, FileText, ArrowUpDown, Bell, Wallet, Search, X, ChevronDown, ShieldCheck, History, CreditCard,
  HelpCircle, Layers, Archive, AlertTriangle, WifiOff, LayoutDashboard, KeyRound, Hash, Building2, Boxes,
  FileUp, FileSpreadsheet, Smartphone, TrendingUp, Mail, BarChart3, Ban,
} from "lucide-react";
import { C } from "@/lib/constants";
import { Topbar } from "@/components/layout/Topbar";

type Categoria = "Estoque" | "Notas fiscais" | "Dados fiscais" | "Contas e alertas" | "Relatórios" | "Conta e plano";
const CATEGORIAS: Categoria[] = ["Estoque", "Notas fiscais", "Dados fiscais", "Contas e alertas", "Relatórios", "Conta e plano"];

type Item = {
  id: string;
  categoria: Categoria;
  icon: ReactNode;
  titulo: string;
  /** Guia passo a passo… */
  passos?: string[];
  /** …ou resposta direta (perguntas frequentes). */
  resposta?: string;
  /** Palavras extras para a busca encontrar o item. */
  chaves?: string;
  link?: { href: string; texto: string };
};

const ITENS: Item[] = [
  // ----- Estoque -----
  {
    id: "cadastrar-produto", categoria: "Estoque", icon: <Plus size={20} />, titulo: "Como cadastrar produtos corretamente",
    passos: [
      "Acesse Estoque → Cadastrar Itens no menu lateral.",
      "Preencha nome, SKU e categoria com termos padronizados.",
      "Na etapa de preços, adicione as variações (tamanho/cor) com o estoque de cada uma e informe custo e venda.",
      "Na etapa de detalhes, informe fornecedor e o NCM — o sistema confere o código e mostra a descrição.",
      "Revise e confirme o cadastro. O produto já fica disponível para emitir NF-e.",
    ],
    chaves: "novo produto adicionar sku categoria preço custo venda margem",
    link: { href: "/estoque/cadastro", texto: "Ir para Cadastrar Itens" },
  },
  {
    id: "variacoes", categoria: "Estoque", icon: <Layers size={20} />, titulo: "O que são variações (tamanho e cor)?",
    resposta: "Cada produto tem uma ou mais variações, como \"M / Azul\" ou \"42 / Preto\". O estoque é controlado separadamente em cada variação, e a quantidade total do produto é a soma delas. Se o produto não tem tamanho nem cor, use uma única variação (\"Única\").",
    chaves: "tamanho cor grade variacao",
  },
  {
    id: "ncm", categoria: "Estoque", icon: <Hash size={20} />, titulo: "Como conferir se o NCM está correto",
    passos: [
      "Digite os 8 números do NCM, sem pontos (ex.: 61091000).",
      "O sistema consulta a tabela oficial e mostra o código formatado com a descrição.",
      "Passe o mouse sobre a caixa verde para ver o grupo e o capítulo daquele NCM.",
      "Se aparecer o aviso laranja, o código não foi encontrado: confira antes de emitir notas com ele.",
    ],
    chaves: "ncm codigo mercosul classificacao fiscal",
  },
  {
    id: "movimentar", categoria: "Estoque", icon: <ArrowUpDown size={20} />, titulo: "Como dar baixa ou repor estoque sem nota fiscal",
    passos: [
      "Clique em \"Movimentar Estoque\" (ou no ícone de setas na linha do produto).",
      "Escolha \"Dar Baixa\" para perdas/uso interno, ou \"Registrar Entrada\" para reposições.",
      "Selecione o produto, a quantidade e o motivo.",
      "Confirme — o estoque é ajustado na hora, sem gerar NF-e.",
    ],
    chaves: "baixa entrada reposicao saida movimentacao perda venda",
    link: { href: "/estoque", texto: "Ir para o Estoque" },
  },
  {
    id: "importar-xml", categoria: "Estoque", icon: <FileUp size={20} />, titulo: "Como dar entrada no estoque importando o XML do fornecedor",
    passos: [
      "No computador, acesse Estoque e clique em \"Importar XML\" (disponível no plano Zênite).",
      "Escolha o arquivo .xml da NF-e de compra que o fornecedor enviou. Se a mesma nota já foi importada, o sistema avisa e não deixa duplicar.",
      "Na revisão, o Zênite sugere o produto de cada item pelo SKU ou pelo nome. Confirme a sugestão, escolha outro produto ou cadastre um novo ali mesmo.",
      "Escolha a variação (tamanho/cor) que vai receber cada quantidade e confira o custo de cada item — você decide se o custo do produto é atualizado.",
      "Confirme. O estoque é abastecido de uma vez e as entradas aparecem no Histórico como \"Compra (XML)\".",
    ],
    chaves: "xml fornecedor compra entrada nota importar nfe sku custo abastecer arquivo",
    link: { href: "/estoque", texto: "Ir para o Estoque" },
  },
  {
    id: "arquivar", categoria: "Estoque", icon: <Archive size={20} />, titulo: "Posso excluir um produto que já vendi?",
    resposta: "Produtos que já foram usados em uma NF-e não podem ser excluídos, porque a nota precisa continuar ligada ao produto. Nesse caso, arquive o produto: ele sai do estoque e deixa de aparecer para novas notas, mas o histórico fica preservado. Produtos que nunca foram usados em nota podem ser excluídos.",
    chaves: "excluir apagar deletar arquivar produto",
  },
  {
    id: "qtd-minima", categoria: "Estoque", icon: <Boxes size={20} />, titulo: "O que é a quantidade mínima (alerta)?",
    resposta: "É o nível de estoque em que o Zênite avisa que o produto está acabando. Ela precisa ser menor que o estoque que você está cadastrando — senão o produto já nasceria em alerta. Exemplo: com 20 unidades em estoque e mínimo 5, você é avisado quando restarem 5.",
    chaves: "estoque baixo alerta minimo",
  },

  // ----- Notas fiscais -----
  {
    id: "emitir-nota", categoria: "Notas fiscais", icon: <FileText size={20} />, titulo: "Como emitir uma nota com vários produtos",
    passos: [
      "Antes da primeira nota, configure os Dados Fiscais da empresa (veja o guia na categoria Dados fiscais).",
      "Na Visualização do Estoque, marque o checkbox de cada peça (podem ser tipos diferentes).",
      "Clique em \"Emitir NF-e\" — o modal já vem com os itens selecionados.",
      "Preencha destinatário (CPF ou CNPJ), endereço de entrega (se houver) e forma de pagamento.",
      "Revise o total e confirme — o estoque de cada item é atualizado automaticamente.",
    ],
    chaves: "nfe nota fiscal emitir destinatario cpf cnpj pagamento",
    link: { href: "/estoque", texto: "Ir para o Estoque" },
  },
  {
    id: "pesquisar-notas", categoria: "Notas fiscais", icon: <Search size={20} />, titulo: "Como encontrar uma nota fiscal no Histórico",
    passos: [
      "Acesse Histórico de Movimentações no menu lateral.",
      "Digite na busca o número da nota, o nome do cliente, o CPF/CNPJ, o nome do produto ou a chave de acesso. Enquanto você digita, aparecem sugestões — clique em uma para ir direto.",
      "Se quiser, filtre também pelo status da nota (autorizada, rejeitada, pendente, cancelada) e pelo mês.",
      "A busca é feita em todas as suas notas, não só nas que aparecem na tela.",
    ],
    chaves: "pesquisar buscar procurar achar nota fiscal numero cliente razao social cpf cnpj produto chave acesso autocomplete status",
    link: { href: "/historico", texto: "Ir para o Histórico" },
  },
  {
    id: "cancelar-nfe", categoria: "Notas fiscais", icon: <Ban size={20} />, titulo: "Como cancelar uma NF-e ou corrigir uma informação (carta de correção)",
    passos: [
      "Abra a nota no Histórico de Movimentações.",
      "Para cancelar, use \"Cancelar NF-e\". O cancelamento só é aceito dentro de 24 horas depois da autorização e exige uma justificativa. Passado esse prazo, procure o seu contador.",
      "Para corrigir um erro de texto, use a \"Carta de Correção\" (CC-e) e descreva a correção. Ela não permite alterar valores, quantidades nem o destinatário (CPF/CNPJ): nesses casos é preciso cancelar e emitir outra nota.",
      "Depois de autorizada a operação, o status da nota é atualizado no Histórico.",
    ],
    chaves: "cancelar cancelamento nota nfe carta correcao cce erro corrigir errada 24 horas justificativa",
    link: { href: "/historico", texto: "Ir para o Histórico" },
  },
  {
    id: "nota-venda", categoria: "Notas fiscais", icon: <FileText size={20} />, titulo: "Registrei uma venda na baixa. Como emito a nota dela?",
    resposta: "Vendas registradas na baixa de estoque ficam marcadas como \"sem nota\" e podem receber a NF-e depois. Como o estoque já foi descontado na baixa, ele não é descontado de novo na emissão. Se a nota for rejeitada, a venda continua sem nota e você pode emitir outra vez.",
    chaves: "venda baixa sem nota vincular",
  },
  {
    id: "nota-rejeitada", categoria: "Notas fiscais", icon: <AlertTriangle size={20} />, titulo: "Minha nota foi rejeitada ou ficou pendente. E agora?",
    resposta: "Rejeitada: a SEFAZ (ou a validação do Zênite) encontrou um problema — o motivo aparece na nota e na Central de Alertas. Corrija o dado indicado (muitas vezes é o NCM, o CNPJ ou o endereço) e emita novamente. Pendente: a SEFAZ ainda não confirmou a nota. Não emita outra no lugar às cegas, para não duplicar; aguarde e consulte a nota depois.",
    chaves: "rejeicao rejeitada pendente erro sefaz motivo cstat",
  },
  {
    id: "nota-teste-real", categoria: "Notas fiscais", icon: <ShieldCheck size={20} />, titulo: "Qual a diferença entre nota de teste e nota real? E o que conta na minha cota?",
    resposta: "Notas de teste usam o ambiente de homologação da SEFAZ e não têm valor fiscal — servem para você aprender e conferir tudo antes de valer. Notas reais só são emitidas com o certificado digital da sua empresa. Na cota mensal do plano contam as notas emitidas com sucesso: as rejeitadas não contam e as canceladas continuam contando, porque foram autorizadas antes de serem canceladas. Você acompanha o consumo em Perfil → Assinatura → Uso do plano.",
    chaves: "teste homologacao real producao cota limite notas mes valor fiscal rejeitada cancelada conta",
    link: { href: "/perfil", texto: "Ver Uso do plano" },
  },
  {
    id: "sefaz-fora", categoria: "Notas fiscais", icon: <WifiOff size={20} />, titulo: "O que significam os avisos \"Sem internet\" e \"SEFAZ fora do ar\"?",
    resposta: "A faixa no topo e o cartão no menu lateral mostram a situação da conexão. \"Sem internet\": seu computador perdeu a rede — notas e alterações não serão salvas até voltar. \"Emissor indisponível\": o serviço de notas do Zênite não respondeu. \"SEFAZ fora do ar\": a Receita/SEFAZ não está respondendo; evite emitir notas até o serviço voltar. Os avisos somem sozinhos quando a conexão é restabelecida.",
    chaves: "offline conexao internet sefaz indisponivel emissor faixa",
  },

  // ----- Dados fiscais -----
  {
    id: "dados-fiscais", categoria: "Dados fiscais", icon: <Building2 size={20} />, titulo: "Como configurar os dados fiscais da empresa",
    passos: [
      "Acesse Perfil & Configurações e clique em \"Configurar Agora\" (ou \"Editar Dados Fiscais\").",
      "Informe CNPJ (14 dígitos), razão social, Inscrição Estadual e regime tributário.",
      "Digite o CEP (8 dígitos) e consulte: o endereço e o código do município (IBGE) são preenchidos para você.",
      "Complete número e demais campos e clique em \"Salvar Dados Fiscais\".",
      "Pronto: o aviso \"Configure seus dados fiscais\" some e você já pode emitir notas.",
    ],
    chaves: "cnpj ie inscricao estadual regime mei simples cep endereco empresa configurar fiscal",
    link: { href: "/perfil/dados-fiscais", texto: "Ir para Dados Fiscais" },
  },
  {
    id: "certificado", categoria: "Dados fiscais", icon: <KeyRound size={20} />, titulo: "O que é o certificado digital A1?",
    resposta: "É o arquivo (.pfx) emitido por uma certificadora que assina digitalmente suas notas fiscais, comprovando que elas vêm da sua empresa. Para emitir notas com valor fiscal, o certificado precisa estar em nome do CNPJ emitente. Sem ele, as notas usam o ambiente de teste e não têm valor fiscal. Envie e atualize o certificado em Dados Fiscais, no computador.",
    chaves: "certificado digital a1 pfx assinatura homologacao teste senha enviar",
  },

  // ----- Contas e alertas -----
  {
    id: "contas", categoria: "Contas e alertas", icon: <Wallet size={20} />, titulo: "Como cadastrar contas/despesas fixas",
    passos: [
      "Acesse Contas Fixas no menu lateral.",
      "Clique em \"Nova Conta\" e preencha nome, valor e dia de vencimento.",
      "Marque como \"Fixa\" se ela se repete todo mês (aluguel, internet...) ou \"Eventual\" se é pontual.",
      "Escolha com quantos dias de antecedência quer ser avisado — use os botões ou digite de 0 a 60 dias.",
      "Contas \"Fixas\" entram todo mês no cálculo do Lucro do Mês, no Dashboard. Contas \"Eventuais\" entram só no mês da data em que foram lançadas.",
    ],
    chaves: "despesa aluguel vencimento aviso antecedencia conta fixa eventual",
    link: { href: "/contas", texto: "Ir para Contas Fixas" },
  },
  {
    id: "alertas", categoria: "Contas e alertas", icon: <Bell size={20} />, titulo: "Como usar a Central de Alertas",
    passos: [
      "Acesse Alertas no menu lateral para ver todas as notificações.",
      "Filtre por Estoque, Fiscal, MEI ou Sistema conforme a prioridade.",
      "Clique em uma notificação não lida para marcá-la como lida.",
      "Fique de olho nos alertas de MEI e DAS para não perder prazos.",
    ],
    chaves: "notificacao aviso alerta central lida mei das",
    link: { href: "/alertas", texto: "Ir para Alertas" },
  },

  // ----- Relatórios -----
  {
    id: "historico", categoria: "Relatórios", icon: <History size={20} />, titulo: "Como consultar o histórico de movimentações",
    passos: [
      "Acesse Histórico de Movimentações no menu lateral.",
      "Use o filtro de mês e ano para ver só o período que você quer.",
      "Veja entradas, saídas, vendas e as notas fiscais emitidas, com data e motivo.",
      "Precisa achar uma nota específica? Use a busca no topo (veja \"Como encontrar uma nota fiscal\").",
    ],
    chaves: "historico movimentacao mes ano filtro periodo extrato",
    link: { href: "/historico", texto: "Ir para o Histórico" },
  },
  {
    id: "dashboard", categoria: "Relatórios", icon: <LayoutDashboard size={20} />, titulo: "Como é calculado o Lucro do Mês?",
    resposta: "No Dashboard, o Lucro do Mês mostra o lucro bruto: as vendas do mês menos o custo dos produtos vendidos. Ao incluir as contas no cálculo, as despesas marcadas como \"Fixas\" são descontadas todo mês e o resultado vira o lucro líquido. Contas \"Eventuais\" também entram, mas só no mês da data em que foram lançadas.",
    chaves: "dashboard lucro faturamento margem grafico resultado eventual fixa",
    link: { href: "/dashboard", texto: "Ir para o Dashboard" },
  },
  {
    id: "limite-mei", categoria: "Relatórios", icon: <TrendingUp size={20} />, titulo: "Como acompanhar o limite anual de faturamento do MEI",
    resposta: "No Dashboard, o indicador do limite anual mostra quanto você já faturou no ano em relação ao teto do MEI. O faturamento considera as notas autorizadas mais as vendas registradas na baixa que ainda não têm nota, sem contar nada em dobro. Quando você se aproxima do limite, o Zênite avisa na Central de Alertas — assim dá tempo de conversar com o seu contador sobre o enquadramento.",
    chaves: "limite mei teto anual faturamento 81 mil desenquadramento dashboard alerta",
    link: { href: "/dashboard", texto: "Ir para o Dashboard" },
  },
  {
    id: "giro-abc", categoria: "Relatórios", icon: <BarChart3 size={20} />, titulo: "Como ler o Giro e a Curva ABC (plano Zênite)",
    passos: [
      "No Dashboard, role até o fim: o card \"Giro e Curva ABC\" é exclusivo do plano Zênite. Escolha o período de análise: 30, 60, 90 ou 180 dias.",
      "Curva ABC: os produtos são ordenados pelo faturamento. A (campeões) somam cerca de 80% da receita, B cerca de 15% e C os 5% restantes. Mantenha os A sempre em estoque e compre pouco dos C.",
      "Giro e reposição: mostra quantos dias o estoque dura no ritmo de venda do período. Produtos que duram até 15 dias aparecem como \"Repor\", com a sugestão de quanto comprar para cobrir 30 dias. Se só um tamanho ou cor está acabando, o produto também aparece como \"Repor\".",
      "Sem vendas: lista os produtos com estoque que não venderam no período e quanto dinheiro está parado neles — bom para planejar promoções.",
      "Clique em um produto para ver a divisão por tamanho/cor, o lucro bruto e o ritmo de venda. Os números são uma estimativa baseada no passado: considere o prazo do seu fornecedor e a época do ano.",
    ],
    chaves: "giro curva abc pareto reposicao comprar estoque parado capital campeoes ranking cobertura zenite analise",
    link: { href: "/dashboard", texto: "Ir para o Dashboard" },
  },
  {
    id: "exportar-contador", categoria: "Relatórios", icon: <FileSpreadsheet size={20} />, titulo: "Como exportar os dados do mês para o contador",
    passos: [
      "No computador, acesse \"Contador\" no menu lateral (recurso do plano Zênite).",
      "Escolha o mês e o ano que o contador precisa.",
      "Baixe o pacote do período: um arquivo .zip com os XMLs das notas, uma planilha (CSV) das notas, uma planilha (CSV) de vendas e estoque e um PDF com o resumo do mês.",
      "Envie os arquivos ao seu contador por e-mail ou WhatsApp.",
    ],
    chaves: "contador exportar xml zip csv planilha pdf resumo mes fechamento contabilidade das",
    link: { href: "/contador", texto: "Ir para Contador" },
  },

  // ----- Conta e plano -----
  {
    id: "planos", categoria: "Conta e plano", icon: <CreditCard size={20} />, titulo: "Qual a diferença entre Zênite Lite e Zênite?",
    resposta: "O Zênite Lite custa R$ 29,90 por mês e o Zênite, R$ 79,90 por mês. No plano anual você ganha 10% de desconto. Os dois têm estoque com variações, emissão de NF-e, contas fixas e alertas, cada um com seus limites de uso. Só o plano Zênite inclui Giro e Curva ABC, importação de XML do fornecedor e a exportação para o contador. Veja os limites do seu plano em Perfil → Assinatura → Uso do plano.",
    chaves: "plano preco valor mensal anual desconto lite assinatura diferenca recursos limites giro abc xml contador",
  },
  {
    id: "uso-plano", categoria: "Conta e plano", icon: <TrendingUp size={20} />, titulo: "Como ver quanto já usei do meu plano",
    passos: [
      "Acesse Perfil & Configurações e vá até a seção da assinatura.",
      "Na linha \"Uso do plano\" você vê, de forma resumida, quanto já consumiu. Clique para abrir os detalhes de cada limite, como produtos cadastrados e notas do mês.",
      "O uso de notas renova no dia 1º de cada mês.",
      "O Zênite avisa quando você passa de 80% de um limite e quando ele é atingido. Se precisar de mais espaço, troque de plano pelo mesmo modal.",
    ],
    chaves: "uso limite cota produtos notas mes plano consumo 80 100 renova aviso",
    link: { href: "/perfil", texto: "Ir para Perfil" },
  },
  {
    id: "trocar-plano", categoria: "Conta e plano", icon: <CreditCard size={20} />, titulo: "Como trocar de plano",
    passos: [
      "Acesse Perfil & Configurações e vá até a seção da assinatura.",
      "Em \"Trocar de plano\", escolha o plano e o período (mensal ou anual).",
      "Confirme a mudança.",
    ],
    chaves: "mudar plano upgrade lite zenite anual mensal",
    link: { href: "/perfil", texto: "Ir para Perfil" },
  },
  {
    id: "downgrade", categoria: "Conta e plano", icon: <Archive size={20} />, titulo: "O que acontece com meus produtos se eu mudar para o Lite?",
    resposta: "Se você tem mais produtos do que o plano novo permite, o Zênite avisa antes de confirmar e arquiva automaticamente os produtos com menor movimentação, para você ficar dentro do limite. Nada é apagado: os produtos arquivados mantêm o histórico e as notas. Para desarquivar, basta ter vaga no limite do plano; se não houver, o sistema avisa. Se voltar para o Zênite, você pode desarquivar à vontade.",
    chaves: "downgrade reduzir lite limite produtos arquivar automatico desarquivar menor movimentacao",
  },
  {
    id: "cancelar", categoria: "Conta e plano", icon: <ShieldCheck size={20} />, titulo: "O que acontece se eu cancelar a assinatura?",
    resposta: "O acesso é bloqueado imediatamente, mas sua conta e todos os seus dados (produtos, notas, contas) continuam guardados — nada é apagado. Para voltar, basta entrar, escolher um plano e pagar novamente: tudo estará como você deixou.",
    chaves: "cancelar assinatura reativar pagar bloqueio dados",
  },
  {
    id: "celular", categoria: "Conta e plano", icon: <Smartphone size={20} />, titulo: "Posso usar o Zênite no celular?",
    resposta: "Sim. No celular o menu vira o botão de três riscos no topo e as listas viram cartões fáceis de tocar — dá para consultar o estoque, dar baixa, emitir notas, ver o Dashboard e os alertas. Alguns recursos foram pensados para o computador, por serem mais pesados ou delicados: exportar para o contador, enviar o certificado e configurar os dados fiscais, e importar o XML do fornecedor.",
    chaves: "celular mobile telefone smartphone app menu hamburguer responsivo tablet computador",
  },
  {
    id: "confirmar-email", categoria: "Conta e plano", icon: <Mail size={20} />, titulo: "Por que preciso confirmar meu e-mail?",
    resposta: "A confirmação garante que o e-mail da conta é seu e que você receberá os avisos importantes, como a recuperação de senha e os alertas fiscais. O e-mail confirmado também é necessário para emitir NF-e. Se o e-mail de confirmação não chegou, confira a caixa de spam e peça um novo envio pelo aviso exibido no topo do sistema.",
    chaves: "email confirmar confirmacao verificar verificacao spam link codigo conta emitir nota",
  },
  {
    id: "senha", categoria: "Conta e plano", icon: <HelpCircle size={20} />, titulo: "Esqueci minha senha. Como recupero?",
    passos: [
      "Na tela de login, clique em \"Esqueci minha senha\".",
      "Informe o e-mail da sua conta e peça o envio.",
      "Abra o e-mail que você recebeu (veja o spam se não aparecer) e clique no link.",
      "Escolha uma nova senha e entre normalmente. Se você entra com o Google, use o botão de login do Google — não há senha para recuperar.",
    ],
    chaves: "senha esqueci recuperar redefinir login acesso google email link",
  },
];

// ---------- utilidades de busca ----------
// Remove acentos e põe em minúsculas CARACTERE A CARACTERE: o texto normalizado mantém
// o mesmo tamanho do original, então dá para destacar o trecho achado no texto real.
const normalizar = (t: string) =>
  Array.from(t).map((ch) => ch.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().slice(0, 1) || ch).join("");

function destacar(texto: string, termo: string): ReactNode {
  const t = normalizar(termo.trim());
  if (!t) return texto;
  const base = normalizar(texto);
  const partes: ReactNode[] = [];
  let i = 0;
  let achou = base.indexOf(t, i);
  while (achou !== -1) {
    if (achou > i) partes.push(texto.slice(i, achou));
    partes.push(<mark key={achou} style={{ background: "rgba(0,180,216,0.28)", color: C.white, borderRadius: 3, padding: "0 2px" }}>{texto.slice(achou, achou + t.length)}</mark>);
    i = achou + t.length;
    achou = base.indexOf(t, i);
  }
  if (i < texto.length) partes.push(texto.slice(i));
  return <>{partes}</>;
}

const textoBusca = (it: Item) => normalizar([it.titulo, it.categoria, it.chaves ?? "", it.resposta ?? "", ...(it.passos ?? [])].join(" "));

// ---------- componentes ----------
function LinhaItem({ item, aberto, onToggle, termo }: { item: Item; aberto: boolean; onToggle: () => void; termo: string }) {
  const [hov, setHov] = useState(false);
  return (
    <div style={{ borderRadius: 14, border: `1px solid ${aberto ? "rgba(72,55,232,0.45)" : C.border}`, background: aberto ? "rgba(72,55,232,0.06)" : C.card, overflow: "hidden", transition: "border-color 0.15s, background 0.15s" }}>
      <button
        type="button" onClick={onToggle} aria-expanded={aberto}
        onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)}
        style={{ width: "100%", display: "flex", alignItems: "center", gap: 14, padding: "15px 18px", background: hov && !aberto ? "rgba(255,255,255,0.025)" : "transparent", border: "none", cursor: "pointer", textAlign: "left" }}
      >
        <span style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 11, background: "linear-gradient(135deg,rgba(87,57,196,0.3),rgba(72,55,232,0.1))", display: "flex", alignItems: "center", justifyContent: "center", color: C.purpleText }}>{item.icon}</span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: "block", color: C.white, fontSize: 16.5, fontWeight: 600, lineHeight: 1.35 }}>{destacar(item.titulo, termo)}</span>
          <span style={{ display: "block", color: C.textMuted, fontSize: 13, marginTop: 2 }}>{item.categoria} · {item.passos ? `${item.passos.length} passos` : "Pergunta frequente"}</span>
        </span>
        <span style={{ color: C.textMuted, display: "flex", transform: aberto ? "rotate(180deg)" : "none", transition: "transform 0.2s" }}><ChevronDown size={18} /></span>
      </button>

      {aberto && (
        <div style={{ padding: "2px 18px 18px 72px" }}>
          {item.passos && (
            <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 10 }}>
              {item.passos.map((p, j) => (
                <li key={j} style={{ display: "flex", gap: 10, fontSize: 15.5, color: C.textSec, lineHeight: 1.55 }}>
                  <span style={{ width: 24, height: 24, flexShrink: 0, borderRadius: "50%", background: "rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: C.purpleText, marginTop: 1 }}>{j + 1}</span>
                  <span>{destacar(p, termo)}</span>
                </li>
              ))}
            </ol>
          )}
          {item.resposta && <p style={{ margin: 0, fontSize: 15.5, color: C.textSec, lineHeight: 1.65 }}>{destacar(item.resposta, termo)}</p>}
          {item.link && (
            <Link href={item.link.href} style={{ display: "inline-block", marginTop: 14, color: C.cyanText, fontSize: 14.5, fontWeight: 600, textDecoration: "none" }}>
              {item.link.texto} →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default function AjudaPage() {
  const [busca, setBusca] = useState("");
  const [categoria, setCategoria] = useState<Categoria | "Todos">("Todos");
  const [abertos, setAbertos] = useState<Set<string>>(new Set());

  const indice = useMemo(() => ITENS.map((it) => ({ it, texto: textoBusca(it) })), []);

  const resultados = useMemo(() => {
    const termos = normalizar(busca.trim()).split(/\s+/).filter(Boolean);
    return indice
      .filter(({ it, texto }) => (categoria === "Todos" || it.categoria === categoria) && termos.every((t) => texto.includes(t)))
      .map(({ it }) => it);
  }, [indice, busca, categoria]);

  const buscando = busca.trim().length > 0;
  const alternar = (id: string) =>
    setAbertos((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  // Com busca e poucos resultados, já abre o conteúdo para o trecho encontrado ficar visível.
  const estaAberto = (id: string) => abertos.has(id) || (buscando && resultados.length <= 3);

  // Sem busca e em "Todos": agrupa por categoria, na ordem fixa.
  const grupos = CATEGORIAS.map((c) => ({ categoria: c, itens: resultados.filter((r) => r.categoria === c) })).filter((g) => g.itens.length > 0);

  return (
    <div>
      <Topbar titulo="Como Utilizar o Site" sub="Central de ajuda" />

      {/* Busca */}
      <div style={{ borderRadius: 18, border: `1px solid ${C.border}`, padding: "26px 28px", marginBottom: 18, background: "linear-gradient(135deg,rgba(87,57,196,0.22),rgba(0,180,216,0.08))" }}>
        <h2 style={{ color: C.white, fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>Como podemos ajudar?</h2>
        <p style={{ color: C.textSec, fontSize: 15.5, margin: "0 0 16px" }}>Busque por um assunto ou escolha um tema abaixo.</p>
        <div style={{ position: "relative" }}>
          <span style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)", color: C.textMuted, display: "flex" }}><Search size={19} /></span>
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Escape") setBusca(""); }}
            placeholder="Ex.: emitir nota, importar XML, curva ABC, contador, certificado..."
            aria-label="Buscar na central de ajuda"
            style={{ width: "100%", boxSizing: "border-box", background: C.cardInner, border: `1px solid ${C.border}`, borderRadius: 12, padding: "14px 44px 14px 46px", fontSize: 16, color: C.white, outline: "none", fontFamily: "inherit" }}
          />
          {buscando && (
            <button type="button" onClick={() => setBusca("")} aria-label="Limpar busca" style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "transparent", border: "none", color: C.textMuted, cursor: "pointer", display: "flex", padding: 4 }}>
              <X size={18} />
            </button>
          )}
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14 }}>
          {(["Todos", ...CATEGORIAS] as const).map((c) => {
            const ativo = categoria === c;
            return (
              <button key={c} type="button" onClick={() => setCategoria(c)} style={{
                padding: "7px 14px", borderRadius: 999, cursor: "pointer", fontSize: 14, fontWeight: 500,
                border: `1px solid ${ativo ? C.purple1 : C.border}`, background: ativo ? "rgba(72,55,232,0.25)" : "rgba(255,255,255,0.03)", color: ativo ? C.white : C.textSec,
              }}>{c}</button>
            );
          })}
        </div>
      </div>

      <p style={{ color: C.textMuted, fontSize: 14, margin: "0 2px 12px" }}>
        {resultados.length} {resultados.length === 1 ? "tópico" : "tópicos"}{buscando ? <> para &quot;{busca.trim()}&quot;</> : null}
      </p>

      {resultados.length === 0 ? (
        <div style={{ textAlign: "center", padding: "46px 20px", borderRadius: 14, border: `1px dashed ${C.border}` }}>
          <p style={{ color: C.white, fontSize: 17, fontWeight: 600, margin: "0 0 6px" }}>Nada encontrado</p>
          <p style={{ color: C.textMuted, fontSize: 15, margin: "0 0 14px" }}>Tente outras palavras ou veja todos os temas.</p>
          <button type="button" onClick={() => { setBusca(""); setCategoria("Todos"); }} style={{ background: "transparent", border: `1px solid ${C.border}`, borderRadius: 9, padding: "8px 16px", color: C.cyanText, cursor: "pointer", fontSize: 14.5 }}>Limpar busca e filtros</button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          {grupos.map((g) => (
            <section key={g.categoria}>
              {categoria === "Todos" && (
                <h3 style={{ color: C.purpleText, fontSize: 13, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", margin: "0 2px 10px" }}>{g.categoria}</h3>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {g.itens.map((it) => (
                  <LinhaItem key={it.id} item={it} aberto={estaAberto(it.id)} onToggle={() => alternar(it.id)} termo={busca} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}