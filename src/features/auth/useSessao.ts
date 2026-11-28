import { useCallback, useEffect, useState } from 'react'
import { api, aoMudarSessao, avisarSessao, casaEscolhida, ErroApi, escolherCasa, normalizarUsuario, type Usuario } from '@/lib/api'

// O cookie de sessão é HttpOnly: o JS não sabe se está logado sem perguntar à API.
// A última identidade conhecida fica em cache para o app abrir direto no shell
// (sem piscar o login). Ela não dá acesso a nada: quem decide é o cookie.
const CACHE = 'casa:usuario'

function lerCache(): Usuario | null {
  try {
    const cru = localStorage.getItem(CACHE)
    return cru ? normalizarUsuario(JSON.parse(cru) as Usuario) : null
  } catch {
    return null
  }
}

function gravarCache(u: Usuario | null): void {
  try {
    if (u) localStorage.setItem(CACHE, JSON.stringify(u))
    else localStorage.removeItem(CACHE)
  } catch {
    /* sem storage: só não abre direto */
  }
}

const buscarEu = () => api.get<{ usuario: Usuario }>('/auth/eu').then((r) => normalizarUsuario(r.usuario))

/**
 * Quem eu sou. Se a casa guardada deixou de valer (saiu dela, ou a API recusa
 * o X-Casa), esquece a escolha e pergunta de novo na casa padrão.
 */
async function descobrirUsuario(): Promise<Usuario> {
  const escolhida = casaEscolhida()
  try {
    const u = await buscarEu()
    if (escolhida !== null && (u.casas.length <= 1 || u.casa?.id !== escolhida)) escolherCasa(null)
    return u
  } catch (e) {
    if (escolhida !== null && e instanceof ErroApi && [400, 403, 404].includes(e.status)) {
      escolherCasa(null)
      return buscarEu()
    }
    throw e
  }
}

export function useSessao() {
  const [sessao, setSessao] = useState<Usuario | null>(lerCache)
  const [carregando, setCarregando] = useState(() => lerCache() === null)

  useEffect(() => {
    let vivo = true
    const definir = (u: Usuario | null) => {
      const n = u ? normalizarUsuario(u) : null
      gravarCache(n)
      if (vivo) setSessao(n)
    }

    descobrirUsuario()
      .then(definir)
      .catch((e) => {
        // Só 401 é "sem sessão". Sem rede, fica o cache.
        if (e instanceof ErroApi && e.status === 401) definir(null)
      })
      .finally(() => vivo && setCarregando(false))

    const parar = aoMudarSessao(definir)
    return () => {
      vivo = false
      parar()
    }
  }, [])

  /** Troca a casa em uso: grava a escolha, relê quem eu sou (papel muda por casa) e avisa todo mundo. */
  const trocarCasa = useCallback(async (id: number) => {
    const anterior = casaEscolhida()
    escolherCasa(id)
    try {
      avisarSessao(await buscarEu())
    } catch (e) {
      escolherCasa(anterior)
      throw e
    }
  }, [])

  return { sessao, carregando, trocarCasa }
}
