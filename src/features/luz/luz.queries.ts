import { api } from '@/lib/api'
import type { AcessoAparelho, Aparelho, Comando, RespostaComando } from '@/lib/tipos'

export const listarAparelhos = () => api.get<Aparelho[]>('/aparelhos')

/** Lê todas as lâmpadas na nuvem agora: pega o que mudou pelo interruptor ou pelo app da Tuya. */
export const atualizarAparelhos = () => api.post<Aparelho[]>('/aparelhos/atualizar', {})

/** 502 = a lâmpada (ou a nuvem dela) não respondeu. */
export const comandar = (aparelhoId: string, c: Comando) =>
  api.post<RespostaComando>(`/aparelhos/${encodeURIComponent(aparelhoId)}/comando`, c)

/** Só os aparelhos que a gente nomeia no dia a dia (não membros de grupo). */
export const raizes = (lista: Aparelho[]) => lista.filter((a) => a.grupos.length === 0)

/** Raízes que a pessoa comanda (fora as privadas de outro grupo, que o admin só enxerga). */
export const controlaveis = (lista: Aparelho[]) => raizes(lista).filter((a) => a.nivel !== 'status')

/** Só admin, só raiz. Privado exige um grupo de acesso da casa. */
export const mudarAcesso = (aparelhoId: string, a: AcessoAparelho) =>
  api.put<unknown>(`/aparelhos/${encodeURIComponent(aparelhoId)}/acesso`, a)
