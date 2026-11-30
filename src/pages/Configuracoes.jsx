import { useState } from 'react'
import { Plus } from '@phosphor-icons/react'
import { Badge, Button, Card, Field, Heading, Input, Select, Text } from '../components/ui'
import { Modal, Confirmar } from '../components/app/Modal'
import { Faixa, avisar } from '../components/app/Avisos'
import { api } from '../lib/api'
import { useApp } from '../lib/contexto'

const FUSOS = [
  ['America/Sao_Paulo', 'Brasília (São Paulo, Rio, Sul, Nordeste)'],
  ['America/Manaus', 'Manaus (Amazonas, Rondônia, Roraima)'],
  ['America/Cuiaba', 'Cuiabá (Mato Grosso, Mato Grosso do Sul)'],
  ['America/Rio_Branco', 'Rio Branco (Acre)'],
  ['America/Noronha', 'Fernando de Noronha'],
  ['Europe/Lisbon', 'Lisboa'],
  ['America/New_York', 'Nova York'],
]

const nomeDoFuso = (fuso) => FUSOS.find(([v]) => v === fuso)?.[1].split(' (')[0] || fuso
const VAZIO = { nome: '', apiKey: '', fuso: 'America/Sao_Paulo' }

export default function Configuracoes() {
  const { estado, recarregarEstado } = useApp()
  const { podeSalvar } = estado
  const clientes = estado.clientes || []

  const [editando, setEditando] = useState(null) // null = fechado; { id?, nome, apiKey, fuso, origem? }
  const [salvando, setSalvando] = useState(false)
  const [erroCliente, setErroCliente] = useState(null)
  const [removendo, setRemovendo] = useState(null)

  const hub = estado.hub || {}
  const [chaveHub, setChaveHub] = useState('')
  const [salvandoHub, setSalvandoHub] = useState(false)
  const [erroHub, setErroHub] = useState(null)

  const salvarHub = async (e) => {
    e.preventDefault()
    setSalvandoHub(true)
    setErroHub(null)
    try {
      await api.salvarConfig({ hubKey: chaveHub })
      avisar('Chave conferida no content-hub e salva.')
      setChaveHub('')
      await recarregarEstado()
    } catch (falha) {
      setErroHub(falha.message)
    } finally {
      setSalvandoHub(false)
    }
  }

  const removerHub = async () => {
    try {
      await api.removerChaveHub()
      avisar('Ligação com o content-hub removida.')
      await recarregarEstado()
    } catch (falha) {
      avisar(falha.message, 'erro')
    }
  }

  const abrir = (cliente) => {
    setErroCliente(null)
    setEditando(cliente ? { id: cliente.id, nome: cliente.nome, apiKey: '', fuso: cliente.fuso, origem: cliente.origem, final: cliente.final } : { ...VAZIO })
  }

  const salvarCliente = async (e) => {
    e.preventDefault()
    setSalvando(true)
    setErroCliente(null)
    try {
      if (editando.id) {
        const mudancas = { nome: editando.nome, fuso: editando.fuso }
        if (editando.apiKey.trim()) mudancas.apiKey = editando.apiKey
        await api.atualizarCliente(editando.id, mudancas)
        avisar(mudancas.apiKey ? 'Cliente atualizado; a chave nova foi conferida no Zernio.' : 'Cliente atualizado.')
      } else {
        await api.criarCliente(editando)
        avisar(`Cliente "${editando.nome.trim()}" cadastrado; a chave foi conferida no Zernio.`)
      }
      setEditando(null)
      await recarregarEstado()
    } catch (falha) {
      setErroCliente(falha.message)
    } finally {
      setSalvando(false)
    }
  }

  const removerCliente = async () => {
    try {
      await api.removerCliente(removendo.id)
      avisar(`Cliente "${removendo.nome}" removido.`)
      await recarregarEstado()
    } catch (falha) {
      avisar(falha.message, 'erro')
    } finally {
      setRemovendo(null)
    }
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <Heading level={4} as="h2">Clientes</Heading>
            {clientes.length === 0 ? <Badge tone="warning">Nenhum</Badge> : <Badge tone="neutral">{clientes.length}</Badge>}
          </div>
          {podeSalvar && <Button variant="secondary" size="sm" icon={<Plus size={13} weight="bold" />} onClick={() => abrir(null)}>Novo cliente</Button>}
        </div>
        <Text size="sm" tone="mute" className="mt-1">
          Cada cliente tem a sua conta do Zernio e a sua chave de API, gerada em zernio.com, no painel, em API Keys. O seletor no topo do app escolhe de qual cliente são os dados que aparecem. As chaves ficam guardadas no servidor e nunca voltam para o navegador.
        </Text>

        {!podeSalvar && (
          <Faixa tom="alerta" className="mt-4">
            Este ambiente não tem onde guardar clientes pela tela. Ligue o KV AGENDADOR_KV no wrangler.jsonc (ou cadastre um cliente só, pelo secret ZERNIO_API_KEY).
          </Faixa>
        )}

        {clientes.length > 0 && (
          <ul className="mt-4 flex flex-col divide-y divide-hairline rounded-md border border-hairline">
            {clientes.map(c => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 text-sm font-medium text-ink">
                    {c.nome}
                    {c.id === estado.clienteAtivo && <Badge tone="soft">Aberto agora</Badge>}
                  </span>
                  <span className="block text-caption text-mute">
                    Chave ••••{c.final} · {nomeDoFuso(c.fuso)}{c.origem === 'secret' ? ' · chave no secret do servidor' : ''}
                  </span>
                </span>
                {podeSalvar && <Button variant="secondary" size="sm" onClick={() => abrir(c)}>Editar</Button>}
                {podeSalvar && c.origem !== 'secret' && <Button variant="ghost" size="sm" onClick={() => setRemovendo(c)}>Remover</Button>}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <div className="flex flex-wrap items-center gap-3">
          <Heading level={4} as="h2">Content-hub</Heading>
          {hub.configurada ? <Badge tone="success">Ligado</Badge> : <Badge tone="neutral">Opcional</Badge>}
        </div>
        <Text size="sm" tone="mute" className="mt-1">
          Liga o agendador ao Conteúdo Extremo: o formulário de novo post passa a puxar os vídeos curtos aprovados (arquivo e legenda), e o status "Agendado" e "Publicado" volta para lá sozinho. Use a chave da API de integração do content-hub.
        </Text>

        {hub.origem === 'secret' ? (
          <Faixa tom="info" className="mt-4">A chave está cadastrada como secret do servidor (CONTENT_HUB_KEY), final <strong>{hub.final}</strong>.</Faixa>
        ) : hub.configurada ? (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm text-ink">••••••••{hub.final}</span>
            <Button variant="ghost" size="sm" onClick={removerHub}>Remover</Button>
          </div>
        ) : !podeSalvar ? (
          <Faixa tom="alerta" className="mt-4">Este ambiente não guarda chaves pela tela. Cadastre o secret CONTENT_HUB_KEY no Worker.</Faixa>
        ) : (
          <form onSubmit={salvarHub} className="mt-4 flex flex-col gap-3">
            <Field label="Cole a chave de integração">
              <Input type="password" autoComplete="off" spellCheck={false} required value={chaveHub} onChange={(e) => setChaveHub(e.target.value)} />
            </Field>
            {erroHub && <Faixa tom="erro">{erroHub}</Faixa>}
            <div>
              <Button type="submit" size="field" disabled={salvandoHub || !chaveHub.trim()}>{salvandoHub ? 'Conferindo…' : 'Salvar chave'}</Button>
            </div>
          </form>
        )}
      </Card>

      <Modal
        aberto={editando !== null}
        aoFechar={() => setEditando(null)}
        titulo={editando?.id ? 'Editar cliente' : 'Novo cliente'}
        rodape={
          <>
            <Button variant="ghost" size="field" onClick={() => setEditando(null)}>Cancelar</Button>
            <Button type="submit" form="form-cliente" size="field" disabled={salvando || !editando?.nome.trim() || (!editando?.id && !editando?.apiKey.trim())}>
              {salvando ? 'Conferindo…' : 'Salvar'}
            </Button>
          </>
        }
      >
        {editando && (
          <form id="form-cliente" onSubmit={salvarCliente} className="flex flex-col gap-4">
            <Field label="Nome do cliente">
              <Input autoFocus maxLength={60} required value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} placeholder="Ex.: Clínica Sorriso" />
            </Field>
            {editando.origem === 'secret' ? (
              <Faixa tom="info">A chave deste cliente (final <strong>{editando.final}</strong>) é o secret ZERNIO_API_KEY do servidor. Para trocar, atualize o secret no Cloudflare.</Faixa>
            ) : (
              <Field label={editando.id ? `Nova chave do Zernio (em branco mantém a atual, final ${editando.final})` : 'Chave da API do Zernio'}>
                <Input type="password" autoComplete="off" spellCheck={false} required={!editando.id} value={editando.apiKey} onChange={(e) => setEditando({ ...editando, apiKey: e.target.value })} placeholder="sk_…" />
              </Field>
            )}
            <Field label="Fuso horário">
              <Select value={editando.fuso} onChange={(e) => setEditando({ ...editando, fuso: e.target.value })}>
                {!FUSOS.some(([v]) => v === editando.fuso) && <option value={editando.fuso}>{editando.fuso}</option>}
                {FUSOS.map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
              </Select>
            </Field>
            <p className="text-caption text-mute">O horário que se digita ao agendar e o que aparece no calendário valem neste fuso, não no do computador.</p>
            {erroCliente && <Faixa tom="erro">{erroCliente}</Faixa>}
          </form>
        )}
      </Modal>

      <Confirmar aberto={Boolean(removendo)} aoFechar={() => setRemovendo(null)} aoConfirmar={removerCliente} titulo={`Remover o cliente "${removendo?.nome}"?`} acao="Remover">
        O agendador deixa de mostrar e de publicar para este cliente. Nada é apagado no Zernio: os posts agendados continuam lá e voltam a aparecer se o cliente for cadastrado de novo com a mesma chave.
      </Confirmar>
    </div>
  )
}
