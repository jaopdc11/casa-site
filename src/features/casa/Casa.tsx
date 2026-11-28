import { useState } from 'react'
import { Botao, CabecalhoTela, Icone, Tabs } from '@/design'
import type { Usuario } from '@/lib/api'
import { useCasa } from '@/lib/casa'
import type { GrupoAcesso, Morador } from '@/lib/tipos'
import { raizes } from '@/features/luz/luz.queries'
import { FormGrupo } from './FormGrupo'
import { FormMorador } from './FormMorador'
import { SecaoGrupos } from './SecaoGrupos'
import { SecaoLuzes } from './SecaoLuzes'
import { SecaoMoradores } from './SecaoMoradores'

type Secao = 'moradores' | 'grupos' | 'luzes'

// Formulário aberto: undefined = fechado; null = novo.
type Aberto<T> = T | null | undefined

/**
 * Casa (só admin): moradores, grupos de acesso e quem controla cada luz.
 * Uma seção por vez, trocada no segmented control; o botão do topo cria na
 * seção aberta.
 */
export function Casa({ usuario }: { usuario: Usuario }) {
  const casa = useCasa()
  const [secao, setSecao] = useState<Secao>('moradores')
  const [morador, setMorador] = useState<Aberto<Morador>>(undefined)
  const [grupo, setGrupo] = useState<Aberto<GrupoAcesso>>(undefined)

  const nMoradores = casa.moradores.dados?.length
  const nGrupos = casa.gruposAcesso.dados?.length
  const nLuzes = casa.aparelhos.dados ? raizes(casa.aparelhos.dados).length : undefined

  return (
    <div>
      <CabecalhoTela
        selo={usuario.casa?.nome}
        titulo="Casa"
        descricao="Moradores, grupos de acesso e permissões das luzes."
        acao={
          secao === 'moradores' ? (
            <Botao tamanho="sm" icone={<Icone n="plus" />} onClick={() => setMorador(null)}>
              Novo
            </Botao>
          ) : secao === 'grupos' ? (
            <Botao tamanho="sm" icone={<Icone n="plus" />} onClick={() => setGrupo(null)}>
              Novo
            </Botao>
          ) : null
        }
      />

      <Tabs<Secao>
        cheio
        className="mb-5"
        ativa={secao}
        aoTrocar={setSecao}
        abas={[
          { id: 'moradores', rotulo: 'Moradores', badge: nMoradores },
          { id: 'grupos', rotulo: 'Grupos', badge: nGrupos },
          { id: 'luzes', rotulo: 'Luzes', badge: nLuzes },
        ]}
      />

      {/* key = seção: trocar toca a entrada de novo, como nas telas */}
      <div key={secao} className="animate-fade">
        {secao === 'moradores' && <SecaoMoradores usuario={usuario} aoAbrir={setMorador} />}
        {secao === 'grupos' && <SecaoGrupos aoAbrir={setGrupo} />}
        {secao === 'luzes' && <SecaoLuzes aoIrParaGrupos={() => setSecao('grupos')} />}
      </div>

      <FormMorador aberto={morador !== undefined} morador={morador ?? null} usuario={usuario} aoFechar={() => setMorador(undefined)} />
      <FormGrupo aberto={grupo !== undefined} grupo={grupo ?? null} aoFechar={() => setGrupo(undefined)} />
    </div>
  )
}
