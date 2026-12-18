import { useSyncExternalStore } from 'react'
import type { AudienceLevel, PillarId, ReferenceTabId } from '../data/schema'

export type ReferenceTab = ReferenceTabId
export type MobileSheetState = 'peek' | 'half' | 'full'

export type WorkspaceState = Readonly<{
  pillar: PillarId
  audienceLevel: AudienceLevel
  activeReferenceTab: ReferenceTab
  activeDiagnosticId: string | null
  activeDiagnosticNodeId: string | null
  activeGuideId: string | null
  activeGuideStep: number
  searchOpen: boolean
  searchQuery: string
  mobileSheetState: MobileSheetState
}>

const INITIAL_WORKSPACE: WorkspaceState = {
  pillar: 'know',
  audienceLevel: 'basic',
  activeReferenceTab: 'specs',
  activeDiagnosticId: null,
  activeDiagnosticNodeId: null,
  activeGuideId: null,
  activeGuideStep: 0,
  searchOpen: false,
  searchQuery: '',
  mobileSheetState: 'peek',
}

let state: WorkspaceState = { ...INITIAL_WORKSPACE }
const listeners = new Set<() => void>()

function update(partial: Partial<WorkspaceState>): void {
  let changed = false
  for (const key of Object.keys(partial) as (keyof WorkspaceState)[]) {
    if (state[key] !== partial[key]) {
      changed = true
      break
    }
  }
  if (!changed) return
  state = { ...state, ...partial }
  for (const listener of listeners) listener()
}

export const workspaceStore = {
  getSnapshot(): WorkspaceState {
    return state
  },

  subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },

  setPillar(pillar: PillarId): void {
    update({ pillar })
  },

  setAudienceLevel(audienceLevel: AudienceLevel): void {
    update({ audienceLevel })
  },

  setActiveReferenceTab(activeReferenceTab: ReferenceTab): void {
    update({ activeReferenceTab })
  },

  setActiveDiagnostic(activeDiagnosticId: string | null, activeDiagnosticNodeId: string | null = null): void {
    update({ activeDiagnosticId, activeDiagnosticNodeId })
  },

  setActiveDiagnosticNodeId(activeDiagnosticNodeId: string | null): void {
    update({ activeDiagnosticNodeId })
  },

  setActiveGuide(activeGuideId: string | null, activeGuideStep = 0): void {
    update({ activeGuideId, activeGuideStep })
  },

  setActiveGuideStep(activeGuideStep: number): void {
    update({ activeGuideStep: Math.max(0, Math.floor(activeGuideStep)) })
  },

  setSearchOpen(searchOpen: boolean): void {
    update({ searchOpen })
  },

  setSearchQuery(searchQuery: string): void {
    update({ searchQuery })
  },

  setMobileSheetState(mobileSheetState: MobileSheetState): void {
    update({ mobileSheetState })
  },

  resetWorkspace(): void {
    state = { ...INITIAL_WORKSPACE }
    for (const listener of listeners) listener()
  },
}

export function useWorkspace(): WorkspaceState {
  return useSyncExternalStore(
    workspaceStore.subscribe,
    workspaceStore.getSnapshot,
    workspaceStore.getSnapshot,
  )
}
