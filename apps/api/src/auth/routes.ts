import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server';
import type { Config } from '../config.js';
import type { Database } from '../db/types.js';
import type { Role } from '../domain.js';
import { HttpError } from '../errors.js';
import type { Mailer } from '../mail/mailer.js';
import { getTeam, getTeamByCode, normalizeTeamCode } from '../team.js';
import {
  findOrCreateUser,
  findUserByEmail,
  findUserByGoogleId,
  findUserById,
  toPublicUser,
} from '../users/users.js';
import { randomToken, sha256 } from './crypto.js';
import type { GoogleClient } from './google.js';
import { consumeLoginCode, issueLoginCode, wasCodeIssuedRecently } from './otp.js';
import {
  consumeWebAuthnChallenge,
  resolveWebAuthnTargets,
  storeWebAuthnChallenge,
  type PasskeyVerifier,
} from './passkey.js';
import { createSession, destroySession } from './session.js';

export interface AuthRoutesOptions {
  db: Database;
  config: Config;
  mailer: Mailer;
  google: GoogleClient | null;
  passkey: PasskeyVerifier;
}

interface EmailRequestBody {
  email: string;
}

interface VerifyBody {
  email: string;
  code: string;
  teamCode: string;
  name?: string;
  phone?: string | null;
  role: Role;
  positions?: string[];
}

interface GoogleCompleteBody {
  teamCode: string;
  name?: string;
  phone?: string | null;
  role: Role;
  positions?: string[];
}

interface PasskeyRegisterVerifyBody {
  credential: RegistrationResponseJSON;
  deviceName?: string;
}

interface PasskeyLoginVerifyBody {
  credential: AuthenticationResponseJSON;
}

interface PasskeyCredentialRow {
  id: string;
  team_id: string;
  user_id: string;
  public_key: string;
  counter: number | string;
  transports: string[];
  device_name: string | null;
  created_at: Date | string;
  last_used_at: Date | string | null;
}

const GOOGLE_ONBOARDING_COOKIE = 'playbook_google_onboarding';
const PASSKEY_CHALLENGE_COOKIE = 'playbook_passkey_challenge';
const GOOGLE_ONBOARDING_TTL_MS = 15 * 60 * 1000;

interface GoogleOnboardingRow {
  id: string;
  team_id: string;
  email: string;
  name: string | null;
  google_id: string;
  expires_at: Date | string;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function setSessionCookie(reply: FastifyReply, config: Config, token: string): void {
  reply.setCookie(config.cookie.name, token, {
    path: '/',
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: config.cookie.sameSite,
    maxAge: Math.floor(config.cookie.maxAgeMs / 1000),
  });
}

function setGoogleOnboardingCookie(
  reply: FastifyReply,
  config: Config,
  token: string,
): void {
  reply.setCookie(GOOGLE_ONBOARDING_COOKIE, token, {
    path: '/',
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: 'lax',
    maxAge: Math.floor(GOOGLE_ONBOARDING_TTL_MS / 1000),
  });
}

function clearGoogleOnboardingCookie(reply: FastifyReply, config: Config): void {
  reply.clearCookie(GOOGLE_ONBOARDING_COOKIE, {
    path: '/',
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: 'lax',
  });
}

function setPasskeyChallengeCookie(
  reply: FastifyReply,
  config: Config,
  challenge: string,
): void {
  reply.setCookie(PASSKEY_CHALLENGE_COOKIE, challenge, {
    path: '/',
    httpOnly: true,
    secure: config.cookie.secure,
    sameSite: 'lax',
    maxAge: 300,
  });
}

/** Cria o registro de onboarding do Google e devolve o token opaco do cookie. */
async function createGoogleOnboarding(
  db: Database,
  teamId: string,
  email: string,
  name: string | null,
  googleId: string,
): Promise<string> {
  const token = randomToken(32);
  const tokenHash = sha256(token);
  await db.query(
    `INSERT INTO google_onboarding (team_id, token_hash, email, name, google_id, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      teamId,
      tokenHash,
      email,
      name,
      googleId,
      new Date(Date.now() + GOOGLE_ONBOARDING_TTL_MS),
    ],
  );
  return token;
}

/** Lê o onboarding Google pelo token do cookie; `null` se ausente ou expirado. */
async function getGoogleOnboarding(
  db: Database,
  token: string | undefined,
): Promise<GoogleOnboardingRow | null> {
  if (!token) return null;
  const result = await db.query<GoogleOnboardingRow>(
    `SELECT id, team_id, email, name, google_id, expires_at
     FROM google_onboarding WHERE token_hash = $1`,
    [sha256(token)],
  );
  const row = result.rows[0];
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await db.query('DELETE FROM google_onboarding WHERE id = $1', [row.id]);
    return null;
  }
  return row;
}

const emailRequestSchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['email'],
    properties: { email: { type: 'string' } },
  },
} as const;

const verifySchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['email', 'code', 'teamCode', 'role'],
    properties: {
      email: { type: 'string' },
      code: { type: 'string' },
      teamCode: { type: 'string' },
      name: { type: 'string' },
      phone: { type: ['string', 'null'] },
      role: { type: 'string', enum: ['jogador', 'staff'] },
      positions: { type: 'array', items: { type: 'string' } },
    },
  },
} as const;

const googleCompleteSchema = {
  body: {
    type: 'object',
    additionalProperties: false,
    required: ['teamCode', 'role'],
    properties: {
      teamCode: { type: 'string' },
      name: { type: 'string' },
      phone: { type: ['string', 'null'] },
      role: { type: 'string', enum: ['jogador', 'staff'] },
      positions: { type: 'array', items: { type: 'string' } },
    },
  },
} as const;

export async function authRoutes(
  app: FastifyInstance,
  opts: AuthRoutesOptions,
): Promise<void> {
  const { db, config, mailer, google, passkey } = opts;

  // Solicita o código de uso único por e-mail. Sempre 202 para não vazar se o
  // e-mail está ou não cadastrado.
  app.post<{ Body: EmailRequestBody }>(
    '/auth/email/request',
    { schema: emailRequestSchema },
    async (req, reply) => {
      const { email } = req.body;
      if (!isValidEmail(email)) throw new HttpError(400, 'e-mail inválido');

      const team = await getTeam(db);
      if (!team) throw new HttpError(503, 'time não configurado');

      if (await wasCodeIssuedRecently(db, team.id, email, config.otp.resendIntervalMs)) {
        return reply.code(202).send({ ok: true });
      }

      const issued = await issueLoginCode(
        db,
        team.id,
        email,
        config.otp.ttlMs,
        config.otp.length,
      );
      try {
        await mailer.sendLoginCode(issued.email, issued.code);
      } catch (err) {
        req.log.warn(err, 'falha ao enviar código de acesso');
      }
      return reply.code(202).send({ ok: true });
    },
  );

  // Verifica o código e autentica (cria o usuário no primeiro acesso).
  app.post<{ Body: VerifyBody }>(
    '/auth/email/verify',
    { schema: verifySchema },
    async (req, reply) => {
      const body = req.body;
      if (!isValidEmail(body.email)) throw new HttpError(400, 'e-mail inválido');

      const teamCode = normalizeTeamCode(body.teamCode);
      // Distinção de contrato: o time que existe no banco mas está desabilitado
      // — do catálogo ou legado preservado (ex. o antigo NAVIGATORS) — responde
      // 409 (indisponível); um código inexistente responde 400 (inválido).
      const team = await getTeamByCode(db, teamCode);
      if (!team) throw new HttpError(400, 'código do time inválido');
      if (!team.enabled) throw new HttpError(409, 'time indisponível para cadastro');

      const consumed = await consumeLoginCode(db, team.id, body.email, body.code);
      if (!consumed) throw new HttpError(401, 'código inválido ou expirado');

      const { user } = await findOrCreateUser(db, {
        teamId: team.id,
        email: body.email,
        name: body.name?.trim() || null,
        phone: body.phone?.trim() || null,
        role: body.role,
        positions: body.positions,
      });

      const token = await createSession(db, team.id, user.id, config.cookie.maxAgeMs);
      setSessionCookie(reply, config, token);
      return { user };
    },
  );

  // Sessão atual.
  app.get(
    '/auth/session',
    { preHandler: [app.requireAuth] },
    async (req) => ({ user: req.sessionUser }),
  );

  // Logout: revoga a sessão e apaga o cookie.
  app.post('/auth/logout', async (req: FastifyRequest, reply) => {
    const token =
      req.sessionToken ?? req.cookies[config.cookie.name] ?? null;
    if (token) await destroySession(db, token);
    reply.clearCookie(config.cookie.name, {
      path: '/',
      httpOnly: true,
      secure: config.cookie.secure,
      sameSite: config.cookie.sameSite,
    });
    reply.code(204).send();
  });

  // Login com Google: redireciona para o consentimento.
  app.get('/auth/google', async (_req, reply) => {
    if (!google) throw new HttpError(503, 'login Google não configurado');
    const state = randomToken(16);
    reply.setCookie('google_oauth_state', state, {
      path: '/auth/google/callback',
      httpOnly: true,
      secure: config.cookie.secure,
      sameSite: 'lax',
      maxAge: 600,
    });
    reply.redirect(google.buildAuthUrl(state));
  });

  // Callback do Google: vincula conta existente ou inicia o onboarding.
  app.get('/auth/google/callback', async (req, reply) => {
    if (!google) throw new HttpError(503, 'login Google não configurado');

    const query = req.query as {
      code?: string;
      state?: string;
      error?: string;
    };
    const stateCookie = req.cookies['google_oauth_state'];
    reply.clearCookie('google_oauth_state', {
      path: '/auth/google/callback',
      httpOnly: true,
      secure: config.cookie.secure,
      sameSite: 'lax',
    });

    const failRedirect = (reason: string): void => {
      reply.redirect(
        `${config.frontendUrl}/login?login=erro&motivo=${encodeURIComponent(reason)}`,
      );
    };

    if (query.error) return failRedirect(query.error);
    if (!query.state || query.state !== stateCookie) {
      return failRedirect('estado');
    }
    if (!query.code) return failRedirect('codigo');

    let profile;
    try {
      profile = await google.exchangeCode(query.code);
    } catch (err) {
      req.log.warn(err, 'falha na troca de código Google');
      return failRedirect('troca');
    }

    const team = await getTeam(db);
    if (!team) throw new HttpError(503, 'time não configurado');

    const email = profile.email.trim().toLowerCase();

    // Conta existente: vincula por Google id ou por e-mail, sem criar duplicata
    // e preservando papel, subpapéis, posições e estado de aprovação.
    const existing =
      (await findUserByGoogleId(db, team.id, profile.googleId)) ??
      (await findUserByEmail(db, team.id, email));
    if (existing) {
      await db.query(
        `UPDATE "user"
         SET google_id = COALESCE(google_id, $1),
             name = COALESCE(name, $2),
             email_verified_at = COALESCE(email_verified_at, now()),
             updated_at = now()
         WHERE id = $3`,
        [profile.googleId, profile.name, existing.id],
      );
      const token = await createSession(db, team.id, existing.id, config.cookie.maxAgeMs);
      setSessionCookie(reply, config, token);
      return reply.redirect(config.frontendUrl);
    }

    // Primeiro acesso: não cria usuário ainda; grava o onboarding e aponta o
    // frontend para a escolha de papel/posições.
    const token = await createGoogleOnboarding(
      db,
      team.id,
      email,
      profile.name,
      profile.googleId,
    );
    setGoogleOnboardingCookie(reply, config, token);
    return reply.redirect(`${config.frontendUrl}/login?onboarding=google`);
  });

  // Dados do onboarding Google pendente (para o frontend pré-preencher o form).
  app.get('/auth/google/pending', async (req) => {
    const token = req.cookies[GOOGLE_ONBOARDING_COOKIE];
    if (!token) throw new HttpError(401, 'onboarding Google inválido ou expirado');

    const result = await db.query<{
      email: string;
      name: string | null;
      team_code: string;
      team_name: string;
    }>(
      `SELECT o.email, o.name, t.code AS team_code, t.name AS team_name
       FROM google_onboarding o
       JOIN team t ON t.id = o.team_id
       WHERE o.token_hash = $1 AND o.expires_at > now()`,
      [sha256(token)],
    );
    const row = result.rows[0];
    if (!row) throw new HttpError(401, 'onboarding Google inválido ou expirado');

    return {
      pending: {
        email: row.email,
        name: row.name,
        teamCode: row.team_code,
        teamName: row.team_name,
      },
    };
  });

  // Conclui o onboarding Google: valida o time, cria/víncula o usuário e abre
  // a sessão normal.
  app.post<{ Body: GoogleCompleteBody }>(
    '/auth/google/complete',
    { schema: googleCompleteSchema },
    async (req, reply) => {
      const body = req.body;
      const onboarding = await getGoogleOnboarding(
        db,
        req.cookies[GOOGLE_ONBOARDING_COOKIE],
      );
      if (!onboarding) {
        throw new HttpError(401, 'onboarding Google inválido ou expirado');
      }

      const teamCode = normalizeTeamCode(body.teamCode);
      const team = await getTeamByCode(db, teamCode);
      if (!team) throw new HttpError(400, 'código do time inválido');
      if (!team.enabled) throw new HttpError(409, 'time indisponível para cadastro');

      const { user } = await findOrCreateUser(db, {
        teamId: team.id,
        email: onboarding.email,
        name: body.name?.trim() || onboarding.name,
        phone: body.phone?.trim() || null,
        role: body.role,
        positions: body.positions,
        googleId: onboarding.google_id,
      });

      await db.query('DELETE FROM google_onboarding WHERE id = $1', [onboarding.id]);
      clearGoogleOnboardingCookie(reply, config);

      const token = await createSession(db, team.id, user.id, config.cookie.maxAgeMs);
      setSessionCookie(reply, config, token);
      return { user };
    },
  );

  // Lista as passkeys do usuário autenticado.
  app.get('/auth/passkey', { preHandler: [app.requireAuth] }, async (req) => {
    const user = req.sessionUser!;
    const result = await db.query<PasskeyCredentialRow>(
      `SELECT id, device_name, created_at, last_used_at
       FROM passkey_credential
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [user.id],
    );
    return {
      passkeys: result.rows.map((row) => ({
        id: row.id,
        deviceName: row.device_name,
        createdAt: new Date(row.created_at).toISOString(),
        lastUsedAt: row.last_used_at ? new Date(row.last_used_at).toISOString() : null,
      })),
    };
  });

  // Gera as opções de criação de passkey (registro).
  app.post('/auth/passkey/register/options', { preHandler: [app.requireAuth] }, async (req, reply) => {
    const user = req.sessionUser!;
    const team = await getTeam(db);
    if (!team) throw new HttpError(503, 'time não configurado');

    const { rpID } = resolveWebAuthnTargets(req, config);
    const existing = await db.query<{ id: string }>(
      'SELECT id FROM passkey_credential WHERE user_id = $1',
      [user.id],
    );

    const options = await passkey.generateRegistrationOptions({
      rpID,
      userName: user.email,
      userDisplayName: user.name ?? user.email,
      userID: user.id,
      excludeCredentialIds: existing.rows.map((r) => r.id),
    });

    await storeWebAuthnChallenge(db, team.id, user.id, options.challenge, 'register');
    setPasskeyChallengeCookie(reply, config, options.challenge);
    return { options };
  });

  // Verifica e persiste uma passkey recém-registrada.
  app.post<{ Body: PasskeyRegisterVerifyBody }>(
    '/auth/passkey/register/verify',
    { preHandler: [app.requireAuth] },
    async (req, reply) => {
      const user = req.sessionUser!;
      const body = req.body;
      const challenge = req.cookies[PASSKEY_CHALLENGE_COOKIE];
      if (!challenge) throw new HttpError(400, 'challenge ausente ou expirado');

      if (!(await consumeWebAuthnChallenge(db, challenge, 'register', user.id))) {
        throw new HttpError(400, 'challenge ausente ou expirado');
      }

      const { rpID, origin } = resolveWebAuthnTargets(req, config);
      let verified;
      try {
        verified = await passkey.verifyRegistrationResponse({
          response: body.credential,
          expectedChallenge: challenge,
          expectedOrigin: origin,
          expectedRPID: rpID,
        });
      } catch (err) {
        req.log.warn(err, 'falha ao verificar registro de passkey');
        throw new HttpError(401, 'falha ao registrar passkey');
      }

      const team = await getTeam(db);
      if (!team) throw new HttpError(503, 'time não configurado');

      const transports = body.credential.response?.transports ?? [];
      const deviceName = body.deviceName?.trim() || 'Passkey';
      await db.query(
        `INSERT INTO passkey_credential
           (id, team_id, user_id, public_key, counter, transports, device_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          verified.id,
          team.id,
          user.id,
          verified.publicKey,
          verified.counter,
          transports,
          deviceName,
        ],
      );

      return reply.code(201).send({
        passkey: {
          id: verified.id,
          deviceName,
          createdAt: new Date().toISOString(),
          lastUsedAt: null,
        },
      });
    },
  );

  // Remove uma passkey do usuário autenticado.
  app.delete<{ Params: { id: string } }>(
    '/auth/passkey/:id',
    { preHandler: [app.requireAuth] },
    async (req, reply) => {
      const user = req.sessionUser!;
      const result = await db.query<{ id: string }>(
        'DELETE FROM passkey_credential WHERE id = $1 AND user_id = $2 RETURNING id',
        [req.params.id, user.id],
      );
      if (result.rows.length === 0) {
        throw new HttpError(404, 'passkey não encontrada');
      }
      return reply.code(204).send();
    },
  );

  // Gera as opções de autenticação por passkey (login, público).
  app.post('/auth/passkey/login/options', async (req, reply) => {
    const team = await getTeam(db);
    if (!team) throw new HttpError(503, 'time não configurado');

    const { rpID } = resolveWebAuthnTargets(req, config);
    const options = await passkey.generateAuthenticationOptions({ rpID });

    await storeWebAuthnChallenge(db, team.id, null, options.challenge, 'login');
    setPasskeyChallengeCookie(reply, config, options.challenge);
    return { options };
  });

  // Autentica com a passkey e abre a sessão (público).
  app.post<{ Body: PasskeyLoginVerifyBody }>(
    '/auth/passkey/login/verify',
    async (req, reply) => {
      const body = req.body;
      const challenge = req.cookies[PASSKEY_CHALLENGE_COOKIE];
      if (!challenge) throw new HttpError(401, 'passkey não reconhecida');

      const stored = (
        await db.query<PasskeyCredentialRow>(
          `SELECT id, team_id, user_id, public_key, counter, transports
           FROM passkey_credential WHERE id = $1`,
          [body.credential.id],
        )
      ).rows[0];
      if (!stored) throw new HttpError(401, 'passkey não reconhecida');

      if (!(await consumeWebAuthnChallenge(db, challenge, 'login'))) {
        throw new HttpError(401, 'passkey não reconhecida');
      }

      const { rpID, origin } = resolveWebAuthnTargets(req, config);
      let result;
      try {
        result = await passkey.verifyAuthenticationResponse({
          response: body.credential,
          expectedChallenge: challenge,
          expectedOrigin: origin,
          expectedRPID: rpID,
          credential: {
            id: stored.id,
            publicKey: stored.public_key,
            counter: Number(stored.counter),
            transports: stored.transports,
          },
        });
      } catch (err) {
        req.log.warn(err, 'falha ao verificar passkey');
        throw new HttpError(401, 'falha ao verificar passkey');
      }

      await db.query(
        'UPDATE passkey_credential SET counter = $1, last_used_at = now() WHERE id = $2',
        [result.newCounter, stored.id],
      );

      const userRow = await findUserById(db, stored.user_id);
      if (!userRow) throw new HttpError(401, 'passkey não reconhecida');
      const user = await toPublicUser(db, userRow);

      const token = await createSession(db, stored.team_id, user.id, config.cookie.maxAgeMs);
      setSessionCookie(reply, config, token);
      return { user };
    },
  );
}
