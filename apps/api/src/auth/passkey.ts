import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from '@simplewebauthn/server';
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from '@simplewebauthn/server';
import type { FastifyRequest } from 'fastify';
import type { Config } from '../config.js';
import type { Database } from '../db/types.js';

/**
 * Seam de Passkey/WebAuthn. A implementação padrão usa `@simplewebauthn/server`
 * (criptografia WebAuthn real), injetável em `BuildAppOptions` para os testes
 * unitários trocarem por um verificador determinístico sem perder a cobertura
 * do fluxo HTTP, persistência e sessão.
 */
export interface RegisteredPasskey {
  /** Id da credencial (base64url). */
  id: string;
  /** Chave pública codificada em base64url. */
  publicKey: string;
  /** Contador de usos do autenticador (anti-replay). */
  counter: number;
}

export interface PasskeyVerifier {
  generateRegistrationOptions(input: {
    rpID: string;
    userName: string;
    userDisplayName: string;
    userID: string;
    excludeCredentialIds: string[];
  }): Promise<PublicKeyCredentialCreationOptionsJSON>;

  verifyRegistrationResponse(input: {
    response: RegistrationResponseJSON;
    expectedChallenge: string;
    expectedOrigin: string;
    expectedRPID: string;
  }): Promise<RegisteredPasskey>;

  generateAuthenticationOptions(input: {
    rpID: string;
  }): Promise<PublicKeyCredentialRequestOptionsJSON>;

  verifyAuthenticationResponse(input: {
    response: AuthenticationResponseJSON;
    expectedChallenge: string;
    expectedOrigin: string;
    expectedRPID: string;
    credential: {
      id: string;
      publicKey: string;
      counter: number;
      transports: string[];
    };
  }): Promise<{ newCounter: number }>;
}

const RP_NAME = 'SnapIn';

/** Implementação real com `@simplewebauthn/server`. */
export class SimpleWebAuthnVerifier implements PasskeyVerifier {
  async generateRegistrationOptions(
    input: Parameters<PasskeyVerifier['generateRegistrationOptions']>[0],
  ): Promise<PublicKeyCredentialCreationOptionsJSON> {
    return generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: input.rpID,
      userID: new TextEncoder().encode(input.userID),
      userName: input.userName,
      userDisplayName: input.userDisplayName,
      attestationType: 'none',
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
      excludeCredentials: input.excludeCredentialIds.map((id) => ({
        id,
        type: 'public-key' as const,
      })),
    });
  }

  async verifyRegistrationResponse(
    input: Parameters<PasskeyVerifier['verifyRegistrationResponse']>[0],
  ): Promise<RegisteredPasskey> {
    const result = await verifyRegistrationResponse({
      response: input.response,
      expectedChallenge: input.expectedChallenge,
      expectedOrigin: input.expectedOrigin,
      expectedRPID: input.expectedRPID,
    });
    if (!result.verified || !result.registrationInfo) {
      throw new Error('falha ao verificar registro de passkey');
    }
    const credential = result.registrationInfo.credential;
    return {
      id: credential.id,
      publicKey: Buffer.from(credential.publicKey).toString('base64url'),
      counter: credential.counter,
    };
  }

  async generateAuthenticationOptions(
    input: Parameters<PasskeyVerifier['generateAuthenticationOptions']>[0],
  ): Promise<PublicKeyCredentialRequestOptionsJSON> {
    return generateAuthenticationOptions({
      rpID: input.rpID,
      userVerification: 'preferred',
    });
  }

  async verifyAuthenticationResponse(
    input: Parameters<PasskeyVerifier['verifyAuthenticationResponse']>[0],
  ): Promise<{ newCounter: number }> {
    const result = await verifyAuthenticationResponse({
      response: input.response,
      expectedChallenge: input.expectedChallenge,
      expectedOrigin: input.expectedOrigin,
      expectedRPID: input.expectedRPID,
      credential: {
        id: input.credential.id,
        publicKey: Buffer.from(input.credential.publicKey, 'base64url'),
        counter: input.credential.counter,
        transports: input.credential.transports,
      },
    });
    if (!result.verified) throw new Error('falha ao verificar passkey');
    return { newCounter: result.authenticationInfo.newCounter };
  }
}

/**
 * Deriva `rpID` (hostname) e `origin` (origem completa) a partir do header
 * `Origin` ou, na ausência dele (ex. `app.inject`), do `config.frontendUrl`.
 * `localhost` e `127.0.0.1` são aceitos nativamente pelo verificador.
 */
export function resolveWebAuthnTargets(
  req: FastifyRequest,
  config: Config,
): { rpID: string; origin: string } {
  const raw = req.headers.origin ?? config.frontendUrl;
  const url = new URL(raw);
  return { rpID: url.hostname, origin: url.origin };
}

const PASSKEY_CHALLENGE_TTL_MS = 5 * 60 * 1000;

/** Grava um challenge WebAuthn de uso único. */
export async function storeWebAuthnChallenge(
  db: Database,
  teamId: string,
  userId: string | null,
  challenge: string,
  purpose: 'register' | 'login',
): Promise<void> {
  await db.query(
    `INSERT INTO webauthn_challenge (team_id, user_id, challenge, purpose, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      teamId,
      userId,
      challenge,
      purpose,
      new Date(Date.now() + PASSKEY_CHALLENGE_TTL_MS),
    ],
  );
}

/**
 * Consome (apaga) um challenge válido e não expirado, restrito ao `userId`
 * quando informado (registro). Devolve `true` uma única vez.
 */
export async function consumeWebAuthnChallenge(
  db: Database,
  challenge: string,
  purpose: 'register' | 'login',
  userId?: string,
): Promise<boolean> {
  const params: unknown[] = [challenge, purpose];
  let userClause = '';
  if (userId) {
    params.push(userId);
    userClause = 'AND user_id = $3';
  }
  const result = await db.query<{ id: string }>(
    `DELETE FROM webauthn_challenge
     WHERE challenge = $1 AND purpose = $2 AND expires_at > now() ${userClause}
     RETURNING id`,
    params,
  );
  return result.rows.length > 0;
}
