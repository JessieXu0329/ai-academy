export type TagType = 'scene' | 'tool' | 'role' | 'overseas'

export interface Tag {
  id: string
  name: string
  type: TagType
  parentId?: string | null
  icon?: string | null
  description?: string | null
  category?: string | null
  sortOrder: number
  url?: string | null
}

export interface DemandGap {
  id: string
  query: string
  count: number
  status: string
  createdAt: string
  updatedAt: string
}

export interface TutorialFeedback {
  id: string
  tutorialId: string
  userId: string | null
  result: string
  createdAt: string
  tutorial?: { title: string }
}

export interface Tutorial {
  id: string
  title: string
  description: string | null
  duration: number
  difficulty: string
  status: string
  toolName: string | null
  toolUrl: string | null
  videoUrl: string | null
  pdfUrl: string | null
  imageUrl: string | null
  steps: any
  prompt: string | null
  viewCount: number
  doneCount: number
  createdAt: string
  updatedAt: string
  tags?: TutorialTag[]
}

export interface TutorialTag {
  tutorialId: string
  tagId: string
  tag?: Tag
}

export interface TutorialSummary {
  id: string
  title: string
  description: string | null
  duration: number | null
  difficulty: string | null
  tool_name?: string | null
}

export interface CoachMessage {
  sender: 'user' | 'coach'
  text: string
}

export type CoachEvent =
  | { type: 'match'; tutorials: TutorialSummary[] }
  | { type: 'chunk'; content: string }
  | { type: 'image'; url: string; prompt: string }
  | { type: 'audio'; url: string; durationMs: number }
  | { type: 'end' }
  | { type: 'error'; message: string }
