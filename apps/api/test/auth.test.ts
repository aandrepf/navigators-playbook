import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  cookieHeader,
  createTestContext,
  extractCookie,
  FakeGoogleClient,
  FakePasskeyVerifier,
  injectWithSession,
  registerViaEmail,
  type TestContext,
} from './helpers.js';

describe('autenticação por código de e-mail', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await ctx.db.close();
  });

  it('envia um código de uso único e sempre responde 202', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/auth/email/request',
      payload: { email: 'jogador@example.com' },
    });

    expect(res.statusCode).toBe(202);
    expect(res.json()).toEqual({ ok: true });
    expect(ctx.mailer.lastCodeFor('jogador@example.com')).toMatch(/^\d{6}$/);
  });

  it('recusa código inválido com 401', async () => {
    await ctx.app.inject({
      method: 'POST',
      url: '/auth/email/request',
      payload: { email: 'errado@example.com' },
    });

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/auth/email/verify',
      payload: {
        email: 'errado@example.com',
        code: '000000',
        teamCode: 'NAVS-2026',
        role: 'jogador',
      },
    });

    expect(res.statusCode).toBe(401);
  });

  it('verifica o código, cria o jogador e abre uma sessão por cookie', async () => {
    const res = await registerViaEmail(ctx, {
      email: 'jogador@example.com',
      name: 'Jogador Um',
      phone: '+351912345678',
      role: 'jogador',
      positions: ['QB', 'LB'],
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.user).toMatchObject({
      email: 'jogador@example.com',
      role: 'jogador',
      approvalState: 'ativo',
      subRoles: [],
      phone: '+351912345678',
      positions: [
        { unit: 'ofensiva', position: 'QB', approvalState: 'pendente' },
        { unit: 'defesa', position: 'LB', approvalState: 'pendente' },
      ],
      units: [],
      isAdmin: false,
    });

    const token = extractCookie(res, ctx.config.cookie.name);
    expect(token).toBeTruthy();
    const setCookie = res.headers['set-cookie'];
    const cookieStr = Array.isArray(setCookie) ? setCookie.join('; ') : setCookie;
    expect(cookieStr).toContain('HttpOnly');
    expect(cookieStr).toContain('SameSite=Lax');

    // a sessão persiste e identifica o usuário
    const session = await injectWithSession(ctx, res, {
      method: 'GET',
      url: '/auth/session',
    });
    expect(session.statusCode).toBe(200);
    expect(session.json()).toEqual({ user: body.user });
  });

  it('falha sem sessão e encerra a sessão no logout', async () => {
    const anon = await ctx.app.inject({ method: 'GET', url: '/auth/session' });
    expect(anon.statusCode).toBe(401);

    const res = await registerViaEmail(ctx, {
      email: 'logout@example.com',
      role: 'jogador',
    });
    expect(res.statusCode).toBe(200);

    const loggedOut = await injectWithSession(ctx, res, {
      method: 'POST',
      url: '/auth/logout',
    });
    expect(loggedOut.statusCode).toBe(204);

    const after = await injectWithSession(ctx, res, {
      method: 'GET',
      url: '/auth/session',
    });
    expect(after.statusCode).toBe(401);
  });

  it('não vaza se o e-mail existe ou não: request sempre 202', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/auth/email/request',
      payload: { email: 'ninguem@example.com' },
    });
    expect(res.statusCode).toBe(202);
  });

  it('cria jogador sem posições (skip) e devolve posições e unidades vazias', async () => {
    const res = await registerViaEmail(ctx, {
      email: 'jogador-skip@example.com',
      name: 'Jogador Skip',
      role: 'jogador',
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().user).toMatchObject({
      role: 'jogador',
      approvalState: 'ativo',
      positions: [],
      units: [],
      isAdmin: false,
    });
  });

  it('recusa posição inválida e subpapel no cadastro de staff', async () => {
    const invalidPosition = await registerViaEmail(ctx, {
      email: 'invalid-position@example.com',
      role: 'jogador',
      positions: ['K'],
    });
    expect(invalidPosition.statusCode).toBe(400);
    expect(invalidPosition.json()).toMatchObject({
      error: 'posição inválida para cadastro: K',
    });

    const duplicate = await registerViaEmail(ctx, {
      email: 'dup-position@example.com',
      role: 'jogador',
      positions: ['QB', 'QB'],
    });
    expect(duplicate.statusCode).toBe(400);
    expect(duplicate.json()).toMatchObject({ error: 'posição duplicada: QB' });

    const staff = await registerViaEmail(ctx, {
      email: 'staff-with-position@example.com',
      role: 'staff',
      positions: ['QB'],
    });
    expect(staff.statusCode).toBe(400);
    expect(staff.json()).toMatchObject({
      error: 'staff não pode enviar posições no cadastro',
    });

    const unknown = await registerViaEmail(ctx, {
      email: 'unknown-position@example.com',
      role: 'jogador',
      positions: ['WR-X'],
    });
    expect(unknown.statusCode).toBe(400);
    expect(unknown.json()).toMatchObject({
      error: 'posição inválida para cadastro: WR-X',
    });
  });

  it('recusa código de time inválido com erro específico', async () => {
    await ctx.app.inject({
      method: 'POST',
      url: '/auth/email/request',
      payload: { email: 'wrong-team@example.com' },
    });
    const code = ctx.mailer.lastCodeFor('wrong-team@example.com');
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/auth/email/verify',
      payload: {
        email: 'wrong-team@example.com',
        code,
        teamCode: 'WRONG',
        role: 'jogador',
      },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: 'código do time inválido' });
  });

  it('ignora staffRole no cadastro: staff entra pendente sem subpapel', async () => {
    const email = 'staff-role-legacy@example.com';
    await ctx.app.inject({
      method: 'POST',
      url: '/auth/email/request',
      payload: { email },
    });
    const code = ctx.mailer.lastCodeFor(email);
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/auth/email/verify',
      payload: {
        email,
        code,
        teamCode: 'NAVS-2026',
        role: 'staff',
        staffRole: 'coordenador_ofensivo',
      },
    });
    // o contrato não autoatribui subpapel: mesmo enviado, staffRole é ignorado
    expect(res.statusCode).toBe(200);
    expect(res.json().user).toMatchObject({
      role: 'staff',
      approvalState: 'pendente',
      subRoles: [],
    });
  });
});

describe('login com Google (onboarding e vínculo de conta)', () => {
  let ctx: TestContext;
  const fakeGoogle = new FakeGoogleClient();
  const oauthState = 'estado-teste';

  beforeAll(async () => {
    ctx = await createTestContext({ google: fakeGoogle });
  });

  afterAll(async () => {
    await ctx.db.close();
  });

  it('primeiro acesso não cria usuário; onboarding + complete abrem sessão', async () => {
    fakeGoogle.profile = {
      email: 'novo@gmail.com',
      name: 'Novo Usuário',
      googleId: 'google-novo',
    };

    const res = await ctx.app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=abc&state=${oauthState}`,
      headers: cookieHeader('google_oauth_state', oauthState),
    });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe(
      `${ctx.config.frontendUrl}/login?onboarding=google`,
    );

    const onboardingToken = extractCookie(res, 'playbook_google_onboarding');
    expect(onboardingToken).toBeTruthy();

    // usuário ainda não foi criado
    const anon = await ctx.app.inject({ method: 'GET', url: '/auth/session' });
    expect(anon.statusCode).toBe(401);

    // pending devolve os dados pré-preenchidos
    const pending = await ctx.app.inject({
      method: 'GET',
      url: '/auth/google/pending',
      headers: cookieHeader('playbook_google_onboarding', onboardingToken!),
    });
    expect(pending.statusCode).toBe(200);
    expect(pending.json()).toEqual({
      pending: {
        email: 'novo@gmail.com',
        name: 'Novo Usuário',
        teamCode: 'NAVS-2026',
        teamName: 'Navigators',
      },
    });

    // complete cria jogador com posição pendente e abre a sessão
    const complete = await ctx.app.inject({
      method: 'POST',
      url: '/auth/google/complete',
      headers: cookieHeader('playbook_google_onboarding', onboardingToken!),
      payload: {
        teamCode: 'NAVS-2026',
        name: 'Novo Usuário',
        role: 'jogador',
        positions: ['QB'],
      },
    });
    expect(complete.statusCode).toBe(200);
    expect(complete.json().user).toMatchObject({
      email: 'novo@gmail.com',
      role: 'jogador',
      approvalState: 'ativo',
      positions: [{ unit: 'ofensiva', position: 'QB', approvalState: 'pendente' }],
    });

    const session = await injectWithSession(ctx, complete, {
      method: 'GET',
      url: '/auth/session',
    });
    expect(session.statusCode).toBe(200);
    expect(session.json().user.id).toBe(complete.json().user.id);

    // onboarding consumido: pending passa a 401
    const pendingAfter = await ctx.app.inject({
      method: 'GET',
      url: '/auth/google/pending',
      headers: cookieHeader('playbook_google_onboarding', onboardingToken!),
    });
    expect(pendingAfter.statusCode).toBe(401);
  });

  it('vincula conta existente por e-mail sem criar duplicata', async () => {
    const reg = await registerViaEmail(ctx, {
      email: 'vinculo@gmail.com',
      name: 'Jogador Existente',
      role: 'jogador',
      positions: ['QB'],
    });
    expect(reg.statusCode).toBe(200);
    const userId = reg.json().user.id;

    fakeGoogle.profile = {
      email: 'VINCULO@gmail.com',
      name: null,
      googleId: 'google-vinculo',
    };

    const res = await ctx.app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=abc&state=${oauthState}`,
      headers: cookieHeader('google_oauth_state', oauthState),
    });
    expect(res.statusCode).toBe(302);
    expect(res.headers.location).toBe(ctx.config.frontendUrl);

    const token = extractCookie(res, ctx.config.cookie.name);
    expect(token).toBeTruthy();

    const session = await ctx.app.inject({
      method: 'GET',
      url: '/auth/session',
      headers: cookieHeader(ctx.config.cookie.name, token!),
    });
    expect(session.statusCode).toBe(200);
    expect(session.json().user).toMatchObject({
      id: userId,
      email: 'vinculo@gmail.com',
      role: 'jogador',
      positions: [{ position: 'QB', approvalState: 'pendente' }],
    });
  });

  it('vincula head coach semeado preservando subpapel e estado', async () => {
    fakeGoogle.profile = {
      email: 'head@example.com',
      name: null,
      googleId: 'google-head',
    };

    const res = await ctx.app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=abc&state=${oauthState}`,
      headers: cookieHeader('google_oauth_state', oauthState),
    });
    expect(res.statusCode).toBe(302);

    const token = extractCookie(res, ctx.config.cookie.name);
    const session = await ctx.app.inject({
      method: 'GET',
      url: '/auth/session',
      headers: cookieHeader(ctx.config.cookie.name, token!),
    });
    expect(session.statusCode).toBe(200);
    expect(session.json().user).toMatchObject({
      email: 'head@example.com',
      role: 'staff',
      approvalState: 'ativo',
      subRoles: ['head_coach'],
    });
  });

  it('cancelamento e falhas redirecionam para /login?login=erro sem sessão', async () => {
    const denied = await ctx.app.inject({
      method: 'GET',
      url: '/auth/google/callback?error=access_denied',
      headers: cookieHeader('google_oauth_state', oauthState),
    });
    expect(denied.statusCode).toBe(302);
    expect(denied.headers.location).toBe(
      `${ctx.config.frontendUrl}/login?login=erro&motivo=access_denied`,
    );

    const badState = await ctx.app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=abc&state=${oauthState}`,
      headers: cookieHeader('google_oauth_state', 'outro-estado'),
    });
    expect(badState.headers.location).toBe(
      `${ctx.config.frontendUrl}/login?login=erro&motivo=estado`,
    );

    fakeGoogle.failExchange = true;
    const fail = await ctx.app.inject({
      method: 'GET',
      url: `/auth/google/callback?code=abc&state=${oauthState}`,
      headers: cookieHeader('google_oauth_state', oauthState),
    });
    expect(fail.headers.location).toBe(
      `${ctx.config.frontendUrl}/login?login=erro&motivo=troca`,
    );
    fakeGoogle.failExchange = false;

    const anon = await ctx.app.inject({ method: 'GET', url: '/auth/session' });
    expect(anon.statusCode).toBe(401);
  });

  it('complete sem onboarding válido responde 401', async () => {
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/auth/google/complete',
      headers: cookieHeader('playbook_google_onboarding', 'token-invalido'),
      payload: { teamCode: 'NAVS-2026', role: 'jogador' },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({
      error: 'onboarding Google inválido ou expirado',
    });
  });
});

describe('autenticação com passkey (WebAuthn)', () => {
  let ctx: TestContext;
  const fakePasskey = new FakePasskeyVerifier();

  beforeAll(async () => {
    ctx = await createTestContext({ passkey: fakePasskey });
  });

  afterAll(async () => {
    await ctx.db.close();
  });

  it('registra, lista, faz login e remove uma passkey', async () => {
    const reg = await registerViaEmail(ctx, {
      email: 'passkey@example.com',
      name: 'Passkey User',
      role: 'jogador',
    });
    expect(reg.statusCode).toBe(200);
    const userId = reg.json().user.id;
    const sessionCookie = extractCookie(reg, ctx.config.cookie.name)!;

    // gera opções de registro
    const opts = await injectWithSession(ctx, reg, {
      method: 'POST',
      url: '/auth/passkey/register/options',
      payload: {},
    });
    expect(opts.statusCode).toBe(200);
    expect(opts.json().options.challenge).toBe(fakePasskey.registrationChallenge);
    const registerChallenge = extractCookie(opts, 'playbook_passkey_challenge');
    expect(registerChallenge).toBe(fakePasskey.registrationChallenge);

    // registra a credencial
    const credentialId = 'cred-abc-123';
    const register = await ctx.app.inject({
      method: 'POST',
      url: '/auth/passkey/register/verify',
      headers: {
        cookie: `playbook_passkey_challenge=${registerChallenge}; ${ctx.config.cookie.name}=${sessionCookie}`,
      },
      payload: {
        credential: {
          id: credentialId,
          rawId: credentialId,
          response: {
            clientDataJSON: 'e30',
            attestationObject: 'e30',
            transports: ['internal'],
          },
          clientExtensionResults: {},
          type: 'public-key',
        },
        deviceName: 'Celular do João',
      },
    });
    expect(register.statusCode).toBe(201);
    expect(register.json().passkey).toMatchObject({
      id: credentialId,
      deviceName: 'Celular do João',
      lastUsedAt: null,
    });

    // lista a passkey
    const list = await injectWithSession(ctx, reg, {
      method: 'GET',
      url: '/auth/passkey',
    });
    expect(list.statusCode).toBe(200);
    expect(list.json().passkeys).toHaveLength(1);
    expect(list.json().passkeys[0]).toMatchObject({
      id: credentialId,
      deviceName: 'Celular do João',
    });

    // logout encerra a sessão
    const logout = await injectWithSession(ctx, reg, {
      method: 'POST',
      url: '/auth/logout',
    });
    expect(logout.statusCode).toBe(204);

    // gera opções de login (público)
    const loginOpts = await ctx.app.inject({
      method: 'POST',
      url: '/auth/passkey/login/options',
      payload: {},
    });
    expect(loginOpts.statusCode).toBe(200);
    expect(loginOpts.json().options.challenge).toBe(fakePasskey.loginChallenge);
    const loginChallenge = extractCookie(loginOpts, 'playbook_passkey_challenge');

    // autentica com a passkey e abre sessão com o mesmo user.id
    const login = await ctx.app.inject({
      method: 'POST',
      url: '/auth/passkey/login/verify',
      headers: cookieHeader('playbook_passkey_challenge', loginChallenge!),
      payload: {
        credential: {
          id: credentialId,
          rawId: credentialId,
          response: {
            clientDataJSON: 'e30',
            authenticatorData: 'e30',
            signature: 'e30',
          },
          clientExtensionResults: {},
          type: 'public-key',
        },
      },
    });
    expect(login.statusCode).toBe(200);
    expect(login.json().user.id).toBe(userId);

    const newSession = extractCookie(login, ctx.config.cookie.name);
    const session = await ctx.app.inject({
      method: 'GET',
      url: '/auth/session',
      headers: cookieHeader(ctx.config.cookie.name, newSession!),
    });
    expect(session.statusCode).toBe(200);
    expect(session.json().user.id).toBe(userId);

    // remove a passkey
    const del = await ctx.app.inject({
      method: 'DELETE',
      url: `/auth/passkey/${credentialId}`,
      headers: cookieHeader(ctx.config.cookie.name, newSession!),
    });
    expect(del.statusCode).toBe(204);

    const listAfter = await ctx.app.inject({
      method: 'GET',
      url: '/auth/passkey',
      headers: cookieHeader(ctx.config.cookie.name, newSession!),
    });
    expect(listAfter.json().passkeys).toHaveLength(0);

    const delAgain = await ctx.app.inject({
      method: 'DELETE',
      url: `/auth/passkey/${credentialId}`,
      headers: cookieHeader(ctx.config.cookie.name, newSession!),
    });
    expect(delAgain.statusCode).toBe(404);
  });

  it('login com passkey desconhecida responde 401', async () => {
    const loginOpts = await ctx.app.inject({
      method: 'POST',
      url: '/auth/passkey/login/options',
      payload: {},
    });
    const loginChallenge = extractCookie(loginOpts, 'playbook_passkey_challenge');

    const res = await ctx.app.inject({
      method: 'POST',
      url: '/auth/passkey/login/verify',
      headers: cookieHeader('playbook_passkey_challenge', loginChallenge!),
      payload: {
        credential: {
          id: 'cred-inexistente',
          rawId: 'cred-inexistente',
          response: {
            clientDataJSON: 'e30',
            authenticatorData: 'e30',
            signature: 'e30',
          },
          clientExtensionResults: {},
          type: 'public-key',
        },
      },
    });
    expect(res.statusCode).toBe(401);
    expect(res.json()).toMatchObject({ error: 'passkey não reconhecida' });
  });
});
