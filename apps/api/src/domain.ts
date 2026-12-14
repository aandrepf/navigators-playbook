/**
 * Vocabulário do domínio (GLOSSARY.md) como tipos do backend.
 *
 * Os valores em texto são os mesmos que vão para o banco e para o JSON da API:
 * snake_case para subpapéis, unidades e status. As *chaves* do JSON são camelCase.
 */

/** Fuso horário oficial do time para dia civil e renderização. */
export const TEAM_TIMEZONE = 'Europe/Lisbon';

export const ROLES = ['jogador', 'staff'] as const;
export type Role = (typeof ROLES)[number];

export const APPROVAL_STATES = ['ativo', 'pendente', 'recusado'] as const;
export type ApprovalState = (typeof APPROVAL_STATES)[number];

export const UNITS = ['ofensiva', 'defesa', 'special_teams'] as const;
export type Unit = (typeof UNITS)[number];

export const POSITION_CATALOG = {
  ofensiva: ['QB', 'RB', 'FB', 'WR', 'TE', 'OL'],
  defesa: ['DL', 'LB', 'CB', 'S'],
  special_teams: ['K', 'P', 'LS', 'KR/PR', 'Gunner'],
} as const satisfies Record<Unit, readonly string[]>;

export type PositionApprovalState = 'pendente' | 'aprovada';

export interface PlayerPosition {
  unit: Unit;
  position: string;
  approvalState: PositionApprovalState;
}

export function unitForPosition(position: string): Unit | null {
  for (const [unit, positions] of Object.entries(POSITION_CATALOG) as Array<
    [Unit, readonly string[]]
  >) {
    if (positions.includes(position)) return unit;
  }
  return null;
}

export const ROSTER_STATUSES = [
  'disponivel',
  'indisponivel',
  'lesionado',
  'reformado',
] as const;
export type RosterStatus = (typeof ROSTER_STATUSES)[number];

export const UNAVAILABILITY_TYPES = ['justificada', 'injustificada'] as const;
export type UnavailabilityType = (typeof UNAVAILABILITY_TYPES)[number];

/**
 * Subpapéis do staff. Head coach, coordenador ofensivo e coordenador defensivo
 * são exclusivos por time; coordenador de special teams é aditivo.
 */
export const STAFF_SUBROLES = [
  'head_coach',
  'coordenador_ofensivo',
  'coordenador_defensivo',
  'coordenador_special_teams',
] as const;
export type StaffSubrole = (typeof STAFF_SUBROLES)[number];

export const EXCLUSIVE_STAFF_SUBROLES = [
  'head_coach',
  'coordenador_ofensivo',
  'coordenador_defensivo',
] as const;
export type ExclusiveStaffSubrole = (typeof EXCLUSIVE_STAFF_SUBROLES)[number];

export function isStaffSubrole(value: unknown): value is StaffSubrole {
  return (
    typeof value === 'string' &&
    (STAFF_SUBROLES as readonly string[]).includes(value)
  );
}

export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

export function isUnit(value: unknown): value is Unit {
  return typeof value === 'string' && (UNITS as readonly string[]).includes(value);
}

export function isRosterStatus(value: unknown): value is RosterStatus {
  return (
    typeof value === 'string' &&
    (ROSTER_STATUSES as readonly string[]).includes(value)
  );
}

export function isUnavailabilityType(value: unknown): value is UnavailabilityType {
  return (
    typeof value === 'string' &&
    (UNAVAILABILITY_TYPES as readonly string[]).includes(value)
  );
}

/** Representação pública de um usuário (nunca inclui justificativa de terceiros nem segredos). */
export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  role: Role;
  approvalState: ApprovalState;
  isAdmin: boolean;
  /** Subpapéis do staff (vazio para jogador). */
  subRoles: StaffSubrole[];
  positions: PlayerPosition[];
  units: Unit[];
  /** Status no elenco (`null` para staff). */
  rosterStatus: RosterStatus | null;
  rosterNote: string | null;
  expectedReturnAt: string | null;
  unavailabilityType: UnavailabilityType | null;
  unavailabilityReason: string | null;
}

/** Jogador do elenco retornado em `GET /roster` e `PATCH /roster/:playerId/status` (restrito a staff ativo). */
export interface RosterPlayer {
  id: string;
  userId: string;
  name: string | null;
  email: string;
  rosterStatus: RosterStatus;
  note: string | null;
  expectedReturnAt: string | null;
  unavailabilityType: UnavailabilityType | null;
  unavailabilityReason: string | null;
  positions: PlayerPosition[];
  units: Unit[];
}

/** Cadastro de staff aguardando aprovação, visível só para head coach. */
export interface PendingStaff {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
}

/** Membro ativo do staff retornado pelas rotas de administração de staff. */
export interface StaffMember {
  id: string;
  email: string;
  name: string | null;
  isAdmin: boolean;
  subRoles: StaffSubrole[];
  createdAt: string;
}
