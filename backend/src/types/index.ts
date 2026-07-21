import { Request } from 'express'

export interface UserPayload {
  userId: string
  email: string
  isSubscribed?: boolean
  role?: string
}

export interface AuthenticatedRequest extends Request {
  user?: UserPayload
}

export interface TutorialStep {
  title: string
  content: string
}

export interface Tutorial {
  id: string
  title: string
  description: string | null
  video_url: string | null
  pdf_url: string | null
  duration: number
  difficulty: 'L1' | 'L2' | 'L3'
  status: 'draft' | 'published' | 'offline'
  tool_name: string | null
  tool_url: string | null
  steps: TutorialStep[] | null
  prompt: string | null
  created_at?: string
  updated_at?: string
}

export interface Tag {
  id: string
  name: string
  type: 'scene' | 'tool' | 'role' | 'overseas'
  parent_id?: string | null
  icon?: string | null
  sort_order: number
}
