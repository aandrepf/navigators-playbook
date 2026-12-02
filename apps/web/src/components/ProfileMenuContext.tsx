import { createContext, useContext } from 'react'

export type ProfileMenuState = 'closed' | 'open' | 'closing'

export interface ProfileMenuContextValue {
  isOpen: boolean
  menuState: ProfileMenuState
  setOpen: (open: boolean) => void
  toggle: () => void
}

const noop = () => {}

export const ProfileMenuContext = createContext<ProfileMenuContextValue>({
  isOpen: false,
  menuState: 'closed',
  setOpen: noop,
  toggle: noop,
})

export function useProfileMenu(): ProfileMenuContextValue {
  return useContext(ProfileMenuContext)
}
