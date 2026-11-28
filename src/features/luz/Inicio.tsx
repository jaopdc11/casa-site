import { useMemo } from 'react'
import { Aviso, Botao, CabecalhoTela, Cartao, Chip, Esqueleto, FileiraChips, Icone, Selo, Vazio, cx, vibrar } from '@/design'
import type { Usuario } from '@/lib/api'
import { useCasa } from '@/lib/casa'
import { corVisivel, descreverComando } from '@/lib/cores'
import type { Aparelho } from '@/lib/tipos'
import { saudacao } from '@/lib/datas'
import { proximoHorario, quandoTexto } from '@/features/horarios/agenda'
import { CartaoLuz } from './CartaoLuz'
import { raizes } from './luz.queries'

type Props = { usuario: Usuario; aoVerHorarios: () => void; aoAbrirCasa: () => void }

/**
 * Início: a luz escolhida (com mais de uma, um seletor no topo) e o próximo
 * horário. Só entram as luzes raiz que a pessoa comanda.
 */
export function Inicio({ usuario, aoVerHorarios, aoAbrirCasa }: Props) {
  const { aparelhos, presets, horarios, recarregar, luzes: lista, luzEscolhida, escolherLuz } = useCasa()
  // raízes que existem mas são privadas de outro grupo: muda a mensagem do vazio
  const totalRaizes = useMemo(() => (aparelhos.dados ? raizes(aparelhos.dados).length : 0), [aparelhos.dados])
  const luz = useMemo(() => lista?.find((a) => a.id === luzEscolhida) ?? null, [lista, luzEscolhida])
  const proximo = useMemo(() => (horarios.dados ? proximoHorario(horarios.dados) : null), [horarios.dados])
  const primeiroNome = usuario.nome?.split(' ')[0]

  return (
    <div>
      <CabecalhoTela selo={primeiroNome ? `${saudacao()}, ${primeiroNome}` : saudacao()} titulo="Início" />

      {aparelhos.erro && !lista && (
        <Aviso className="mb-4" aoTentarDeNovo={() => void recarregar('aparelhos')}>
          {aparelhos.erro}
        </Aviso>
      )}

      {aparelhos.carregando && !lista ? (
        <EsqueletoCartaoLuz />
      ) : lista && lista.length === 0 ? (
        totalRaizes === 0 ? (
          <Vazio
            icone="lampada"
            titulo="Nenhum aparelho cadastrado ainda."
            descricao="Os aparelhos são cadastrados na API da casa e aparecem aqui automaticamente."
          />
        ) : usuario.admin ? (
          <Vazio
            icone="lock"
            titulo="Nenhuma luz disponível para você."
            descricao="As luzes desta casa são privadas de grupos dos quais você não participa. O acesso é gerenciado na tela Casa."
            acao={
              <Botao variante="secundario" icone={<Icone n="home" />} onClick={aoAbrirCasa}>
                Abrir Casa
              </Botao>
            }
          />
        ) : (
          <Vazio
            icone="lock"
            titulo="Nenhuma luz disponível para você."
            descricao="As luzes aparecem aqui quando o administrador da casa liberar o seu acesso."
          />
        )
      ) : lista && luz ? (
        <>
          {lista.length > 1 && <SeletorLuz luzes={lista} escolhida={luz.id} aoEscolher={escolherLuz} />}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* key = luz: trocar de luz recomeça o cartão (aba de modo, brilho arrastado) */}
            <div key={luz.id} className="animate-fade">
              <CartaoLuz aparelho={luz} presets={presets.dados ?? []} />
            </div>
          </div>
        </>
      ) : null}

      {lista && lista.length > 0 && (
        <Cartao aoTocar={aoVerHorarios} className="mt-4 animate-subir">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-superficie-alta text-suave">
              <Icone n="clock" className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <Selo className="mb-1.5">Próximo horário</Selo>
              {proximo ? (
                <p className="truncate text-sm text-texto">
                  <span className="font-medium">{descreverComando(proximo.horario.acao)}</span>
                  <span className="text-suave"> · </span>
                  <span className="font-mono text-suave">{quandoTexto(proximo.quando)}</span>
                </p>
              ) : (
                <p className="truncate text-sm text-suave">{horarios.carregando ? 'Carregando…' : 'Nenhum horário ativo.'}</p>
              )}
            </div>
            <Icone n="chevronRight" className="h-4 w-4 shrink-0 text-tenue" />
          </div>
        </Cartao>
      )}
    </div>
  )
}

/** Fileira de luzes no topo: a bolinha mostra se está acesa (na cor dela). */
function SeletorLuz({ luzes, escolhida, aoEscolher }: { luzes: Aparelho[]; escolhida: string; aoEscolher: (id: string) => void }) {
  return (
    <FileiraChips className="mb-4">
      {luzes.map((ap) => {
        const amostra = corVisivel(ap.estado)
        return (
          <Chip
            key={ap.id}
            ativo={ap.id === escolhida}
            aoTocar={() => {
              if (ap.id === escolhida) return
              vibrar('leve')
              aoEscolher(ap.id)
            }}
            icone={
              <span
                className={cx('h-2.5 w-2.5 rounded-full', !amostra && 'bg-borda-forte', ap.estado?.online === false && 'opacity-40')}
                style={amostra ? { backgroundColor: amostra } : undefined}
                aria-hidden
              />
            }
          >
            {ap.nome}
          </Chip>
        )
      })}
    </FileiraChips>
  )
}

function EsqueletoCartaoLuz() {
  return (
    <Cartao className="space-y-6 p-5" aria-busy="true">
      <div className="flex items-start justify-between">
        <div className="flex-1 space-y-2">
          <Esqueleto className="h-5 w-40" />
          <Esqueleto className="h-3.5 w-28" />
        </div>
        <Esqueleto className="h-5 w-14 rounded-full" />
      </div>
      <div className="flex items-center gap-5">
        <Esqueleto className="h-20 w-20 rounded-[24px]" />
        <Esqueleto className="h-10 w-24" />
      </div>
      <Esqueleto className="h-3 w-full rounded-full" />
      <Esqueleto className="h-11 w-full rounded-card" />
      <Esqueleto className="h-3 w-full rounded-full" />
    </Cartao>
  )
}
