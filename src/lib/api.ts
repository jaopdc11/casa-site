// Cliente da API da casa (casa.api.jaopd.dev).
//
// A sessão é um cookie HttpOnly que o JS nem enxerga: `credentials: 'include'`
// faz o navegador mandar. Front e API são same-site (*.jaopd.dev), então o
// SameSite=Lax do cookie não atrapalha. Escrita sempre leva corpo JSON: com
// cookie, a API exige application/json (CSRF).

import type { CasaResumo } from './tipos'

const env = (import.meta as { env?: Record<string, string | undefined> }).env ?? {}
export const API_URL = (env.VITE_API_URL ?? 'https://casa.api.jaopd.dev').replace(/\/$/, '')

export type Usuario = {
  id: number
  email: string
  nome: string | null
  /** todas as casas em que mora */
  casas: CasaResumo[]
  /** a casa em uso nesta sessão (X-Casa ou a primeira) */
  casa: CasaResumo | null
  /** admin da casa em uso */
  admin: boolean
  /** grupos de acesso de que faz parte, na casa em uso */
  grupos: number[]
}

/** Completa o que falta (cache gravado antes das casas existirem). */
export function normalizarUsuario(u: Partial<Usuario> & { email: string }): Usuario {
  return {
    id: u.id ?? 0,
    email: u.email,
    nome: u.nome ?? null,
    casas: Array.isArray(u.casas) ? u.casas : [],
    casa: u.casa ?? null,
    admin: !!u.admin,
    grupos: Array.isArray(u.grupos) ? u.grupos : [],
  }
}

// --- casa escolhida ------------------------------------------------------------
// Quem mora em mais de uma casa escolhe qual usar; a escolha vai no cabeçalho
// X-Casa de toda requisição. Sem escolha, a API usa a primeira.

const CHAVE_CASA = 'casa:casa-escolhida'

function lerCasaSalva(): number | null {
  try {
    const n = Number(localStorage.getItem(CHAVE_CASA))
    return Number.isInteger(n) && n > 0 ? n : null
  } catch {
    return null
  }
}

let casaAtual: number | null = lerCasaSalva()

export function casaEscolhida(): number | null {
  return casaAtual
}

/** null = volta para a casa padrão. */
export function escolherCasa(id: number | null): void {
  casaAtual = id
  try {
    if (id === null) localStorage.removeItem(CHAVE_CASA)
    else localStorage.setItem(CHAVE_CASA, String(id))
  } catch {
    /* sem storage: vale só nesta aba */
  }
}

// --- sessão: quem quiser saber de login/logout escuta aqui ------------------

type Ouvinte = (u: Usuario | null) => void
const ouvintes = new Set<Ouvinte>()

export function aoMudarSessao(fn: Ouvinte): () => void {
  ouvintes.add(fn)
  return () => ouvintes.delete(fn)
}

export function avisarSessao(u: Usuario | null): void {
  ouvintes.forEach((fn) => fn(u))
}

// --- requisição --------------------------------------------------------------

export class ErroApi extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}

async function requisitar<T>(metodo: string, caminho: string, corpo?: unknown): Promise<T> {
  let resposta: Response
  try {
    const cabecalhos: Record<string, string> = {}
    if (corpo !== undefined) cabecalhos['Content-Type'] = 'application/json'
    if (casaAtual !== null) cabecalhos['X-Casa'] = String(casaAtual)
    resposta = await fetch(API_URL + caminho, {
      method: metodo,
      credentials: 'include',
      headers: Object.keys(cabecalhos).length > 0 ? cabecalhos : undefined,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    })
  } catch {
    // status 0 = nem chegou na API (sem rede, DNS, CORS)
    throw new ErroApi('Sem conexão com a casa. Verifique a internet.', 0)
  }

  // Envelope da API: { status: 'success', data } | { status: 'error', detail }
  const texto = await resposta.text()
  let envelope: { status: 'success'; data: T } | { status: 'error'; detail: unknown } | null = null
  try {
    envelope = texto ? JSON.parse(texto) : null
  } catch {
    envelope = null
  }

  if (!resposta.ok || envelope?.status !== 'success') {
    // Sessão morreu no meio do uso (expirou, saiu em outro aparelho): volta para o login.
    // /auth/eu fica de fora porque é ele que descobre se tem sessão.
    if (resposta.status === 401 && caminho !== '/auth/eu') avisarSessao(null)
    throw new ErroApi(mensagemDeErro(envelope, resposta.status), resposta.status)
  }
  return envelope.data
}

// O FastAPI devolve detail como texto ou como lista de erros de validação.
function mensagemDeErro(envelope: unknown, status: number): string {
  const detalhe = (envelope as { detail?: unknown } | null)?.detail
  if (typeof detalhe === 'string' && detalhe) return detalhe
  if (Array.isArray(detalhe) && detalhe.length > 0) {
    const msg = (detalhe[0] as { msg?: string }).msg
    if (msg) return msg.replace(/^Value error, /, '')
  }
  if (status === 429) return 'Muitas tentativas. Aguarde um pouco e tente novamente.'
  return `Erro ${status}`
}

export const api = {
  get: <T>(caminho: string) => requisitar<T>('GET', caminho),
  post: <T>(caminho: string, corpo: unknown = {}) => requisitar<T>('POST', caminho, corpo),
  put: <T>(caminho: string, corpo: unknown) => requisitar<T>('PUT', caminho, corpo),
  patch: <T>(caminho: string, corpo: unknown) => requisitar<T>('PATCH', caminho, corpo),
  // DELETE também leva corpo JSON vazio: é escrita, e a API confere o content-type
  del: <T>(caminho: string) => requisitar<T>('DELETE', caminho, {}),
}

export async function sair(): Promise<void> {
  try {
    await api.post('/auth/sair')
  } finally {
    // a próxima conta que entrar neste aparelho começa na casa padrão dela
    escolherCasa(null)
    avisarSessao(null)
  }
}
