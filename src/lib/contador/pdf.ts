// Destino: src/lib/contador/pdf.ts
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { brl } from "@/lib/utils";
import { STATUS_FISCAL_INFO } from "@/lib/constants";

const LARGURA = 595;
const ALTURA = 842;
const MARGEM = 40;
const RODAPE = 56;
const PRETO = rgb(0.1, 0.1, 0.12);
const CINZA = rgb(0.4, 0.42, 0.48);
const LINHA = rgb(0.8, 0.82, 0.87);
const ROXO = rgb(0.28, 0.22, 0.9);

// As fontes padrão do PDF só aceitam caracteres Latin-1: troca o que não couber.
function limpar(t: string): string {
  return t.replace(/\s+/g, " ").replace(/[^\x20-\x7E\u00A1-\u00FF\u2013\u2014]/g, "?");
}

type Coluna = { t: string; x: number; w: number; dir?: boolean };

class Escritor {
  doc!: PDFDocument;
  fonte!: PDFFont;
  negrito!: PDFFont;
  page!: PDFPage;
  y = 0;

  static async criar() {
    const e = new Escritor();
    e.doc = await PDFDocument.create();
    e.fonte = await e.doc.embedFont(StandardFonts.Helvetica);
    e.negrito = await e.doc.embedFont(StandardFonts.HelveticaBold);
    e.nova();
    return e;
  }

  nova() {
    this.page = this.doc.addPage([LARGURA, ALTURA]);
    this.y = ALTURA - MARGEM;
  }

  espaco(h: number) {
    if (this.y - h < RODAPE) this.nova();
  }

  private ajustar(t: string, w: number, tam: number, bold: boolean) {
    const f = bold ? this.negrito : this.fonte;
    let s = limpar(t);
    if (f.widthOfTextAtSize(s, tam) <= w) return s;
    while (s.length > 1 && f.widthOfTextAtSize(s + "...", tam) > w) s = s.slice(0, -1);
    return s + "...";
  }

  // Escreve com o topo do texto em this.y (não avança a linha).
  escrever(t: string, x: number, tam = 10, bold = false, cor = PRETO, largura?: number, dir = false) {
    const f = bold ? this.negrito : this.fonte;
    const s = largura ? this.ajustar(t, largura, tam, bold) : limpar(t);
    const xi = dir && largura ? x + largura - f.widthOfTextAtSize(s, tam) : x;
    this.page.drawText(s, { x: xi, y: this.y - tam, size: tam, font: f, color: cor });
  }

  linha(t: string, tam = 10, bold = false, cor = PRETO) {
    this.espaco(tam + 6);
    this.escrever(t, MARGEM, tam, bold, cor, LARGURA - MARGEM * 2);
    this.y -= tam + 6;
  }

  pular(h: number) {
    this.y -= h;
  }

  secao(titulo: string) {
    this.espaco(40);
    this.pular(10);
    this.escrever(titulo, MARGEM, 13, true, ROXO);
    this.y -= 18;
    this.page.drawLine({ start: { x: MARGEM, y: this.y }, end: { x: LARGURA - MARGEM, y: this.y }, thickness: 0.8, color: LINHA });
    this.y -= 8;
  }

  tabela(cols: Coluna[], linhas: string[][]) {
    const cabecalho = () => {
      for (const c of cols) this.escrever(c.t, c.x, 9, true, CINZA, c.w, c.dir);
      this.y -= 13;
      this.page.drawLine({ start: { x: MARGEM, y: this.y }, end: { x: LARGURA - MARGEM, y: this.y }, thickness: 0.5, color: LINHA });
      this.y -= 4;
    };
    this.espaco(40);
    cabecalho();
    for (const l of linhas) {
      if (this.y - 15 < RODAPE) {
        this.nova();
        cabecalho();
      }
      cols.forEach((c, i) => this.escrever(l[i] ?? "", c.x, 9, false, PRETO, c.w, c.dir));
      this.y -= 15;
    }
  }

  async finalizar(): Promise<Uint8Array> {
    const paginas = this.doc.getPages();
    paginas.forEach((p, i) => {
      const s = `Página ${i + 1} de ${paginas.length}`;
      p.drawText(s, { x: LARGURA - MARGEM - this.fonte.widthOfTextAtSize(s, 8), y: 28, size: 8, font: this.fonte, color: CINZA });
      p.drawText("Zênite — Gestão Fiscal", { x: MARGEM, y: 28, size: 8, font: this.fonte, color: CINZA });
    });
    return this.doc.save();
  }
}

export type DadosPdf = {
  empresa: { razaoSocial: string; cnpj: string } | null;
  rotuloPeriodo: string;
  geradoEm: string;
  dataPosicaoEstoque: string;
  notas: { numero: number; emitidaEm: string; statusFiscal: string; destinatarioNome: string; valorTotal: number }[];
  vendas: { quantidade: number; total: number; semNota: number };
  contas: { nome: string; tipo: string; categoria: string; valor: number }[];
  estoque: { produtos: number; unidades: number; valorCusto: number; valorVenda: number };
};

export async function gerarPdfResumo(d: DadosPdf): Promise<Uint8Array> {
  const e = await Escritor.criar();

  e.escrever("Resumo mensal para o contador", MARGEM, 18, true);
  e.y -= 26;
  e.linha(d.rotuloPeriodo, 12, true, ROXO);
  if (d.empresa?.razaoSocial) e.linha(`${d.empresa.razaoSocial}${d.empresa.cnpj ? ` — CNPJ ${d.empresa.cnpj}` : ""}`, 10);
  e.linha(`Gerado em ${d.geradoEm}`, 9, false, CINZA);

  // 1. Faturamento e notas
  const porStatus = (s: string) => d.notas.filter((n) => n.statusFiscal === s);
  const autorizadas = porStatus("autorizada");
  const faturamento = autorizadas.reduce((a, n) => a + n.valorTotal, 0);
  e.secao("Faturamento e notas fiscais");
  e.linha(`Faturamento (notas autorizadas): ${brl(faturamento)}`, 11, true);
  e.linha(`Notas autorizadas: ${autorizadas.length}`);
  e.linha(`Notas canceladas: ${porStatus("cancelada").length}`);
  e.linha(`Notas rejeitadas: ${porStatus("rejeitada").length}`);
  e.linha(`Notas pendentes na SEFAZ: ${porStatus("pendente").length}`);
  e.pular(4);
  e.linha(`Vendas registradas na baixa do estoque: ${d.vendas.quantidade} (${brl(d.vendas.total)}), ${d.vendas.semNota} sem nota fiscal`);

  // 2. Lista de notas
  e.secao("Notas fiscais do mês");
  if (d.notas.length === 0) {
    e.linha("Nenhuma nota emitida neste mês.", 10, false, CINZA);
  } else {
    e.tabela(
      [
        { t: "Nº", x: 40, w: 40 },
        { t: "Data", x: 84, w: 80 },
        { t: "Situação", x: 168, w: 64 },
        { t: "Destinatário", x: 236, w: 200 },
        { t: "Valor", x: 440, w: 115, dir: true },
      ],
      d.notas.map((n) => [
        String(n.numero).padStart(5, "0"),
        n.emitidaEm,
        (STATUS_FISCAL_INFO[n.statusFiscal] ?? { label: n.statusFiscal }).label,
        n.destinatarioNome,
        brl(n.valorTotal),
      ]),
    );
  }

  // 3. Contas
  e.secao("Contas do mês");
  if (d.contas.length === 0) {
    e.linha("Nenhuma conta cadastrada para este mês.", 10, false, CINZA);
  } else {
    e.tabela(
      [
        { t: "Conta", x: 40, w: 230 },
        { t: "Tipo", x: 274, w: 70 },
        { t: "Categoria", x: 348, w: 110 },
        { t: "Valor", x: 462, w: 93, dir: true },
      ],
      d.contas.map((c) => [c.nome, c.tipo === "fixa" ? "Fixa" : "Eventual", c.categoria, brl(c.valor)]),
    );
    e.pular(4);
    e.linha(`Total das contas: ${brl(d.contas.reduce((a, c) => a + c.valor, 0))}`, 10, true);
  }

  // 4. Estoque
  e.secao("Estoque");
  e.linha(`Posição em ${d.dataPosicaoEstoque} (data em que este relatório foi gerado).`, 9, false, CINZA);
  e.linha(`Produtos ativos: ${d.estoque.produtos}`);
  e.linha(`Unidades em estoque: ${d.estoque.unidades}`);
  e.linha(`Valor em estoque a preço de custo: ${brl(d.estoque.valorCusto)}`);
  e.linha(`Valor em estoque a preço de venda: ${brl(d.estoque.valorVenda)}`);

  return e.finalizar();
}