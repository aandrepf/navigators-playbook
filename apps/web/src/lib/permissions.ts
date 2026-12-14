import type { User } from '../api/client'

export function canAccessStaffArea(user: User | null | undefined): boolean {
  return Boolean(
    user && (user.isAdmin || (user.role === 'staff' && user.approvalState === 'ativo')),
  )
}

export function canAdministerStaff(user: User | null | undefined): boolean {
  return Boolean(
    user &&
      (user.isAdmin ||
        (user.role === 'staff' &&
          user.approvalState === 'ativo' &&
          user.subRoles.includes('head_coach'))),
  )
}

export function isPendingStaff(user: User | null | undefined): boolean {
  return Boolean(user && user.role === 'staff' && user.approvalState === 'pendente')
}

export function isRejectedStaff(user: User | null | undefined): boolean {
  return Boolean(user && user.role === 'staff' && user.approvalState === 'recusado')
}
