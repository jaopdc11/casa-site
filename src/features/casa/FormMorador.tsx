import { useEffect, useState } from 'react'
import { Aviso, Botao, Campo, Icone, Interruptor, Sheet, useToast, vibrar } from '@/design'
import type { Usuario } from '@/lib/api'
import { useCasa } from '@/lib/casa'
import type { Morador, MoradorEdicao } from '@/lib/tipos'
import { criarMorador, editarMorador, removerMorador } from './casa.queries'
import { digitos, formatarTelefone, nomeDoMorador } from './formato'

type Props = {
  aberto: boolean
  aoFechar: () => void
  /** null = novo */
  morador: Morador | null
  usuario: Usuario
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Cadastrar ou editar morador num Sheet; remover pede confirmação no próprio
 * Sheet. A pessoa logada não remove a si mesma nem tira o próprio admin.
 */
export function FormMorador({ aberto, aoFechar, morador, usuario }: Props) {
  const toast = useToast()
  const casa = useCasa()
  const editando = !!morador
  const voce = morador?.id === usuario.id

  const [email, setEmail] = useState('')
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [admin, setAdmin] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const [confirmandoRemocao, setConfirmandoRemocao] = useState(false)

  // Toda abertura começa do zero (novo) ou do morador (editar).
  useEffect(() => {
    if (!aberto) return
    setEmail(morador?.email ?? '')
    setNome(morador?.nome ?? '')
    setTelefone(formatarTelefone(morador?.telefone))
    setAdmin(morador?.admin ?? false)
    setErro(null)
    setSalvando(false)
    setConfirmandoRemocao(false)
  }, [aberto, morador])

  async function salvar() {
    const n = nome.trim().replace(/\s+/g, ' ')
    const e = email.trim().toLowerCase()
    const tel = telefone.trim()
    if (!editando && !EMAIL.test(e)) return setErro('Informe um e-mail válido.')
    if (!n) return setErro('Informe o nome.')
    if (tel && (digitos(tel).length < 10 || digitos(tel).length > 13)) return setErro('Informe o telefone com DDD.')
    setErro(null)
    setSalvando(true)
    try {
      if (!morador) {
        await criarMorador({ email: e, nome: n, admin, ...(tel ? { telefone: tel } : {}) })
      } else {
        // só o que mudou; telefone "" apaga
        const corpo: MoradorEdicao = {}
        if (n !== (morador.nome ?? '')) corpo.nome = n
        if (digitos(tel) !== digitos(morador.telefone ?? '')) corpo.telefone = tel
        if (!voce && admin !== morador.admin) corpo.admin = admin
        if (Object.keys(corpo).length > 0) await editarMorador(morador.id, corpo)
      }
      vibrar('sucesso')
      toast.mostrar(editando ? 'Morador atualizado' : 'Morador cadastrado')
      void casa.recarregar('moradores')
      aoFechar()
    } catch (err) {
      vibrar('erro')
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar o morador.')
      setSalvando(false)
    }
  }

  async function remover() {
    if (!morador || voce) return
    setSalvando(true)
    try {
      await removerMorador(morador.id)
      vibrar('aviso')
      toast.mostrar('Morador removido')
      // saiu dos grupos junto
      void casa.recarregar('moradores')
      void casa.recarregar('gruposAcesso')
      aoFechar()
    } catch (err) {
      vibrar('erro')
      setErro(err instanceof Error ? err.message : 'Não foi possível remover o morador.')
      setSalvando(false)
    }
  }

  if (confirmandoRemocao && morador) {
    return (
      <Sheet
        aberto={aberto}
        aoFechar={aoFechar}
        selo="Moradores"
        titulo="Remover morador?"
        largura="sm"
        rodape={
          <>
            <Botao variante="fantasma" className="flex-1" onClick={() => setConfirmandoRemocao(false)}>
              Manter
            </Botao>
            <Botao variante="perigo" className="flex-1" carregando={salvando} onClick={() => void remover()}>
              Remover
            </Botao>
          </>
        }
      >
        <p className="text-sm text-suave">
          <span className="font-medium text-texto">{nomeDoMorador(morador)}</span> perderá o acesso a esta casa e sairá de todos os grupos de acesso.
          Esta ação não pode ser desfeita.
        </p>
        {erro && <Aviso className="mt-4">{erro}</Aviso>}
      </Sheet>
    )
  }

  return (
    <Sheet
      aberto={aberto}
      aoFechar={aoFechar}
      selo="Moradores"
      titulo={editando ? 'Editar morador' : 'Novo morador'}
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
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault()
          void salvar()
        }}
      >
        <Campo
          rotulo="E-mail"
          type="email"
          inputMode="email"
          autoComplete="off"
          value={email}
          disabled={editando}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="nome@exemplo.com"
          ajuda={editando ? 'O e-mail não pode ser alterado.' : 'O acesso é feito com um código enviado para este e-mail.'}
        />
        <Campo rotulo="Nome" value={nome} maxLength={80} autoComplete="off" onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Maria Silva" />
        <Campo
          rotulo="Telefone"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          value={telefone}
          onChange={(e) => setTelefone(e.target.value)}
          placeholder="(11) 98765-4321"
          className="font-mono"
          ajuda={editando ? 'Opcional. Deixe em branco para remover.' : 'Opcional. Pode ser informado em qualquer formato.'}
        />

        <div className="flex items-center justify-between gap-3 border-t border-borda pt-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-texto">Administrador</p>
            <p className="text-xs text-tenue">
              {voce ? 'Você não pode remover o próprio acesso de administrador.' : 'Gerencia moradores, grupos de acesso e permissões das luzes.'}
            </p>
          </div>
          <Interruptor ligado={admin} aoMudar={setAdmin} rotulo="Administrador" desabilitado={voce} />
        </div>

        {erro && <Aviso className="animate-fade">{erro}</Aviso>}

        {editando && (
          <div>
            <Botao variante="perigo" cheio icone={<Icone n="trash" />} disabled={voce} onClick={() => setConfirmandoRemocao(true)}>
              Remover morador
            </Botao>
            {voce && <p className="mt-2 text-center text-xs text-tenue">Você não pode remover a si mesmo da casa.</p>}
          </div>
        )}
      </form>
    </Sheet>
  )
}
