import { useEffect, useMemo, useState } from 'react'
import { Aviso, Badge, Botao, Cartao, Esqueleto, Icone, Select, Tabs, Vazio, cx, useToast, vibrar } from '@/design'
import { useCasa } from '@/lib/casa'
import { corVisivel } from '@/lib/cores'
import type { Acesso, Aparelho, GrupoAcesso } from '@/lib/tipos'
import { mudarAcesso, raizes } from '@/features/luz/luz.queries'

/**
 * Todas as luzes raiz da casa, inclusive as privadas de grupos de que o admin
 * não participa (essas só com o estado, sem controle). Em cada uma: público
 * ou privado e, se privado, o grupo de acesso.
 */
export function SecaoLuzes({ aoIrParaGrupos }: { aoIrParaGrupos: () => void }) {
  const casa = useCasa()
  const { aparelhos, gruposAcesso } = casa
  const lista = useMemo(() => (aparelhos.dados ? raizes(aparelhos.dados) : null), [aparelhos.dados])
  const grupos = useMemo(
    () => (gruposAcesso.dados ? [...gruposAcesso.dados].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) : []),
    [gruposAcesso.dados],
  )

  return (
    <section>
      <p className="mb-4 text-sm text-suave">
        Luzes privadas de grupos dos quais você não participa exibem apenas o estado; para configurá-las, torne-as públicas.
      </p>

      {aparelhos.erro && !lista && (
        <Aviso className="mb-4" aoTentarDeNovo={() => void casa.recarregar('aparelhos')}>
          {aparelhos.erro}
        </Aviso>
      )}

      {!lista ? (
        aparelhos.erro ? null : (
          <div className="grid gap-3 lg:grid-cols-2" aria-busy="true">
            {Array.from({ length: 2 }, (_, i) => (
              <Cartao key={i} className="space-y-4">
                <div className="flex items-center gap-3">
                  <Esqueleto className="h-10 w-10 rounded-[10px]" />
                  <div className="flex-1 space-y-2">
                    <Esqueleto className="h-4 w-32" />
                    <Esqueleto className="h-3 w-20" />
                  </div>
                </div>
                <Esqueleto className="h-11 w-full rounded-card" />
              </Cartao>
            ))}
          </div>
        )
      ) : lista.length === 0 ? (
        <Vazio icone="lampada" titulo="Nenhuma luz cadastrada nesta casa." descricao="As luzes são cadastradas na API da casa e aparecem aqui automaticamente." />
      ) : (
        <div className="cascata grid gap-3 lg:grid-cols-2">
          {lista.map((ap) => (
            <CartaoAcesso key={ap.id} ap={ap} grupos={grupos} aoIrParaGrupos={aoIrParaGrupos} />
          ))}
        </div>
      )}
    </section>
  )
}

type Base = { acesso: Acesso; grupo: number | null }

function CartaoAcesso({ ap, grupos, aoIrParaGrupos }: { ap: Aparelho; grupos: GrupoAcesso[]; aoIrParaGrupos: () => void }) {
  const casa = useCasa()
  const toast = useToast()
  // base = o que está salvo; acompanha a lista e, depois de salvar, o que foi salvo (a releitura chega logo)
  const [base, setBase] = useState<Base>({ acesso: ap.acesso, grupo: ap.grupo_acesso_id })
  const [acesso, setAcesso] = useState<Acesso>(ap.acesso)
  const [grupo, setGrupo] = useState<string>(ap.grupo_acesso_id ? String(ap.grupo_acesso_id) : '')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    setBase({ acesso: ap.acesso, grupo: ap.grupo_acesso_id })
    setAcesso(ap.acesso)
    setGrupo(ap.grupo_acesso_id ? String(ap.grupo_acesso_id) : '')
    setErro(null)
  }, [ap.acesso, ap.grupo_acesso_id])

  const grupoEscolhido = grupo ? Number(grupo) : null
  const mudou = acesso !== base.acesso || (acesso === 'privado' && grupoEscolhido !== base.grupo)
  const podeSalvar = acesso === 'publico' || grupoEscolhido !== null

  const e = ap.estado
  const amostra = corVisivel(e)
  const soEstado = ap.nivel === 'status'

  function descartar() {
    setAcesso(base.acesso)
    setGrupo(base.grupo ? String(base.grupo) : '')
    setErro(null)
  }

  async function salvar() {
    if (!podeSalvar) return setErro('Escolha o grupo de acesso.')
    setErro(null)
    setSalvando(true)
    const novo = { acesso, grupo_acesso_id: acesso === 'privado' ? grupoEscolhido : null }
    try {
      await mudarAcesso(ap.id, novo)
      setBase({ acesso: novo.acesso, grupo: novo.grupo_acesso_id })
      vibrar('sucesso')
      toast.mostrar('Acesso atualizado')
      // quem controla a luz mudou: luzes, presets, horários e grupos (luzes que usam cada um)
      casa.recarregarAcesso()
    } catch (err) {
      vibrar('erro')
      setErro(err instanceof Error ? err.message : 'Não foi possível alterar o acesso.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Cartao>
      <div className="flex items-start gap-3">
        <span
          className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]', !amostra && 'bg-superficie-alta text-tenue')}
          style={amostra ? { backgroundColor: `${amostra}2e`, color: amostra } : undefined}
        >
          <Icone n="lampada" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-semibold text-texto">{ap.nome}</p>
          <p className="mt-0.5 truncate text-xs text-tenue">
            {e == null || e.ligado == null ? 'Sem leitura' : e.ligado ? 'Acesa' : 'Apagada'}
            {soEstado && ' · Somente estado'}
          </p>
        </div>
        {e == null || e.online == null ? (
          <Badge>Sem leitura</Badge>
        ) : e.online === false ? (
          <Badge tom="perigo">
            <Icone n="wifiOff" className="h-3 w-3" />
            Offline
          </Badge>
        ) : (
          <Badge tom="sucesso">
            <span className="h-1.5 w-1.5 rounded-full bg-sucesso" />
            Online
          </Badge>
        )}
      </div>

      <div className="mt-4 space-y-3">
        <Tabs<Acesso>
          cheio
          tom="neutro"
          ativa={acesso}
          aoTrocar={(a) => {
            setAcesso(a)
            setErro(null)
          }}
          abas={[
            { id: 'publico', rotulo: <><Icone n="lockOpen" className="h-4 w-4" />Público</> },
            { id: 'privado', rotulo: <><Icone n="lock" className="h-4 w-4" />Privado</> },
          ]}
        />

        {acesso === 'publico' ? (
          <p className="text-xs text-tenue">Todos os moradores da casa controlam esta luz.</p>
        ) : grupos.length === 0 ? (
          <p className="text-xs text-tenue">
            Para tornar esta luz privada, crie antes um grupo de acesso na seção{' '}
            <button type="button" onClick={aoIrParaGrupos} className="font-medium text-acento underline-offset-2 hover:underline">
              Grupos
            </button>
            .
          </p>
        ) : (
          <Select
            rotulo="Grupo de acesso"
            value={grupo}
            onChange={(ev) => {
              setGrupo(ev.target.value)
              setErro(null)
            }}
            ajuda="Somente os membros do grupo controlam esta luz."
          >
            {grupoEscolhido === null && <option value="">Escolha um grupo</option>}
            {grupos.map((g) => (
              <option key={g.id} value={g.id}>
                {g.nome}
              </option>
            ))}
          </Select>
        )}

        {erro && <Aviso className="animate-fade">{erro}</Aviso>}

        {mudou && (
          <div className="flex animate-fade gap-2 pt-1">
            <Botao variante="fantasma" tamanho="sm" className="flex-1" onClick={descartar} disabled={salvando}>
              Descartar
            </Botao>
            <Botao tamanho="sm" className="flex-1" carregando={salvando} disabled={!podeSalvar} onClick={() => void salvar()}>
              Salvar
            </Botao>
          </div>
        )}
      </div>
    </Cartao>
  )
}
