import * as T from 'three'
import { describe, type PartInfo, type PartKind } from './catalog'
import { engineMaterials, type Materials } from '../materials/metals'
import { vector } from '../geometry/shapes'
import type { EngineState } from '../kinematics/mechanism'
import type { Timing } from '../timing/cycle'
import type { GuideMotion } from '../../scene/view'

type Section = 'solid' | 'clip' | 'hide' | 'cap' | 'vehicle'
type Actuator = (part: T.Group, state: EngineState, timing: Timing, motion?: GuideMotion) => void

export type Part = {
  info: PartInfo
  root: T.Group
  object: T.Group
  offset: T.Vector3
  section: Section
  exterior: boolean
  pose?: Actuator
}

export class Assembly {
  readonly root = new T.Group()
  readonly parts: Part[] = []
  readonly material: Materials = engineMaterials()
  readonly sectionPlane = new T.Plane(vector(0, 0, -1), .004)

  add(kind: PartKind, options: {
    index?: number
    qualifier?: string
    section?: Section
    exterior?: boolean
    offset?: [number, number, number]
    pose?: Actuator
  } = {}) {
    const info = describe(kind, options.index, options.qualifier)
    const root = new T.Group()
    const object = new T.Group()
    root.name = info.id
    root.userData.part = info.id
    root.add(object)
    this.root.add(root)
    this.parts.push({ info, root, object, offset: vector(...(options.offset ?? [0, 0, 0])),
      section: options.section ?? 'solid', exterior: options.exterior ?? false, pose: options.pose })
    return object
  }
}
