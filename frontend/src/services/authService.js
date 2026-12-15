import { apiRequest } from './api.js'

export async function getCurrentUser() {
  return apiRequest('/api/user')
}

export async function signInWithPassword({ email, password, remember = false, signal } = {}) {
  if (!email?.trim()) throw new Error('Enter your email address.')
  if (!password) throw new Error('Enter your password.')

  await apiRequest('/sanctum/csrf-cookie')
  const result = await apiRequest('/api/login', {
    method: 'POST',
    signal,
    body: JSON.stringify({
      email: email.trim(),
      password,
      remember,
    }),
  })
  return result.user || result.data || result
}

export async function logout() {
  return apiRequest('/logout', { method: 'POST' })
}
