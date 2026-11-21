import * as T from 'three'

function microtexture() {
  const size = 128
  const bytes = new Uint8Array(size * size * 4)
  let seed = 713
  for (let i = 0; i < bytes.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const value = 75 + (seed >>> 25)
    bytes.set([value, value, value, 255], i)
  }
  const texture = new T.DataTexture(bytes, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

export function engineMaterials() {
  const grain = microtexture()
  const metal = (color: number, metalness: number, roughness: number, bumpScale = 0) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, bumpScale, bumpMap: bumpScale ? grain : null })
  return {
    cast: metal(0x969da2, .62, .46, .0007),
    milled: metal(0xc3cbd2, .79, .29, .0001),
    polish: metal(0xd0d7db, .92, .22),
    forged: metal(0x545c62, .8, .37, .00045),
    iron: metal(0x30373b, .69, .39, .0004),
    section: metal(0xc8b58c, .66, .45, .00034),
    copper: metal(0xb97848, .75, .29),
    heat: metal(0x8c6953, .67, .44, .0006),
    plastic: metal(0x24282c, .14, .41, .00032),
    rubber: metal(0x14171b, .02, .74, .0004),
    ceramic: metal(0xe7e3d7, .04, .28),
    cap: metal(0xe9ae35, .19, .35),
    seal: metal(0x69483f, .25, .53),
    injectorBand: metal(0x58accc, .05, .42),
    texture: grain,
  }
}
export type Materials = ReturnType<typeof engineMaterials>
