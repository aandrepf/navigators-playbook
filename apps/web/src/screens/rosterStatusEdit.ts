import type { RosterPlayer, RosterStatus, UnavailabilityType, UpdateRosterStatusPayload } from '../api/client'
import { formatReturnDate } from '../lib/formatDate'

export const ROSTER_STATUS_ANNOUNCEMENT_KEY = 'rosterStatusAnnouncement'

export const SAVE_ROSTER_STATUS_ERROR = 'Não foi possível salvar a alteração de status do elenco.'

export const UNAVAILABILITY_TYPE_ERROR =
  'Escolha se a indisponibilidade é justificada ou injustificada.'

export const PAST_RETURN_DATE_ERROR = 'A data prevista de retorno não pode estar no passado.'

export const NOTE_TOO_LONG_ERROR = 'A observação pode ter no máximo 500 caracteres.'

export const CONFLICT_ROSTER_STATUS_ERROR =
  'O jogador atualizou o motivo enquanto você revisava. Revise o novo texto antes de classificar.'

export function todayInSaoPaulo(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)
  const year = parts.find((part) => part.type === 'year')?.value ?? '1970'
  const month = parts.find((part) => part.type === 'month')?.value ?? '01'
  const day = parts.find((part) => part.type === 'day')?.value ?? '01'
  return `${year}-${month}-${day}`
}

export function formatStatusAnnouncement(player: RosterPlayer): string {
  const playerName = player.name || player.email
  if (player.rosterStatus === 'disponivel') {
    return `Status do elenco de ${playerName} atualizado para Disponível.`
  }
  if (player.rosterStatus === 'reformado') {
    return `Status do elenco de ${playerName} atualizado para Reformado.`
  }
  if (player.rosterStatus === 'lesionado') {
    const formattedDate = formatReturnDate(player.expectedReturnAt)
    return formattedDate
      ? `Status do elenco de ${playerName} atualizado para Lesionado (retorno previsto: ${formattedDate}).`
      : `Status do elenco de ${playerName} atualizado para Lesionado.`
  }
  if (player.unavailabilityType === 'justificada') {
    return `Status do elenco de ${playerName} atualizado para Indisponível (Justificada).`
  }
  if (player.unavailabilityType === 'injustificada') {
    return `Status do elenco de ${playerName} atualizado para Indisponível (Injustificada).`
  }
  return `Status do elenco de ${playerName} atualizado para Indisponível (Aguardando análise).`
}

export type RosterStatusFieldError = 'unavailabilityType' | 'expectedReturnAt' | 'note'

export function validateRosterStatusDraft(input: {
  draftStatus: RosterStatus
  draftUnavailabilityType: UnavailabilityType | ''
  draftReturnDate: string
  draftNote: string
  today?: string
}): RosterStatusFieldError | null {
  if (input.draftStatus === 'indisponivel' && !input.draftUnavailabilityType) {
    return 'unavailabilityType'
  }
  const today = input.today ?? todayInSaoPaulo()
  if (input.draftStatus === 'lesionado' && input.draftReturnDate && input.draftReturnDate < today) {
    return 'expectedReturnAt'
  }
  if (input.draftNote.trim().length > 500) {
    return 'note'
  }
  return null
}

export function buildRosterStatusPayload(input: {
  player: RosterPlayer
  draftStatus: RosterStatus
  draftUnavailabilityType: UnavailabilityType | ''
  draftReturnDate: string
  draftNote: string
}): UpdateRosterStatusPayload {
  const payload: UpdateRosterStatusPayload = {
    rosterStatus: input.draftStatus,
    note: input.draftNote.trim() || null,
  }

  if (input.draftStatus === 'indisponivel' && input.draftUnavailabilityType) {
    payload.unavailabilityType = input.draftUnavailabilityType
    payload.expectedUnavailabilityReason = input.player.unavailabilityReason ?? null
  }

  if (input.draftStatus === 'lesionado') {
    payload.expectedReturnAt = input.draftReturnDate || null
  }

  return payload
}
