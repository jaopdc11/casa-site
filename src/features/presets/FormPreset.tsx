import { useEffect, useState } from 'react'
import { Aviso, Botao, Campo, Rotulo, Select, Sheet, useToast, vibrar } from '@/design'
import { useCasa } from '@/lib/casa'
import type { PresetNovo } from '@/lib/tipos'
import { BrilhoOpcional, SeletorVisual, type ModoVisual } from '@/features/luz/SeletorVisual'
import { criarPreset } from './presets.queries'
import { amostraDoPreset, descreverPreset } from './descricao'

type Props = {
  aberto: boolean
  aoFechar: () => void
  /** luz já escolhida (botão da seção da luz); sem ela, vale a luz escolhida no Início */
  aparelhoInicial?: string | null
}

/**
 * Criar preset: luz dona, nome, branco (temperatura) ou cor, brilho opcional.
 * Prévia ao vivo. Só as luzes que a pessoa comanda.
 */
export function FormPreset({ aberto, aoFechar, aparelhoInicial = null }: Props) {
  const toast = useToast()
  const casa = useCasa()
  const luzes = casa.luzes ?? []
  const [luz, setLuz] = useState<string>('')
  const [nome, setNome] = useState('')
  const [modo, setModo] = useState<Exclude<ModoVisual, 'manter'>>('branco')
  const [temperatura, setTemperatura] = useState(25)
  const [cor, setCor] = useState('#ff6600')
  const [definirBrilho, setDefinirBrilho] = useState(true)
  const [brilho, setBrilho] = useState(60)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!aberto) return
    setLuz(aparelhoInicial ?? casa.luzEscolhida ?? '')
    setNome('')
    setModo('branco')
    setTemperatura(25)
    setCor('#ff6600')
    setDefinirBrilho(true)
    setBrilho(60)
    setErro(null)
    setSalvando(false)
    // só na abertura: a luz escolhida mudar com o formulário aberto não mexe na escolha
  }, [aberto])

  const previa = { cor: modo === 'cor' ? cor : null, temperatura: modo === 'branco' ? temperatura : null, brilho: definirBrilho ? brilho : null }

  async function salvar() {
    const n = nome.trim().replace(/\s+/g, ' ')
    if (!luzes.some((a) => a.id === luz)) return setErro('Escolha a luz do preset.')
    if (!n) return setErro('Dê um nome ao preset.')
    setErro(null)
    setSalvando(true)
    const corpo: PresetNovo = { aparelho_id: luz, nome: n }
    if (modo === 'cor') corpo.cor = cor
    else corpo.temperatura = temperatura
    if (definirBrilho) corpo.brilho = brilho
    try {
      const p = await criarPreset(corpo)
      casa.mudarPresets((l) => [...l.filter((x) => x.id !== p.id), p].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')))
      vibrar('sucesso')
      toast.mostrar('Preset salvo')
      aoFechar()
    } catch (e) {
      vibrar('erro')
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar o preset.')
      setSalvando(false)
    }
  }

  return (
    <Sheet
      aberto={aberto}
      aoFechar={aoFechar}
      selo="Presets"
      titulo="Novo preset"
      rodape={
        <>
          <Botao variante="fantasma" className="flex-1" onClick={aoFechar}>
            Cancelar
          </Botao>
          <Botao className="flex-1" carregando={salvando} onClick={() => void salvar()}>
            Salvar
          </Botao>
        </>
      }
    >
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault()
          void salvar()
        }}
      >
        <div className="flex items-center gap-4 rounded-card border border-borda bg-campo p-3">
          <span
            className="h-14 w-14 shrink-0 rounded-[12px] ring-1 ring-inset ring-black/10 transition-colors duration-200 ease-suave"
            style={{ backgroundColor: amostraDoPreset(previa) }}
            aria-hidden
          />
          <div className="min-w-0">
            <p className="truncate font-display text-base font-semibold text-texto">{nome.trim() || 'Sem nome'}</p>
            <p className="truncate text-sm text-suave">{descreverPreset(previa)}</p>
          </div>
        </div>

        {luzes.length > 1 && (
          <Select rotulo="Luz" value={luz} onChange={(e) => setLuz(e.target.value)} ajuda="O preset aparece apenas nesta luz.">
            {luzes.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nome}
              </option>
            ))}
          </Select>
        )}

        <Campo rotulo="Nome" value={nome} maxLength={40} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Leitura noturna" autoComplete="off" />

        <div>
          <Rotulo>Visual</Rotulo>
          <SeletorVisual
            modo={modo}
            aoMudarModo={(m) => setModo(m === 'cor' ? 'cor' : 'branco')}
            temperatura={temperatura}
            aoMudarTemperatura={setTemperatura}
            cor={cor}
            aoMudarCor={setCor}
          />
        </div>

        <BrilhoOpcional
          ativo={definirBrilho}
          aoAtivar={setDefinirBrilho}
          brilho={brilho}
          aoMudar={setBrilho}
          ajuda="Sem isso, o preset mantém o brilho atual."
        />

        {erro && <Aviso className="animate-fade">{erro}</Aviso>}
      </form>
    </Sheet>
  )
}
