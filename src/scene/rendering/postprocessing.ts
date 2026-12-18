import * as T from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

export type HighQualityComposer = {
  composer: EffectComposer
  setSize: (width: number, height: number) => void
  dispose: () => void
}

/**
 * Dynamically-loadable high-quality post-processing pipeline (GTAO + UnrealBloom + OutputPass).
 * Intended to be loaded on demand via `import('./postprocessing')` only when `quality === 'high'`.
 */
export function createHighQualityComposer(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.Camera,
  width: number,
  height: number,
): HighQualityComposer {
  const safeWidth = Math.max(1, Math.floor(width))
  const safeHeight = Math.max(1, Math.floor(height))

  // A half-float render target keeps emissive light above the bloom threshold.
  const target = new T.WebGLRenderTarget(safeWidth, safeHeight, {
    type: T.HalfFloatType,
    samples: 2,
  })
  const composer = new EffectComposer(renderer, target)
  const renderPass = new RenderPass(scene, camera)
  const gtaoPass = new GTAOPass(scene, camera, safeWidth, safeHeight)
  gtaoPass.updateGtaoMaterial({
    radius: 0.018,
    thickness: 0.012,
    distanceFallOff: 0.6,
    samples: 8,
  })
  const bloomPass = new UnrealBloomPass(new T.Vector2(safeWidth, safeHeight), 0.12, 0.32, 1.18)
  const outputPass = new OutputPass()

  composer.addPass(renderPass)
  composer.addPass(gtaoPass)
  composer.addPass(bloomPass)
  composer.addPass(outputPass)
  composer.setSize(safeWidth, safeHeight)

  return {
    composer,
    setSize(nextWidth: number, nextHeight: number) {
      const w = Math.max(1, Math.floor(nextWidth))
      const h = Math.max(1, Math.floor(nextHeight))
      composer.setSize(w, h)
    },
    dispose() {
      renderPass.dispose()
      gtaoPass.dispose()
      bloomPass.dispose()
      outputPass.dispose()
      composer.dispose()
    },
  }
}
