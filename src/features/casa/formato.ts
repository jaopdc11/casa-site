// Textos da tela Casa: telefone, nomes, contagens.

import type { Morador } from '@/lib/tipos'

/** "5511987654321" → "+55 (11) 98765-4321". Fora do padrão brasileiro, os dígitos com +. */
export function formatarTelefone(t: string | null | undefined): string {
  const d = (t ?? '').replace(/\D/g, '')
  if (!d) return ''
  const m = /^55(\d{2})(\d{4,5})(\d{4})$/.exec(d)
  return m ? `+55 (${m[1]}) ${m[2]}-${m[3]}` : `+${d}`
}

/** Dígitos de um telefone digitado (para validar o tamanho; a API normaliza). */
export const digitos = (t: string) => t.replace(/\D/g, '')

export const nomeDoMorador = (m: Pick<Morador, 'nome' | 'email'>) => m.nome?.trim() || m.email

/** 1 → "1 membro", 3 → "3 membros" */
export const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`

/** "Ana", "Ana e Bia", "Ana, Bia e Caio" */
export function juntarNomes(nomes: string[]): string {
  if (nomes.length <= 1) return nomes[0] ?? ''
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

/** Ordem de lista: alfabética pelo nome mostrado. */
export const porNome = <T extends Pick<Morador, 'nome' | 'email'>>(a: T, b: T) => nomeDoMorador(a).localeCompare(nomeDoMorador(b), 'pt-BR')
