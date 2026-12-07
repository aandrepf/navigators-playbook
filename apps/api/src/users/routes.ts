import type { FastifyInstance } from 'fastify';
import type { Config } from '../config.js';
import type { Database } from '../db/types.js';
import { HttpError } from '../errors.js';
import { updateUserPhone } from './users.js';

export interface UserRoutesOptions {
  db: Database;
  config: Config;
}

const PHONE_RE = /^\+[1-9][0-9\s()-]{5,28}$/;
const MAX_PHONE_LENGTH = 30;
const MIN_PHONE_DIGITS = 7;
const MAX_PHONE_DIGITS = 15;

function parsePhone(raw: unknown): string | null {
  if (raw === null) return null;
  if (typeof raw !== 'string') {
    throw new HttpError(400, 'informe um número de telefone válido');
  }
  const normalized = raw.trim().replace(/\s+/g, ' ');
  if (!normalized) return null;

  const digitsCount = normalized.replace(/\D/g, '').length;
  if (
    normalized.length > MAX_PHONE_LENGTH ||
    !PHONE_RE.test(normalized) ||
    digitsCount < MIN_PHONE_DIGITS ||
    digitsCount > MAX_PHONE_DIGITS
  ) {
    throw new HttpError(
      400,
      'informe um número de telefone válido com prefixo internacional',
    );
  }
  return normalized;
}

/**
 * Rotas do perfil do usuário autenticado:
 * - `PUT /me/phone`: atualização ou limpeza do contacto telefónico.
 */
export async function userRoutes(
  app: FastifyInstance,
  opts: UserRoutesOptions,
): Promise<void> {
  const { db } = opts;

  app.put('/me/phone', { preHandler: [app.requireAuth] }, async (req) => {
    const sessionUser = req.sessionUser!;
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new HttpError(400, 'corpo da requisição inválido');
    }

    const record = body as Record<string, unknown>;
    if (!Object.hasOwn(record, 'phone')) {
      throw new HttpError(400, 'campo phone é obrigatório');
    }
    if (Object.keys(record).some((key) => key !== 'phone')) {
      throw new HttpError(400, 'propriedades extras não são permitidas');
    }

    const normalizedPhone = parsePhone(record.phone);
    const user = await updateUserPhone(db, sessionUser.id, normalizedPhone);
    return { user };
  });
}
