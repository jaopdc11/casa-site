// Estado compartilhado da casa: aparelhos, presets e horários; para admin,
// também moradores e grupos de acesso.
//
// Uma fonte só, porque as telas se cruzam (Início usa presets, Presets aplica
// na luz, Horários precisa do aparelho). Quem mantém fresco:
// - SSE (lib/eventos.ts): 'estado' entra direto; 'horarios'/'presets'
//   releem a lista correspondente; 'aparelhos' (acesso mudou, luz nova) relê
//   tudo o que depende de quem controla o quê;
// - foco: voltar para o app relê tudo (o celular derruba o SSE em segundo plano).
//
// Vive dentro de uma casa e de uma pessoa: o App remonta o provedor ao trocar
// de casa, e tudo começa do zero.

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { atualizarAparelhos, controlaveis, listarAparelhos } from '@/features/luz/luz.queries'
import { listarPresets } from '@/features/presets/presets.queries'
import { listarHorarios } from '@/features/horarios/horarios.queries'
import { listarGruposAcesso, listarMoradores } from '@/features/casa/casa.queries'
import type { Usuario } from './api'
import { comAtraso, ouvirCasa, reabrirSeFechado } from './eventos'
import type { Aparelho, Estado, GrupoAcesso, Horario, Morador, Preset } from './tipos'

export type Recurso<T> = {
  dados: T | null
  erro: string | null
  carregando: boolean
}

type Nome = 'aparelhos' | 'presets' | 'horarios' | 'moradores' | 'gruposAcesso'

type Ctx = {
  aparelhos: Recurso<Aparelho[]>
  presets: Recurso<Preset[]>
  horarios: Recurso<Horario[]>
  /** só admin (para os demais fica vazio, sem ir à rede) */
  moradores: Recurso<Morador[]>
  gruposAcesso: Recurso<GrupoAcesso[]>
  recarregar: (n: Nome) => Promise<void>
  recarregarTudo: () => void
  /** acesso mudou: relê luzes, presets, horários e (admin) moradores e grupos */
  recarregarAcesso: () => void
  /** luzes raiz que a pessoa comanda (null = carregando) */
  luzes: Aparelho[] | null
  /** a luz escolhida no Início: a última que a pessoa usou, ou a primeira */
  luzEscolhida: string | null
  escolherLuz: (id: string) => void
  /** troca o estado de um aparelho na hora (SSE, UI otimista, rollback) */
  aplicarEstado: (aparelhoId: string, estado: Estado | null) => void
  /** mexe na lista de horários sem ir à rede (UI otimista) */
  mudarHorarios: (fn: (l: Horario[]) => Horario[]) => void
  mudarPresets: (fn: (l: Preset[]) => Preset[]) => void
}

const ContextoCasa = createContext<Ctx | null>(null)

export function useCasa(): Ctx {
  const c = useContext(ContextoCasa)
  if (!c) throw new Error('useCasa fora do ProvedorCasa')
  return c
}

const VAZIO = { dados: null, erro: null, carregando: true }

function useRecurso<T>(buscar: () => Promise<T>) {
  const [r, setR] = useState<Recurso<T>>(VAZIO)
  // resposta velha que chega depois de uma nova é descartada
  const seq = useRef(0)
  const carregar = useCallback(async () => {
    const n = ++seq.current
    setR((a) => ({ ...a, carregando: a.dados === null }))
    try {
      const dados = await buscar()
      if (n === seq.current) setR({ dados, erro: null, carregando: false })
    } catch (e) {
      if (n === seq.current)
        setR((a) => ({ ...a, erro: e instanceof Error ? e.message : 'Falha ao carregar.', carregando: false }))
    }
  }, [buscar])
  const mudar = useCallback((fn: (d: T) => T) => setR((a) => (a.dados === null ? a : { ...a, dados: fn(a.dados) })), [])
  return [r, carregar, mudar] as const
}

// Última luz escolhida no Início, por pessoa e por casa. Conveniência: sem storage, vale a primeira.
function lerLuzSalva(chave: string): string | null {
  try {
    return localStorage.getItem(chave)
  } catch {
    return null
  }
}

export function ProvedorCasa({ usuario, children }: { usuario: Usuario; children: ReactNode }) {
  const admin = usuario.admin
  const [aparelhos, carregarAparelhos, mudarAparelhos] = useRecurso(listarAparelhos)
  const [presets, carregarPresets, mudarPresets] = useRecurso(listarPresets)
  const [horarios, carregarHorarios, mudarHorarios] = useRecurso(listarHorarios)
  const [moradores, carregarMoradoresApi] = useRecurso(listarMoradores)
  const [gruposAcesso, carregarGruposApi] = useRecurso(listarGruposAcesso)

  // quem não é admin levaria 403: nem pergunta
  const carregarMoradores = useCallback(async () => {
    if (admin) await carregarMoradoresApi()
  }, [admin, carregarMoradoresApi])
  const carregarGrupos = useCallback(async () => {
    if (admin) await carregarGruposApi()
  }, [admin, carregarGruposApi])

  const recarregar = useCallback(
    (n: Nome) =>
      ({
        aparelhos: carregarAparelhos,
        presets: carregarPresets,
        horarios: carregarHorarios,
        moradores: carregarMoradores,
        gruposAcesso: carregarGrupos,
      })[n](),
    [carregarAparelhos, carregarPresets, carregarHorarios, carregarMoradores, carregarGrupos],
  )

  const recarregarAcesso = useCallback(() => {
    void carregarAparelhos()
    void carregarPresets()
    void carregarHorarios()
    void carregarMoradores()
    void carregarGrupos()
  }, [carregarAparelhos, carregarPresets, carregarHorarios, carregarMoradores, carregarGrupos])

  // Luz escolhida: guardada por pessoa e casa; se sumiu da lista (perdeu o acesso), vale a primeira.
  const chaveLuz = `casa:luz:${usuario.id}:${usuario.casa?.id ?? 0}`
  const [luzSalva, setLuzSalva] = useState<string | null>(() => lerLuzSalva(chaveLuz))
  const luzes = useMemo(() => (aparelhos.dados ? controlaveis(aparelhos.dados) : null), [aparelhos.dados])
  const luzEscolhida = useMemo(() => {
    if (!luzes || luzes.length === 0) return null
    return luzes.some((a) => a.id === luzSalva) ? luzSalva : luzes[0]!.id
  }, [luzes, luzSalva])
  const escolherLuz = useCallback(
    (id: string) => {
      setLuzSalva(id)
      try {
        localStorage.setItem(chaveLuz, id)
      } catch {
        /* segue na memória */
      }
    },
    [chaveLuz],
  )

  const aplicarEstado = useCallback(
    (id: string, estado: Estado | null) => mudarAparelhos((l) => l.map((a) => (a.id === id ? { ...a, estado } : a))),
    [mudarAparelhos],
  )

  // O estado guardado pode ter até um ciclo de polling de atraso (alguém mexeu no interruptor):
  // depois da lista, pede a leitura de verdade, senão o botão manda o contrário do que se vê.
  const lerAgora = useCallback(async () => {
    try {
      const l = await atualizarAparelhos()
      l.forEach((a) => aplicarEstado(a.id, a.estado))
    } catch {
      // sem leitura ao vivo fica o estado guardado; o polling corrige depois
    }
  }, [aplicarEstado])

  const recarregarTudo = useCallback(() => {
    void carregarAparelhos().then(lerAgora)
    void carregarPresets()
    void carregarHorarios()
    void carregarMoradores()
    void carregarGrupos()
  }, [carregarAparelhos, carregarPresets, carregarHorarios, carregarMoradores, carregarGrupos, lerAgora])

  useEffect(() => {
    recarregarTudo()
  }, [recarregarTudo])

  // Tempo real. Rajadas (o agendador dispara e gera horário + evento + estado)
  // viram uma releitura só por lista.
  useEffect(() => {
    const atrasos = {
      horarios: comAtraso(() => void carregarHorarios()),
      presets: comAtraso(() => void carregarPresets()),
      aparelhos: comAtraso(recarregarAcesso),
    }
    const parar = ouvirCasa((e) => {
      if (e.tipo === 'estado') aplicarEstado(e.aparelho_id, e.estado)
      else if (e.tipo !== 'eventos') atrasos[e.tipo].chamar()
    })
    return () => {
      parar()
      Object.values(atrasos).forEach((a) => a.cancelar())
    }
  }, [aplicarEstado, carregarHorarios, carregarPresets, recarregarAcesso])

  // Voltou para o app (troca de aba, desbloqueou o celular): relê tudo.
  useEffect(() => {
    const atraso = comAtraso(() => {
      reabrirSeFechado()
      recarregarTudo()
    }, 150)
    const visivel = () => {
      if (document.visibilityState === 'visible') atraso.chamar()
    }
    document.addEventListener('visibilitychange', visivel)
    window.addEventListener('focus', atraso.chamar)
    return () => {
      document.removeEventListener('visibilitychange', visivel)
      window.removeEventListener('focus', atraso.chamar)
      atraso.cancelar()
    }
  }, [recarregarTudo])

  const valor = useMemo<Ctx>(
    () => ({
      aparelhos,
      presets,
      horarios,
      moradores,
      gruposAcesso,
      recarregar,
      recarregarTudo,
      recarregarAcesso,
      luzes,
      luzEscolhida,
      escolherLuz,
      aplicarEstado,
      mudarHorarios,
      mudarPresets,
    }),
    [
      aparelhos,
      presets,
      horarios,
      moradores,
      gruposAcesso,
      recarregar,
      recarregarTudo,
      recarregarAcesso,
      luzes,
      luzEscolhida,
      escolherLuz,
      aplicarEstado,
      mudarHorarios,
      mudarPresets,
    ],
  )

  return <ContextoCasa.Provider value={valor}>{children}</ContextoCasa.Provider>
}
