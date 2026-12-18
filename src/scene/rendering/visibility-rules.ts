import * as T from 'three'
import type { Part } from '../../engine/components/assembly'
import type { PartKind } from '../../engine/components/catalog'
import { vehicleSystems, type VehicleView } from '../../engine/components/vehicle-systems'

const originalMaterials = new WeakMap<T.Mesh, T.Material | T.Material[]>()

/**
 * Creates a single shared translucent material for selective ghosting of occluder parts.
 * Reuse this instance across frames to avoid per-frame material cloning and shader recompilation.
 */
export function createGhostMaterial(): T.MeshPhysicalMaterial {
  return new T.MeshPhysicalMaterial({
    color: 0xb8c7d9,
    opacity: 0.16,
    transparent: true,
    depthWrite: false,
    roughness: 0.35,
    metalness: 0.1,
  })
}

function restoreMeshMaterial(mesh: T.Mesh): void {
  const original = originalMaterials.get(mesh)
  if (!original) return
  mesh.material = original
  originalMaterials.delete(mesh)
}

/**
 * Applies soft ghosting only to occluder parts (`ghostKinds`), keeping highlighted target parts
 * (`highlightKinds`) 100% opaque and restoring original materials cleanly when cleared.
 */
export function applySelectiveGhosting(
  parts: readonly Part[],
  ghostKinds: readonly PartKind[] | undefined,
  highlightKinds: readonly PartKind[] | undefined,
  ghostMat: T.Material,
): void {
  const ghostSet = ghostKinds && ghostKinds.length > 0 ? new Set<PartKind>(ghostKinds) : null
  const highlightSet = highlightKinds && highlightKinds.length > 0 ? new Set<PartKind>(highlightKinds) : null

  for (const part of parts) {
    const isHighlighted = highlightSet?.has(part.info.kind) ?? false
    const shouldGhost = !isHighlighted && (ghostSet?.has(part.info.kind) ?? false)

    if (isHighlighted && part.section !== 'cap') {
      part.root.visible = true
    }

    part.object.traverse((node) => {
      if (!(node instanceof T.Mesh)) return

      if (shouldGhost) {
        if (!originalMaterials.has(node)) {
          originalMaterials.set(node, node.material)
        }
        node.material = ghostMat
        node.castShadow = false
      } else {
        restoreMeshMaterial(node)
      }
    })
  }
}

/**
 * Ensures switching scale (`vehicleScope`) or vehicle system (`vehicleView`) never leaves
 * a hidden or out-of-scope part selected (e.g., `washerPump` selected after switching to Engine view).
 */
export function resolveVisiblePartFallback(
  parts: readonly Part[],
  currentSelected: string,
  vehicleScope: boolean,
  vehicleView: VehicleView,
): string {
  const allowedKinds =
    vehicleScope && vehicleView !== 'overview'
      ? new Set<PartKind>(vehicleSystems[vehicleView].parts)
      : null

  const isEligible = (part: Part): boolean => {
    if (part.section === 'cap') return false
    if (!part.root.visible) return false
    if (!vehicleScope && part.section === 'vehicle') return false
    if (allowedKinds && !allowedKinds.has(part.info.kind)) return false
    return true
  }

  const current = parts.find((part) => part.info.id === currentSelected)
  if (current && isEligible(current)) {
    return current.info.id
  }

  if (allowedKinds) {
    const systemMatch = parts.find((part) => isEligible(part) && allowedKinds.has(part.info.kind))
    if (systemMatch) return systemMatch.info.id
  }

  if (!vehicleScope) {
    const enginePreferred = parts.find(
      (part) => isEligible(part) && (part.info.kind === 'block' || part.info.kind === 'piston'),
    )
    if (enginePreferred) return enginePreferred.info.id
  }

  const firstVisible = parts.find((part) => isEligible(part))
  if (firstVisible) return firstVisible.info.id

  const firstInspectable = parts.find((part) => part.section !== 'cap')
  return firstInspectable ? firstInspectable.info.id : currentSelected
}
