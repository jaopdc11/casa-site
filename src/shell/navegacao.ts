import type { NomeIcone } from '@/lib/icones'

// Todas as vistas do app. Cabem as cinco na nav inferior; no desktop, na sidebar.
// "Casa" só existe para o admin da casa em uso; os demais veem quatro.
export type Vista = 'inicio' | 'horarios' | 'presets' | 'casa' | 'ajustes'

export type ItemVista = { id: Vista; rotulo: string; icone: NomeIcone; descricao: string; soAdmin?: boolean }

export const ABAS: ItemVista[] = [
  { id: 'inicio', rotulo: 'Início', icone: 'lampada', descricao: 'Luz e controles' },
  { id: 'horarios', rotulo: 'Horários', icone: 'clock', descricao: 'Acender e apagar sozinha' },
  { id: 'presets', rotulo: 'Presets', icone: 'palette', descricao: 'Visuais salvos' },
  { id: 'casa', rotulo: 'Casa', icone: 'home', descricao: 'Moradores e acesso às luzes', soAdmin: true },
  { id: 'ajustes', rotulo: 'Ajustes', icone: 'settings', descricao: 'Tema e conta' },
]

/** As abas que esta pessoa vê. */
export function abasPara(admin: boolean): ItemVista[] {
  return ABAS.filter((a) => !a.soAdmin || admin)
}

export function rotuloDe(v: Vista): string {
  return ABAS.find((i) => i.id === v)?.rotulo ?? ''
}
