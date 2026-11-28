import { useMemo } from 'react'
import { Aviso, Badge, Botao, EsqueletoLista, Icone, Lista, Vazio } from '@/design'
import { useCasa } from '@/lib/casa'
import type { GrupoAcesso } from '@/lib/tipos'
import { contar, juntarNomes, nomeDoMorador } from './formato'

/** Grupos de acesso: quem participa e quais luzes privadas usam cada um. Tocar abre a edição. */
export function SecaoGrupos({ aoAbrir }: { aoAbrir: (g: GrupoAcesso | null) => void }) {
  const casa = useCasa()
  const { gruposAcesso, moradores, aparelhos } = casa
  const lista = useMemo(
    () => (gruposAcesso.dados ? [...gruposAcesso.dados].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) : null),
    [gruposAcesso.dados],
  )
  const nomesMoradores = useMemo(() => new Map((moradores.dados ?? []).map((m) => [m.id, nomeDoMorador(m)])), [moradores.dados])
  const nomesLuzes = useMemo(() => new Map((aparelhos.dados ?? []).map((a) => [a.id, a.nome])), [aparelhos.dados])

  return (
    <section>
      {gruposAcesso.erro && (
        <Aviso className="mb-4" aoTentarDeNovo={() => void casa.recarregar('gruposAcesso')}>
          {gruposAcesso.erro}
        </Aviso>
      )}

      {!lista ? (
        gruposAcesso.erro ? null : (
          <Lista>
            <EsqueletoLista linhas={2} />
          </Lista>
        )
      ) : lista.length === 0 ? (
        <Vazio
          icone="users"
          titulo="Nenhum grupo de acesso criado."
          descricao="Grupos definem quem controla cada luz privada. Crie um grupo e escolha os moradores que fazem parte dele."
          acao={
            <Botao icone={<Icone n="plus" />} onClick={() => aoAbrir(null)}>
              Criar grupo
            </Botao>
          }
        />
      ) : (
        <Lista cascata>
          {lista.map((g) => {
            const membros = g.membros.map((id) => nomesMoradores.get(id)).filter((n): n is string => !!n)
            return (
              <li key={g.id}>
                <button
                  type="button"
                  onClick={() => aoAbrir(g)}
                  className="flex min-h-[4.5rem] w-full items-center gap-3.5 px-4 py-3 text-left transition-[transform,background-color] duration-150 ease-suave hover:bg-superficie-alta/50 active:scale-[0.985]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-tinta-acento text-acento">
                    <Icone n="users" className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-texto">{g.nome}</span>
                    <span className="mt-0.5 block truncate text-xs text-tenue">
                      {g.membros.length === 0 ? 'Nenhum membro' : `${contar(g.membros.length, 'membro', 'membros')} · ${juntarNomes(membros)}`}
                    </span>
                    {g.aparelhos.length > 0 && (
                      <span className="mt-1.5 flex flex-wrap gap-1">
                        {g.aparelhos.map((id) => (
                          <Badge key={id}>
                            <Icone n="lock" className="h-3 w-3" />
                            {nomesLuzes.get(id) ?? id}
                          </Badge>
                        ))}
                      </span>
                    )}
                  </span>
                  <Icone n="chevronRight" className="h-4 w-4 shrink-0 text-tenue" />
                </button>
              </li>
            )
          })}
        </Lista>
      )}
    </section>
  )
}
