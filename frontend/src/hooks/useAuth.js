import { useContext } from 'react'
import { AuthContext } from './AuthContext.js'
import { signInWithPassword, logout as logoutRequest } from '../services/authService.js'

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }

  return {
    ...context,
    signIn: async (options) => {
      const currentUser = await signInWithPassword(options)
      context.setAuthenticatedUser(currentUser)
    },
    signOut: async () => {
      await logoutRequest()
      context.setUnauthenticated()
    },
  }
}
