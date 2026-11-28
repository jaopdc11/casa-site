import { useMemo } from 'react'
import { Aviso, Avatar, Badge, EsqueletoLista, Icone, Lista, Vazio } from '@/design'
import type { Usuario } from '@/lib/api'
import { useCasa } from '@/lib/casa'
import type { Morador } from '@/lib/tipos'
import { formatarTelefone, nomeDoMorador, porNome } from './formato'

/** Moradores da casa: nome, e-mail, telefone, admin e grupos. Tocar abre a edição. */
export function SecaoMoradores({ usuario, aoAbrir }: { usuario: Usuario; aoAbrir: (m: Morador | null) => void }) {
  const casa = useCasa()
  const { moradores, gruposAcesso } = casa
  const lista = useMemo(() => (moradores.dados ? [...moradores.dados].sort(porNome) : null), [moradores.dados])
  const nomesGrupos = useMemo(() => new Map((gruposAcesso.dados ?? []).map((g) => [g.id, g.nome])), [gruposAcesso.dados])

  return (
    <section>
      {moradores.erro && (
        <Aviso className="mb-4" aoTentarDeNovo={() => void casa.recarregar('moradores')}>
          {moradores.erro}
        </Aviso>
      )}

      {!lista ? (
        moradores.erro ? null : (
          <Lista>
            <EsqueletoLista linhas={3} />
          </Lista>
        )
      ) : lista.length === 0 ? (
        <Vazio icone="users" titulo="Nenhum morador cadastrado." descricao="Cadastre quem mora na casa para liberar o acesso às luzes." />
      ) : (
        <Lista cascata>
          {lista.map((m) => (
            <LinhaMorador
              key={m.id}
              m={m}
              voce={m.id === usuario.id}
              grupos={m.grupos.map((g) => nomesGrupos.get(g)).filter((n): n is string => !!n)}
              aoTocar={() => aoAbrir(m)}
            />
          ))}
        </Lista>
      )}
    </section>
  )
}

function LinhaMorador({ m, voce, grupos, aoTocar }: { m: Morador; voce: boolean; grupos: string[]; aoTocar: () => void }) {
  const telefone = formatarTelefone(m.telefone)
  return (
    <li>
      <button
        type="button"
        onClick={aoTocar}
        className="flex min-h-[4.5rem] w-full items-center gap-3.5 px-4 py-3 text-left transition-[transform,background-color] duration-150 ease-suave hover:bg-superficie-alta/50 active:scale-[0.985]"
      >
        <Avatar nome={nomeDoMorador(m)} destaque={voce} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-medium text-texto">{nomeDoMorador(m)}</span>
            {voce && <Badge>Você</Badge>}
            {m.admin && <Badge tom="acento">Administrador</Badge>}
          </span>
          <span className="mt-0.5 block truncate text-xs text-tenue">
            {m.email}
            {telefone && <span className="font-mono"> · {telefone}</span>}
          </span>
          {grupos.length > 0 && (
            <span className="mt-1.5 flex flex-wrap gap-1">
              {grupos.map((g) => (
                <Badge key={g}>
                  <Icone n="users" className="h-3 w-3" />
                  {g}
                </Badge>
              ))}
            </span>
          )}
        </span>
        <Icone n="chevronRight" className="h-4 w-4 shrink-0 text-tenue" />
      </button>
    </li>
  )
}
