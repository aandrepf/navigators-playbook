import { expect, openAs, test } from '../support/fixtures'
import { waitForLoginCode } from '../support/mail'
import { uniqueEmail } from '../support/accounts'
import { AuthPage } from '../support/pages/auth-page'
import { openProfileSection, primaryNav } from '../support/shell'

test.describe('Login por e-mail', () => {
  test('entra com código de uso único e chega à Home', async ({ page }) => {
    const email = uniqueEmail('login.email')
    const auth = new AuthPage(page)

    await auth.goto()
    await auth.startEmailLogin()
    await auth.requestCode({ email, name: 'Rafael Costa' })
    await auth.enterCode(await waitForLoginCode(email))
    await auth.choosePapel('JOGADOR')
    await auth.submitPlayer({ positions: ['QB'] })

    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { name: 'Próximos Eventos' })).toBeVisible()
    await expect(primaryNav(page)).toBeVisible()
  })

  test('código incorreto não autentica e pede novo código', async ({ page }) => {
    const email = uniqueEmail('login.codigo.errado')
    const auth = new AuthPage(page)

    await auth.goto()
    await auth.startEmailLogin()
    await auth.requestCode({ email })
    const real = await waitForLoginCode(email)
    const wrong = real === '000000' ? '111111' : '000000'

    await auth.enterCode(wrong)
    await auth.choosePapel('JOGADOR')
    await auth.submitPlayer({ positions: ['QB'] })

    await expect(auth.alert()).toContainText('Código inválido ou expirado')
    await expect(page.getByRole('heading', { name: 'Verifique seu e-mail' })).toBeVisible()

    const session = await page.request.get('/auth/session')
    expect(session.status()).toBe(401)
  })

  test('sem sessão, a área do app redireciona para o login', async ({ page }) => {
    await page.goto('/elenco')
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole('button', { name: 'Entrar com código por e-mail' })).toBeVisible()
  })
})

test.describe('Login com Google', () => {
  test('botão Google inicia o login OAuth pelo backend', async ({ page }) => {
    // O consentimento real depende de credenciais do Google, que a suíte não tem.
    // Verificamos o contrato do frontend: o botão faz GET /auth/google, e a
    // navegação sai da tela de entrada. A resposta é interceptada.
    await page.route('**/auth/google', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<h1>Redirecionamento para o Google (simulado)</h1>',
      }),
    )

    const auth = new AuthPage(page)
    await auth.goto()
    const oauthRequest = page.waitForRequest(
      (req) => req.method() === 'GET' && new URL(req.url()).pathname === '/auth/google',
    )
    await auth.googleButton().click()

    expect((await oauthRequest).method()).toBe('GET')
    await expect(page).toHaveURL(/\/auth\/google$/)
  })

  test('login Google indisponível (503) mostra alerta acessível na entrada', async ({ page }) => {
    await page.route('**/auth/google', (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'login Google não configurado' }),
      }),
    )

    const auth = new AuthPage(page)
    await auth.goto()
    await auth.googleButton().click()

    await expect(auth.alert()).toContainText(/login Google não configurado/i)
    await expect(page).toHaveURL(/\/login$/)
  })

  test('erro devolvido pelo Google (access_denied) volta com mensagem na entrada', async ({ page }) => {
    // Fluxo real sem credenciais externas: a API (com credenciais fictícias)
    // redireciona o erro do callback para FRONTEND_URL com `?login=erro&motivo=...`.
    // Hoje esse redirect aponta para a raiz e a tela de entrada não lê os
    // parâmetros, então o usuário não vê o motivo.
    await page.goto('/auth/google/callback?error=access_denied')

    await expect(page.getByRole('alert')).toContainText(/cancelou o login com google/i)
  })
})

test.describe('Sessão', () => {
  test('continua logado depois de recarregar a página', async ({ page, jogador }) => {
    await openAs(page, jogador)
    await expect(page.getByRole('heading', { name: 'Próximos Eventos' })).toBeVisible()

    await page.reload()

    await expect(page.getByRole('heading', { name: 'Próximos Eventos' })).toBeVisible()
    await expect(page).toHaveURL('/')
  })

  test('sair da conta encerra a sessão no servidor e fecha o app', async ({ page, jogador }) => {
    await openAs(page, jogador, '/perfil')
    await openProfileSection(page, 'sessao')
    await page.getByRole('button', { name: 'Sair da conta' }).click()

    await expect(page).toHaveURL(/\/login$/)
    const session = await page.request.get('/auth/session')
    expect(session.status()).toBe(401)

    await page.goto('/')
    await expect(page).toHaveURL(/\/login$/)
  })
})

/**
 * Onboarding de primeiro acesso com Google (Card 03). O callback real troca o
 * código com o Google, o que exige credenciais externas. Por isso o `pending` e
 * o `complete` são interceptados; o restante (tela, papel, posições) é real.
 */
const GOOGLE_PENDING = {
  pending: { email: 'google.novo@e2e.playbook.test', name: 'Lucas Ferreira', teamCode: 'NAVS-2026', teamName: 'Navigators' },
}

async function mockGooglePending(page: import('@playwright/test').Page): Promise<void> {
  await page.route('**/auth/google/pending', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(GOOGLE_PENDING) }),
  )
}

test.describe('Onboarding Google (primeiro acesso)', () => {
  test('mostra time, e-mail confirmado e nome do Google, sem pedir código', async ({ page }) => {
    await mockGooglePending(page)
    await page.goto('/login?onboarding=google')

    await expect(page.getByRole('heading', { name: 'Complete seu cadastro' })).toBeVisible()
    await expect(page.getByLabel('Time atual: Navigators')).toBeVisible()
    await expect(page.getByLabel('E-mail confirmado: google.novo@e2e.playbook.test')).toBeVisible()
    await expect(page.getByLabel(/nome completo/i)).toHaveValue('Lucas Ferreira')
    await expect(page.getByLabel(/telefone \(opcional\)/i)).toHaveAttribute('placeholder', '+351 912 345 678')
    await expect(page.getByLabel(/código de verificação/i)).toHaveCount(0)
  })

  test('Continuar pula o código e leva a Jogador/Staff', async ({ page }) => {
    await mockGooglePending(page)
    await page.goto('/login?onboarding=google')
    await expect(page.getByRole('heading', { name: 'Complete seu cadastro' })).toBeVisible()

    await page.getByRole('button', { name: 'Continuar' }).click()

    await expect(page.getByRole('heading', { name: 'Como você participa do time?' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Verifique seu e-mail' })).toHaveCount(0)
  })

  test('Jogador conclui com posições via POST /auth/google/complete e vai à Home', async ({ page }) => {
    await mockGooglePending(page)
    const completed = page.waitForRequest((req) => req.url().endsWith('/auth/google/complete') && req.method() === 'POST')
    await page.route('**/auth/google/complete', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: { id: 'u-google', email: GOOGLE_PENDING.pending.email, name: 'Lucas Ferreira', role: 'jogador', approvalState: 'ativo', subRoles: [], positions: [], units: [] },
        }),
      }),
    )
    await page.goto('/login?onboarding=google')
    await page.getByRole('button', { name: 'Continuar' }).click()
    await page.getByRole('button', { name: /^JOGADOR\b/i }).click()
    await expect(page.getByRole('heading', { name: 'Suas posições' })).toBeVisible()
    await page.getByRole('button', { name: 'QB', exact: true }).click()
    await page.getByRole('button', { name: /^Criar conta$/ }).click()

    const body = (await completed).postDataJSON()
    expect(body).toMatchObject({ teamCode: 'NAVS-2026', role: 'jogador', positions: ['QB'] })
    await expect(page).toHaveURL('/')
  })

  test('Staff conclui como pendente e vê a tela de cadastro pendente', async ({ page }) => {
    await mockGooglePending(page)
    await page.route('**/auth/google/complete', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: { id: 'u-staff', email: GOOGLE_PENDING.pending.email, name: 'Lucas Ferreira', role: 'staff', approvalState: 'pendente', subRoles: [], positions: [], units: [] },
        }),
      }),
    )
    await page.goto('/login?onboarding=google')
    await page.getByRole('button', { name: 'Continuar' }).click()
    // Staff envia direto pelo botão do papel: não há etapa de posições.
    await page.getByRole('button', { name: /^STAFF\b/i }).click()

    await expect(page.getByRole('heading', { name: 'Cadastro pendente' })).toBeVisible()
  })

  test('onboarding expirado (401) volta à entrada com alerta acessível', async ({ page }) => {
    await page.route('**/auth/google/pending', (route) =>
      route.fulfill({ status: 401, contentType: 'application/json', body: '{"error":"onboarding Google inválido ou expirado"}' }),
    )
    await page.goto('/login?onboarding=google')

    await expect(page.getByRole('alert')).toContainText(/sua sessão do google expirou/i)
    await expect(page.getByRole('button', { name: 'Entrar com código por e-mail' })).toBeVisible()
  })
})

/**
 * Passkey / WebAuthn ponta a ponta, sem mock de rede: o Chromium usa um
 * autenticador virtual (CDP). A API real verifica a assinatura e persiste.
 */
async function enableVirtualAuthenticator(page: import('@playwright/test').Page) {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('WebAuthn.enable')
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
}

test.describe('Passkey (WebAuthn)', () => {
  test('ativa, entra com Passkey e remove a passkey pelo perfil', async ({ page, jogador }) => {
    await enableVirtualAuthenticator(page)
    await openAs(page, jogador, '/perfil')
    await openProfileSection(page, 'passkeys')

    await page.getByRole('button', { name: 'Ativar Passkey neste aparelho' }).click()
    await expect(page.getByRole('status').filter({ hasText: 'Passkey ativada neste aparelho.' })).toBeVisible()
    await expect(page.getByText('Passkey neste aparelho', { exact: true })).toBeVisible()

    const userId = ((await (await page.request.get('/auth/session')).json()) as { user: { id: string } }).user.id

    await openProfileSection(page, 'sessao')
    await page.getByRole('button', { name: 'Sair da conta' }).click()
    await expect(page).toHaveURL(/\/login$/)
    expect((await page.request.get('/auth/session')).status()).toBe(401)

    await page.getByRole('button', { name: 'Entrar com Passkey' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { name: 'Próximos Eventos' })).toBeVisible()
    const session = await page.request.get('/auth/session')
    expect(session.status()).toBe(200)
    expect(((await session.json()) as { user: { id: string } }).user.id).toBe(userId)

    await page.goto('/perfil')
    await openProfileSection(page, 'passkeys')
    await page.getByRole('button', { name: 'Remover' }).click()
    await expect(page.getByText('Passkey neste aparelho', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('status').filter({ hasText: 'Passkey removida.' })).toBeVisible()
  })
})
