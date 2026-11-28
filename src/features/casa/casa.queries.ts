import { api } from '@/lib/api'
import type { GrupoAcesso, GrupoAcessoEdicao, GrupoAcessoNovo, Morador, MoradorEdicao, MoradorNovo } from '@/lib/tipos'

// Administração da casa em uso (X-Casa). Tudo aqui é só admin: 403 para os demais.

export const listarMoradores = () => api.get<Morador[]>('/moradores')
/** 409 = o e-mail já mora na casa ou o telefone é de outra pessoa. */
export const criarMorador = (m: MoradorNovo) => api.post<Morador>('/moradores', m)
export const editarMorador = (id: number, m: MoradorEdicao) => api.patch<Morador>(`/moradores/${id}`, m)
/** 400 = remover a si mesmo ou o último admin. */
export const removerMorador = (id: number) => api.del<null>(`/moradores/${id}`)

export const listarGruposAcesso = () => api.get<GrupoAcesso[]>('/grupos-acesso')
export const criarGrupoAcesso = (g: GrupoAcessoNovo) => api.post<GrupoAcesso>('/grupos-acesso', g)
export const editarGrupoAcesso = (id: number, g: GrupoAcessoEdicao) => api.patch<GrupoAcesso>(`/grupos-acesso/${id}`, g)
/** 409 = alguma luz privada ainda usa o grupo. */
export const excluirGrupoAcesso = (id: number) => api.del<null>(`/grupos-acesso/${id}`)
