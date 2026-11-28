import { api } from '@/lib/api'
import type { Preset, PresetNovo, RespostaComando } from '@/lib/tipos'

/** Todos os presets das luzes que a pessoa controla; `aparelho` filtra por uma luz. */
export const listarPresets = () => api.get<Preset[]>('/presets')
export const criarPreset = (p: PresetNovo) => api.post<Preset>('/presets', p)
export const excluirPreset = (id: number) => api.del<null>(`/presets/${id}`)
/** Aplica na luz dona do preset. */
export const aplicarPreset = (id: number) => api.post<RespostaComando>(`/presets/${id}/aplicar`)
