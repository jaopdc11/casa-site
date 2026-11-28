import { useEffect, useMemo, useState } from 'react'
import { Aviso, Avatar, Botao, Campo, Icone, Sheet, cx, useToast, vibrar } from '@/design'
import { useCasa } from '@/lib/casa'
import type { GrupoAcesso } from '@/lib/tipos'
import { criarGrupoAcesso, editarGrupoAcesso, excluirGrupoAcesso } from './casa.queries'
import { contar, juntarNomes, nomeDoMorador, porNome } from './formato'

type Props = {
  aberto: boolean
  aoFechar: () => void
  /** null = novo */
  grupo: GrupoAcesso | null
}

/**
 * Criar ou editar grupo de acesso: nome e membros (escolhidos entre os
 * moradores). Excluir pede confirmação no próprio Sheet e fica bloqueado
 * enquanto alguma luz privada usar o grupo.
 */
export function FormGrupo({ aberto, aoFechar, grupo }: Props) {
  const toast = useToast()
  const casa = useCasa()
  const editando = !!grupo
  const moradores = useMemo(() => (casa.moradores.dados ? [...casa.moradores.dados].sort(porNome) : []), [casa.moradores.dados])
  const nomesLuzes = useMemo(() => new Map((casa.aparelhos.dados ?? []).map((a) => [a.id, a.nome])), [casa.aparelhos.dados])
  const emUso = grupo ? grupo.aparelhos.map((id) => nomesLuzes.get(id) ?? id) : []

  const [nome, setNome] = useState('')
  const [membros, setMembros] = useState<number[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false)

  useEffect(() => {
    if (!aberto) return
    setNome(grupo?.nome ?? '')
    setMembros(grupo?.membros ?? [])
    setErro(null)
    setSalvando(false)
    setConfirmandoExclusao(false)
  }, [aberto, grupo])

  function alternar(id: number) {
    vibrar('leve')
    setMembros((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]))
  }

  async function salvar() {
    const n = nome.trim().replace(/\s+/g, ' ')
    if (!n) return setErro('Dê um nome ao grupo.')
    setErro(null)
    setSalvando(true)
    try {
      if (grupo) await editarGrupoAcesso(grupo.id, { nome: n, membros })
      else await criarGrupoAcesso({ nome: n, membros })
      vibrar('sucesso')
      toast.mostrar(editando ? 'Grupo atualizado' : 'Grupo criado')
      // membros mudam quem controla as luzes privadas (inclusive a pessoa logada)
      casa.recarregarAcesso()
      aoFechar()
    } catch (e) {
      vibrar('erro')
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar o grupo.')
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!grupo) return
    setSalvando(true)
    try {
      await excluirGrupoAcesso(grupo.id)
      vibrar('aviso')
      toast.mostrar('Grupo excluído')
      casa.recarregarAcesso()
      aoFechar()
    } catch (e) {
      vibrar('erro')
      setErro(e instanceof Error ? e.message : 'Não foi possível excluir o grupo.')
      setSalvando(false)
    }
  }

  if (confirmandoExclusao && grupo) {
    return (
      <Sheet
        aberto={aberto}
        aoFechar={aoFechar}
        selo="Grupos de acesso"
        titulo="Excluir grupo?"
        largura="sm"
        rodape={
          <>
            <Botao variante="fantasma" className="flex-1" onClick={() => setConfirmandoExclusao(false)}>
              Manter
            </Botao>
            <Botao variante="perigo" className="flex-1" carregando={salvando} onClick={() => void excluir()}>
              Excluir
            </Botao>
          </>
        }
      >
        <p className="text-sm text-suave">
          O grupo <span className="font-medium text-texto">{grupo.nome}</span> deixará de existir. Os moradores continuam na casa. Esta ação não pode
          ser desfeita.
        </p>
        {erro && <Aviso className="mt-4">{erro}</Aviso>}
      </Sheet>
    )
  }

  return (
    <Sheet
      aberto={aberto}
      aoFechar={aoFechar}
      selo="Grupos de acesso"
      titulo={editando ? 'Editar grupo' : 'Novo grupo'}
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
        <Campo rotulo="Nome" value={nome} maxLength={60} autoComplete="off" onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Quarto do casal" />

        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <span className="text-xs font-medium text-suave">Membros</span>
            <span className="text-xs text-tenue">{contar(membros.length, 'selecionado', 'selecionados')}</span>
          </div>
          {casa.moradores.erro && !casa.moradores.dados ? (
            <Aviso aoTentarDeNovo={() => void casa.recarregar('moradores')}>{casa.moradores.erro}</Aviso>
          ) : (
            <ul className="divide-y divide-borda overflow-hidden rounded-card border border-borda bg-campo" role="group" aria-label="Membros">
              {moradores.map((m) => {
                const on = membros.includes(m.id)
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => alternar(m.id)}
                      className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left transition-colors duration-150 hover:bg-superficie-alta/50"
                    >
                      <Avatar nome={nomeDoMorador(m)} destaque={on} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-texto">{nomeDoMorador(m)}</span>
                        <span className="block truncate text-xs text-tenue">{m.email}</span>
                      </span>
                      <span
                        className={cx(
                          'flex h-6 w-6 shrink-0 items-center justify-center rounded-[8px] border transition-colors duration-150',
                          on ? 'border-acento bg-acento text-sobre-acento' : 'border-borda-forte',
                        )}
                        aria-hidden
                      >
                        {on && <Icone n="check" className="h-4 w-4 animate-pop" />}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        {erro && <Aviso className="animate-fade">{erro}</Aviso>}

        {editando && (
          <div>
            <Botao variante="perigo" cheio icone={<Icone n="trash" />} disabled={emUso.length > 0} onClick={() => setConfirmandoExclusao(true)}>
              Excluir grupo
            </Botao>
            {emUso.length > 0 && (
              <p className="mt-2 text-center text-xs text-tenue">
                Em uso por {juntarNomes(emUso)}. Para excluir o grupo,{' '}
                {emUso.length === 1 ? 'torne essa luz pública ou associe-a' : 'torne essas luzes públicas ou associe-as'} a outro grupo na seção
                Luzes.
              </p>
            )}
          </div>
        )}
      </form>
    </Sheet>
  )
}
