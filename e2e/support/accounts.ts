import { readFile } from 'node:fs/promises'
import {
  request as playwrightRequest,
  type APIRequestContext,
  type Cookie,
} from '@playwright/test'
import { API_URL, RUN_ID, SHARED_ACCOUNTS_PATH, TEAM_CODE, WEB_URL } from './constants.mjs'
import { waitForLoginCode } from './mail'

/** Forma pública do usuário, conforme `docs/api/openapi.yaml` (schema `User`). */
export type PublicUser = {
  id: string
  email: string
  name: string | null
  phone: string | null
  role: 'jogador' | 'staff'
  approvalState: 'ativo' | 'pendente' | 'recusado'
  subRoles: string[]
  positions: Array<{ unit: string; position: string; approvalState: 'pendente' | 'aprovada' }>
  units: string[]
  isAdmin: boolean
  rosterStatus: 'disponivel' | 'indisponivel' | 'lesionado' | 'reformado' | null
  rosterNote: string | null
  expectedReturnAt: string | null
  unavailabilityType: 'justificada' | 'injustificada' | null
  unavailabilityReason: string | null
}

export type Account = {
  email: string
  user: PublicUser
  /** Cookies de sessão (`playbook_session`) para injetar no browser ou em `request`. */
  cookies: Cookie[]
}

let counter = 0

/** E-mail único por teste e execução: nenhum teste depende de dados de outro. */
export function uniqueEmail(prefix: string): string {
  counter += 1
  const rand = Math.random().toString(36).slice(2, 8)
  return `${prefix}.${RUN_ID}.${counter}.${rand}@e2e.playbook.test`
}

/**
 * Autentica por código de e-mail direto na API (sem UI). Usado para semear
 * estado: é mais rápido e determinístico do que preencher o cadastro na tela.
 *
 * Cadastro novo: `role` define o papel. Staff nasce `pendente` e sem subpapel:
 * o contrato não aceita subpapel no cadastro. Para um e-mail já existente a API
 * devolve o usuário atual e ignora `role`.
 */
export async function signIn(input: {
  email: string
  role: 'jogador' | 'staff'
  name?: string
  positions?: string[]
}): Promise<Account> {
  const api = await newApiContext([])
  try {
    const requested = await api.post('/auth/email/request', { data: { email: input.email } })
    if (requested.status() !== 202) {
      throw new Error(`POST /auth/email/request respondeu ${requested.status()} para ${input.email}`)
    }
    const code = await waitForLoginCode(input.email)

    const verified = await api.post('/auth/email/verify', {
      data: {
        email: input.email,
        code,
        teamCode: TEAM_CODE,
        name: input.name ?? 'Conta E2E',
        role: input.role,
        ...(input.positions ? { positions: input.positions } : {}),
      },
    })
    if (!verified.ok()) {
      throw new Error(`POST /auth/email/verify respondeu ${verified.status()} para ${input.email}`)
    }
    const { user } = (await verified.json()) as { user: PublicUser }
    const state = await api.storageState()
    // A API responde em 127.0.0.1, mas o browser da suíte usa o host do WEB_URL
    // (localhost, exigido pelo WebAuthn). O cookie precisa valer para esse host.
    const webHost = new URL(WEB_URL).hostname
    const cookies = state.cookies.map((cookie) => ({ ...cookie, domain: webHost }))
    return { email: input.email, user, cookies }
  } finally {
    await api.dispose()
  }
}

/** Cria uma conta nova com e-mail único. */
export function createAccount(input: {
  role: 'jogador' | 'staff'
  name?: string
  positions?: string[]
}): Promise<Account> {
  const prefix = input.role === 'staff' ? 'staff' : 'jogador'
  return signIn({ ...input, email: uniqueEmail(prefix) })
}

/**
 * Pede um código e tenta o cadastro pela API com um corpo arbitrário. Para
 * testar as fronteiras do contrato (campos proibidos, posições inválidas,
 * código de time errado) sem depender da tela. Não abre sessão no contexto do
 * chamador: a resposta traz só o status e o corpo.
 */
export async function verifyRaw(
  email: string,
  overrides: Record<string, unknown>,
): Promise<{ status: number; body: unknown }> {
  const api = await newApiContext([])
  try {
    const requested = await api.post('/auth/email/request', { data: { email } })
    if (requested.status() !== 202) {
      throw new Error(`POST /auth/email/request respondeu ${requested.status()} para ${email}`)
    }
    const code = await waitForLoginCode(email)
    const response = await api.post('/auth/email/verify', {
      data: {
        email,
        code,
        teamCode: TEAM_CODE,
        name: 'Conta E2E',
        role: 'jogador',
        ...overrides,
      },
    })
    const text = await response.text()
    return { status: response.status(), body: text ? JSON.parse(text) : null }
  } finally {
    await api.dispose()
  }
}

export type SharedAccounts = {
  headCoach: Account
  admin: Account
  staffPendente: Account
}

/** Contas compartilhadas geradas no global setup (somente leitura nos testes). */
export async function readSharedAccounts(): Promise<SharedAccounts> {
  return JSON.parse(await readFile(SHARED_ACCOUNTS_PATH, 'utf8')) as SharedAccounts
}

/**
 * Contexto de API para chamar `docs/api` diretamente. Com `account`, a sessão
 * da conta já vem nos cookies. Responsabilidade do chamador fazer `dispose()`.
 */
export function apiAs(account?: Account): Promise<APIRequestContext> {
  return newApiContext(account?.cookies ?? [])
}

function newApiContext(cookies: Account['cookies']): Promise<APIRequestContext> {
  // Os cookies da conta são do host do browser (WEB_URL); a API responde em API_URL.
  const apiHost = new URL(API_URL).hostname
  return playwrightRequest.newContext({
    baseURL: API_URL,
    extraHTTPHeaders: { Accept: 'application/json' },
    storageState: { cookies: cookies.map((cookie) => ({ ...cookie, domain: apiHost })), origins: [] },
  })
}
