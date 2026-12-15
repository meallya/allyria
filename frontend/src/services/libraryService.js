import { apiRequest } from './api.js'

export function getDashboard(signal) {
  return apiRequest('/api/dashboard', { signal })
}

export function getOverview(endpoint, signal) {
  return apiRequest(`/api/${endpoint}`, { signal })
}

export async function getReadingGoals(signal) {
  const result = await apiRequest('/api/reading-goals', { signal })
  return result.data
}

export async function createReadingGoal(data) {
  const result = await apiRequest('/api/reading-goals', {
    method: 'POST',
    body: JSON.stringify(data),
  })
  return result.data
}

export function deleteReadingGoal(goalId) {
  return apiRequest(`/api/reading-goals/${goalId}`, { method: 'DELETE' })
}
