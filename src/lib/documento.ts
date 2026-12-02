// Máscaras aplicadas durante a digitação (CPF, CNPJ e CEP).
export const somenteDigitos = (v: string) => v.replace(/\D/g, "");

// "#" = próximo dígito; qualquer outro caractere é separador e só aparece
// quando já existe um dígito depois dele (assim não sobra "." ou "-" sobrando ao apagar).
function aplicarMascara(valor: string, padrao: string): string {
  const d = somenteDigitos(valor);
  let i = 0;
  let saida = "";
  for (const ch of padrao) {
    if (i >= d.length) break;
    if (ch === "#") saida += d[i++];
    else saida += ch;
  }
  return saida;
}

export const mascararCpf = (v: string) => aplicarMascara(v, "###.###.###-##");
export const mascararCnpj = (v: string) => aplicarMascara(v, "##.###.###/####-##");
export const mascararCep = (v: string) => aplicarMascara(v, "#####-###");
export const mascararDoc = (v: string, tipo: "PF" | "PJ") => (tipo === "PF" ? mascararCpf(v) : mascararCnpj(v));