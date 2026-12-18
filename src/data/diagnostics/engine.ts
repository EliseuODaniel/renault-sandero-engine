import type { DiagnosticNode, DiagnosticTree, DtcEntry } from '../schema'

export interface DiagnosticSession {
  treeId: string
  currentNodeId: string
  history: string[]
}

export function startSession(tree: DiagnosticTree): DiagnosticSession {
  return {
    treeId: tree.id,
    currentNodeId: tree.entryNodeId,
    history: [],
  }
}

export function answerBranch(
  tree: DiagnosticTree,
  session: DiagnosticSession,
  nextNodeId: string,
): DiagnosticSession {
  if (session.treeId !== tree.id) return session
  if (!Object.prototype.hasOwnProperty.call(tree.nodes, nextNodeId)) {
    return session
  }
  return {
    treeId: session.treeId,
    currentNodeId: nextNodeId,
    history: [...session.history, session.currentNodeId],
  }
}

export function goBack(session: DiagnosticSession): DiagnosticSession {
  if (session.history.length === 0) return session
  const nextHistory = session.history.slice(0, -1)
  const previousNodeId = session.history[session.history.length - 1]
  return {
    treeId: session.treeId,
    currentNodeId: previousNodeId,
    history: nextHistory,
  }
}

export function getActiveNode(
  tree: DiagnosticTree,
  session: DiagnosticSession,
): DiagnosticNode | undefined {
  if (session.treeId !== tree.id) return undefined
  return tree.nodes[session.currentNodeId]
}

function normalizeQuery(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export function searchDiagnostics(
  trees: readonly DiagnosticTree[],
  dtcs: readonly DtcEntry[],
  query: string,
): { trees: DiagnosticTree[]; dtcs: DtcEntry[] } {
  const normalized = normalizeQuery(query)
  if (!normalized) {
    return {
      trees: [...trees],
      dtcs: [...dtcs],
    }
  }

  const tokens = normalized.split(/\s+/).filter(Boolean)

  const matchedTrees = trees.filter(tree => {
    const haystack = normalizeQuery(
      [
        tree.id,
        tree.symptom,
        ...tree.aliases,
        ...tree.dtcCodes,
        ...tree.hypotheses.map(h => h.cause),
      ].join(' '),
    )
    return tokens.every(token => haystack.includes(token))
  })

  const matchedDtcs = dtcs.filter(dtc => {
    const haystack = normalizeQuery(
      [
        dtc.code,
        dtc.title,
        dtc.meaningBasic,
        dtc.meaningTechnical,
        dtc.diagnosticTreeId,
      ].join(' '),
    )
    return tokens.every(token => haystack.includes(token))
  })

  return {
    trees: matchedTrees,
    dtcs: matchedDtcs,
  }
}
