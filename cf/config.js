// Configuração do app: clientes (cada um com a sua conta do Zernio), fuso e
// perfil de cada cliente, e a chave do content-hub (global).
//
// Um cliente é { id, nome, apiKey, fuso, perfilId }. Os clientes vêm de dois
// lugares:
//   1. secret ZERNIO_API_KEY: vira um cliente fixo (id 'secret'), cuja chave
//      só muda no Cloudflare; nome, fuso e perfil dele ficam no KV
//   2. cadastrados na tela Configurações, guardados no KV (AGENDADOR_KV)
// O navegador nunca recebe uma chave de volta, só os 4 últimos caracteres.
const CHAVE_KV = 'config'
export const FUSO_PADRAO = 'America/Sao_Paulo'
export const ID_SECRET = 'secret'

export async function lerConfig(env) {
  if (!env.AGENDADOR_KV) return {}
  try {
    return JSON.parse((await env.AGENDADOR_KV.get(CHAVE_KV)) || '{}')
  } catch {
    return {}
  }
}

export async function salvarConfig(env, mudancas) {
  if (!env.AGENDADOR_KV) {
    const erro = new Error('Este ambiente não tem onde guardar configurações (falta o KV AGENDADOR_KV). Cadastre a chave como secret ZERNIO_API_KEY.')
    erro.status = 501
    throw erro
  }
  const atual = await lerConfig(env)
  const nova = { ...atual, ...mudancas }
  for (const k of Object.keys(nova)) if (nova[k] === null || nova[k] === '') delete nova[k]
  await env.AGENDADOR_KV.put(CHAVE_KV, JSON.stringify(nova))
  return nova
}

// Clientes guardados no KV. Antes dos clientes existirem, a configuração tinha
// uma chave só (apiKey, fuso, perfilId na raiz): enquanto a lista não for
// gravada pela primeira vez, essa chave aparece como o cliente "Principal".
function clientesSalvos(config) {
  if (Array.isArray(config.clientes)) return config.clientes
  if (!config.apiKey) return []
  return [{ id: 'principal', nome: 'Principal', apiKey: config.apiKey, fuso: config.fuso, perfilId: config.perfilId }]
}

export async function listarClientes(env) {
  const config = await lerConfig(env)
  const lista = clientesSalvos(config).map(cl => ({ ...cl, origem: 'salva' }))
  if (env.ZERNIO_API_KEY) {
    const ajustes = config.clienteSecret || {}
    lista.unshift({
      id: ID_SECRET,
      nome: ajustes.nome || 'Principal',
      apiKey: env.ZERNIO_API_KEY,
      fuso: ajustes.fuso,
      perfilId: ajustes.perfilId,
      origem: 'secret',
    })
  }
  return lista
}

// Grava a lista de clientes do KV (sem o cliente do secret). A primeira
// gravação também tira da raiz os campos do tempo de uma chave só.
export async function salvarClientes(env, lista) {
  const salvos = lista
    .filter(cl => cl.origem !== 'secret')
    .map(({ id, nome, apiKey, fuso, perfilId }) => ({ id, nome, apiKey, fuso: fuso || undefined, perfilId: perfilId || undefined }))
  await salvarConfig(env, { clientes: salvos, apiKey: null, fuso: null, perfilId: null })
}

export async function ajustarClienteSecret(env, ajustes) {
  const { clienteSecret = {} } = await lerConfig(env)
  const novo = { ...clienteSecret, ...ajustes }
  for (const k of Object.keys(novo)) if (novo[k] === null || novo[k] === '') delete novo[k]
  await salvarConfig(env, { clienteSecret: novo })
}

// O que o navegador pode ver de um cliente: tudo menos a chave.
export function clientePublico(cl) {
  return {
    id: cl.id,
    nome: cl.nome,
    final: cl.apiKey ? cl.apiKey.slice(-4) : null,
    fuso: cl.fuso || FUSO_PADRAO,
    perfilId: cl.perfilId || null,
    origem: cl.origem,
  }
}

export function fusoValido(fuso) {
  try {
    new Intl.DateTimeFormat('pt-BR', { timeZone: fuso })
    return true
  } catch {
    return false
  }
}
