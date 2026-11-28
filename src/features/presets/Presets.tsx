import { useMemo, useState } from 'react'
import { Aviso, Botao, BotaoIcone, CabecalhoTela, Cartao, Esqueleto, Icone, Sheet, TituloSecao, Vazio, useToast, vibrar } from '@/design'
import { useCasa } from '@/lib/casa'
import type { Aparelho, Preset } from '@/lib/tipos'
import { useComandoLuz } from '@/features/luz/useComandoLuz'
import { FormPreset } from './FormPreset'
import { amostraDoPreset, descreverPreset } from './descricao'
import { excluirPreset } from './presets.queries'

/**
 * Presets: visuais salvos com nome, cada um de uma luz. Agrupados por luz;
 * aplicar manda para a luz dona; criar só salva.
 */
export function Presets() {
  const casa = useCasa()
  const toast = useToast()
  const { aplicarPreset } = useComandoLuz()
  const { presets, luzes } = casa
  // undefined = fechado; null = sem luz definida (vale a escolhida no Início)
  const [criandoPara, setCriandoPara] = useState<string | null | undefined>(undefined)
  const [excluindo, setExcluindo] = useState<Preset | null>(null)
  const [ocupadoExclusao, setOcupadoExclusao] = useState(false)
  const [aplicando, setAplicando] = useState<number | null>(null)

  // Uma seção por luz que a pessoa comanda, na ordem da lista de luzes.
  const secoes = useMemo(() => {
    if (!luzes || !presets.dados) return null
    const porLuz = new Map<string, Preset[]>()
    for (const p of presets.dados) porLuz.set(p.aparelho_id, [...(porLuz.get(p.aparelho_id) ?? []), p])
    return luzes.map((luz) => ({ luz, presets: porLuz.get(luz.id) ?? [] }))
  }, [luzes, presets.dados])
  const total = useMemo(() => secoes?.reduce((n, s) => n + s.presets.length, 0) ?? 0, [secoes])
  const unica = luzes?.length === 1 ? luzes[0]! : null
  const semLuz = luzes !== null && luzes.length === 0

  async function aplicar(luz: Aparelho, p: Preset) {
    setAplicando(p.id)
    await aplicarPreset(luz, p, `${p.nome} aplicado`)
    setAplicando(null)
  }

  const grade = (luz: Aparelho, lista: Preset[]) => (
    <div className="cascata grid grid-cols-2 gap-3 lg:grid-cols-3">
      {lista.map((p) => (
        <Cartao key={p.id} semPadding className="flex flex-col overflow-hidden">
          <div className="h-24 border-b border-borda" style={{ backgroundColor: amostraDoPreset(p) }} aria-hidden />
          <div className="flex flex-1 flex-col p-3.5">
            <p className="truncate font-display text-sm font-semibold text-texto">{p.nome}</p>
            <p className="mt-0.5 truncate text-xs text-tenue">{descreverPreset(p)}</p>
            <div className="mt-3 flex items-center gap-1">
              <Botao tamanho="sm" variante="secundario" className="flex-1" carregando={aplicando === p.id} onClick={() => void aplicar(luz, p)}>
                Aplicar
              </Botao>
              <BotaoIcone rotulo={`Excluir ${p.nome}`} onClick={() => setExcluindo(p)} className="-mr-1.5">
                <Icone n="trash" className="h-[18px] w-[18px]" />
              </BotaoIcone>
            </div>
          </div>
        </Cartao>
      ))}
    </div>
  )

  async function confirmarExclusao() {
    if (!excluindo) return
    setOcupadoExclusao(true)
    try {
      await excluirPreset(excluindo.id)
      casa.mudarPresets((l) => l.filter((x) => x.id !== excluindo.id))
      vibrar('aviso')
      toast.mostrar('Preset excluído')
      setExcluindo(null)
    } catch (e) {
      toast.mostrar(e instanceof Error ? e.message : 'Não foi possível excluir o preset.', { tom: 'erro' })
    } finally {
      setOcupadoExclusao(false)
    }
  }

  return (
    <div>
      <CabecalhoTela
        titulo="Presets"
        descricao={
          unica ? `Visuais salvos, aplicados em ${unica.nome.toLowerCase()}.` : 'Visuais salvos de cada luz, aplicados com um toque.'
        }
        acao={
          <Botao tamanho="sm" icone={<Icone n="plus" />} onClick={() => setCriandoPara(null)} disabled={!luzes || semLuz}>
            Novo
          </Botao>
        }
      />

      {presets.erro && (
        <Aviso className="mb-4" aoTentarDeNovo={() => void casa.recarregar('presets')}>
          {presets.erro}
        </Aviso>
      )}

      {casa.aparelhos.erro && !luzes && (
        <Aviso className="mb-4" aoTentarDeNovo={() => void casa.recarregar('aparelhos')}>
          {casa.aparelhos.erro}
        </Aviso>
      )}

      {semLuz ? (
        <Vazio
          icone="lock"
          titulo="Nenhuma luz disponível para você."
          descricao="Cada preset pertence a uma luz. Quando uma luz for liberada para você, os presets dela aparecem aqui."
        />
      ) : !secoes ? (
        presets.erro || casa.aparelhos.erro ? null : (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3" aria-busy="true">
            {Array.from({ length: 4 }, (_, i) => (
              <Cartao key={i} semPadding className="overflow-hidden">
                <Esqueleto className="h-24 w-full rounded-none" />
                <div className="space-y-2 p-4">
                  <Esqueleto className="h-4 w-3/4" />
                  <Esqueleto className="h-3 w-1/2" />
                  <Esqueleto className="mt-3 h-9 w-full rounded-card" />
                </div>
              </Cartao>
            ))}
          </div>
        )
      ) : total === 0 ? (
        <Vazio
          icone="palette"
          titulo="Nenhum preset salvo."
          descricao="Salve combinações de cor e brilho para usar com um toque, aqui ou no Início."
          acao={
            <Botao icone={<Icone n="plus" />} onClick={() => setCriandoPara(null)}>
              Criar preset
            </Botao>
          }
        />
      ) : unica ? (
        grade(unica, secoes[0]!.presets)
      ) : (
        <div className="space-y-6">
          {secoes.map(({ luz, presets: lista }) => (
            <section key={luz.id}>
              <TituloSecao
                selo={`${lista.length} ${lista.length === 1 ? 'preset' : 'presets'}`}
                titulo={luz.nome}
                acao={
                  <Botao tamanho="sm" variante="fantasma" icone={<Icone n="plus" />} onClick={() => setCriandoPara(luz.id)}>
                    Novo
                  </Botao>
                }
              />
              {lista.length > 0 ? (
                grade(luz, lista)
              ) : (
                <Cartao>
                  <p className="text-sm text-suave">Nenhum preset salvo para esta luz.</p>
                </Cartao>
              )}
            </section>
          ))}
        </div>
      )}

      <FormPreset aberto={criandoPara !== undefined} aparelhoInicial={criandoPara ?? null} aoFechar={() => setCriandoPara(undefined)} />

      <Sheet
        aberto={!!excluindo}
        aoFechar={() => setExcluindo(null)}
        selo="Presets"
        titulo="Excluir preset?"
        largura="sm"
        rodape={
          <>
            <Botao variante="fantasma" className="flex-1" onClick={() => setExcluindo(null)}>
              Manter
            </Botao>
            <Botao variante="perigo" className="flex-1" carregando={ocupadoExclusao} onClick={() => void confirmarExclusao()}>
              Excluir
            </Botao>
          </>
        }
      >
        {excluindo && (
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 shrink-0 rounded-[10px] ring-1 ring-inset ring-black/10" style={{ backgroundColor: amostraDoPreset(excluindo) }} />
            <p className="text-sm text-suave">
              <span className="font-medium text-texto">{excluindo.nome}</span> deixará de aparecer aqui e no Início. Esta ação não pode ser desfeita.
            </p>
          </div>
        )}
      </Sheet>
    </div>
  )
}
