import { createContext, useContext } from 'react'

export interface ProfileMenuContextValue {
  isOpen: boolean
  setOpen: (open: boolean) => void
  toggle: () => void
}

const noop = () => {}

export const ProfileMenuContext = createContext<ProfileMenuContextValue>({
  isOpen: false,
  setOpen: noop,
  toggle: noop,
})

export function useProfileMenu(): ProfileMenuContextValue {
  return useContext(ProfileMenuContext)
}
