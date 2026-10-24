import { useSyncExternalStore } from 'react'
import { getStatus, subscribe } from './engine'

export function useSyncStatus() {
  return useSyncExternalStore(subscribe, getStatus)
}
