import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { HttpError } from '../src/errors.js';
import { updateUserPhone } from '../src/users/users.js';
import {
  createTestContext,
  injectWithSession,
  registerViaEmail,
  type TestContext,
} from './helpers.js';

describe('perfil do usuário (PUT /me/phone)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });

  afterAll(async () => {
    await ctx.db.close();
  });

  it('rejeita requisição sem sessão autenticada com 401', async () => {
    const res = await ctx.app.inject({
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '+351 912 345 678' },
    });

    expect(res.statusCode).toBe(401);
    expect(res.json()).toEqual({ error: 'não autenticado' });
  });

  it('permite jogador salvar telefone, normaliza espaços e persiste em GET /auth/session', async () => {
    const player = await registerViaEmail(ctx, {
      email: 'phone-player@example.com',
      name: 'Jogador Telefone',
      role: 'jogador',
      positions: ['WR'],
    });
    expect(player.statusCode).toBe(200);
    expect(player.json().user.phone).toBeNull();

    const saved = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '+351 912 345 678' },
    });
    expect(saved.statusCode).toBe(200);
    expect(saved.json().user).toMatchObject({
      email: 'phone-player@example.com',
      role: 'jogador',
      phone: '+351 912 345 678',
    });

    const session = await injectWithSession(ctx, player, {
      method: 'GET',
      url: '/auth/session',
    });
    expect(session.statusCode).toBe(200);
    expect(session.json().user.phone).toBe('+351 912 345 678');

    const normalizedSpaces = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '  +351   912  345   678  ' },
    });
    expect(normalizedSpaces.statusCode).toBe(200);
    expect(normalizedSpaces.json().user.phone).toBe('+351 912 345 678');
  });

  it('permite head_coach salvar e atualizar telefone mantendo persistência na sessão', async () => {
    const headCoach = await registerViaEmail(ctx, {
      email: 'head@example.com',
      role: 'staff',
    });
    expect(headCoach.statusCode).toBe(200);
    expect(headCoach.json().user.subRoles).toContain('head_coach');

    const first = await injectWithSession(ctx, headCoach, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '+55 11 98765-4321' },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().user.phone).toBe('+55 11 98765-4321');

    const updated = await injectWithSession(ctx, headCoach, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '+34 612 345 678' },
    });
    expect(updated.statusCode).toBe(200);
    expect(updated.json().user.phone).toBe('+34 612 345 678');

    const session = await injectWithSession(ctx, headCoach, {
      method: 'GET',
      url: '/auth/session',
    });
    expect(session.statusCode).toBe(200);
    expect(session.json().user.phone).toBe('+34 612 345 678');
  });

  it('permite staff pendente e admin salvarem telefone incluindo limites E.164', async () => {
    const pendingStaff = await registerViaEmail(ctx, {
      email: 'pending-staff-phone@example.com',
      name: 'Staff Pendente',
      role: 'staff',
    });
    expect(pendingStaff.statusCode).toBe(200);
    expect(pendingStaff.json().user.approvalState).toBe('pendente');

    const savedPending = await injectWithSession(ctx, pendingStaff, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '+55 (11) 98765-4321' },
    });
    expect(savedPending.statusCode).toBe(200);
    expect(savedPending.json().user.phone).toBe('+55 (11) 98765-4321');

    const minDigits = await injectWithSession(ctx, pendingStaff, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '+1234567' },
    });
    expect(minDigits.statusCode).toBe(200);
    expect(minDigits.json().user.phone).toBe('+1234567');

    const admin = await registerViaEmail(ctx, {
      email: 'admin@example.com',
      role: 'staff',
    });
    expect(admin.statusCode).toBe(200);
    expect(admin.json().user.isAdmin).toBe(true);

    const maxDigits = await injectWithSession(ctx, admin, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '+123456789012345' },
    });
    expect(maxDigits.statusCode).toBe(200);
    expect(maxDigits.json().user.phone).toBe('+123456789012345');
  });

  it('limpa o telefone ao receber null, string vazia ou espaços', async () => {
    const player = await registerViaEmail(ctx, {
      email: 'phone-clear@example.com',
      phone: '+351 912 345 678',
      role: 'jogador',
    });
    expect(player.statusCode).toBe(200);
    expect(player.json().user.phone).toBe('+351 912 345 678');

    const clearedNull = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: null },
    });
    expect(clearedNull.statusCode).toBe(200);
    expect(clearedNull.json().user.phone).toBeNull();

    const sessionAfterNull = await injectWithSession(ctx, player, {
      method: 'GET',
      url: '/auth/session',
    });
    expect(sessionAfterNull.statusCode).toBe(200);
    expect(sessionAfterNull.json().user.phone).toBeNull();

    await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '+351 912 345 678' },
    });

    const clearedEmpty = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '' },
    });
    expect(clearedEmpty.statusCode).toBe(200);
    expect(clearedEmpty.json().user.phone).toBeNull();

    await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '+351 912 345 678' },
    });

    const clearedSpaces = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '   ' },
    });
    expect(clearedSpaces.statusCode).toBe(200);
    expect(clearedSpaces.json().user.phone).toBeNull();

    const sessionAfterSpaces = await injectWithSession(ctx, player, {
      method: 'GET',
      url: '/auth/session',
    });
    expect(sessionAfterSpaces.statusCode).toBe(200);
    expect(sessionAfterSpaces.json().user.phone).toBeNull();
  });

  it('rejeita telefones e payloads inválidos com 400', async () => {
    const player = await registerViaEmail(ctx, {
      email: 'phone-invalid@example.com',
      role: 'jogador',
    });
    expect(player.statusCode).toBe(200);

    const invalidFormats = [
      '+351',
      '912345678',
      '+0123456789',
      '+351 abcdefg',
      '+351 12',
      '+1234567890123456',
      '+1 (2) (3) (4) (5) (6) (7) 8901',
    ];

    for (const phone of invalidFormats) {
      const res = await injectWithSession(ctx, player, {
        method: 'PUT',
        url: '/me/phone',
        payload: { phone },
      });
      expect(res.statusCode, `esperado 400 para "${phone}"`).toBe(400);
      expect(res.json()).toEqual({
        error: 'informe um número de telefone válido com prefixo internacional',
      });
    }

    const numericPhone = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: 912345678 },
    });
    expect(numericPhone.statusCode).toBe(400);
    expect(numericPhone.json()).toEqual({
      error: 'informe um número de telefone válido',
    });

    const booleanPhone = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: true },
    });
    expect(booleanPhone.statusCode).toBe(400);
    expect(booleanPhone.json()).toEqual({
      error: 'informe um número de telefone válido',
    });

    const missingPhone = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: {},
    });
    expect(missingPhone.statusCode).toBe(400);
    expect(missingPhone.json()).toEqual({
      error: 'campo phone é obrigatório',
    });

    const extraProperty = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: '+351 912 345 678', extra: 'valor' },
    });
    expect(extraProperty.statusCode).toBe(400);
    expect(extraProperty.json()).toEqual({
      error: 'propriedades extras não são permitidas',
    });

    const extraWithNull = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: { phone: null, foo: 1 },
    });
    expect(extraWithNull.statusCode).toBe(400);
    expect(extraWithNull.json()).toEqual({
      error: 'propriedades extras não são permitidas',
    });

    const arrayBody = await injectWithSession(ctx, player, {
      method: 'PUT',
      url: '/me/phone',
      payload: [],
    });
    expect(arrayBody.statusCode).toBe(400);
    expect(arrayBody.json()).toEqual({
      error: 'corpo da requisição inválido',
    });
  });

  it('updateUserPhone lança HttpError 401 quando o usuário não existe', async () => {
    await expect(
      updateUserPhone(
        ctx.db,
        '00000000-0000-0000-0000-000000000000',
        '+351 912 345 678',
      ),
    ).rejects.toMatchObject({
      statusCode: 401,
      message: 'não autenticado',
    });
    await expect(
      updateUserPhone(
        ctx.db,
        '00000000-0000-0000-0000-000000000000',
        null,
      ),
    ).rejects.toBeInstanceOf(HttpError);
  });
});
