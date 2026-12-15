export interface AuthUser {
  id: number
  name: string
  email: string
}

export interface BookSummary {
  id: number
  title: string
  author: string | null
  cover_path: string | null
  category?: { id: number; name: string } | null
}
