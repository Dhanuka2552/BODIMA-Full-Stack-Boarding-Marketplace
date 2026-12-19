import { createContext, useContext } from 'react'
import { useCommunicationResource, type Page } from './resource'

export interface Notice {
  _id: string
  title: string
  description: string
  href: string
  createdAt: string
  readAt?: string
}

export function useNotificationPreview() {
  return useCommunicationResource<Page<Notice>>('notifications', 12000)
}

export const NotificationContext = createContext<ReturnType<typeof useNotificationPreview> | null>(null)
export const useNotificationContext = () => useContext(NotificationContext)
