import * as THREE from 'three'
import { SETTINGS } from './settings.js'

// 以底中心、等距側壁點與頂中心組成可旋轉對稱的陶胚輪廓。
export function createPottery() {
  const profilePoints = [new THREE.Vector2(0, 0)]

  for (let pointIndex = 0; pointIndex < SETTINGS.claySideProfilePointCount; pointIndex += 1) {
    const heightRatio = pointIndex / (SETTINGS.claySideProfilePointCount - 1)
    profilePoints.push(
      new THREE.Vector2(
        SETTINGS.initialClayRadius,
        SETTINGS.initialClayHeight * heightRatio,
      ),
    )
  }

  profilePoints.push(new THREE.Vector2(0, SETTINGS.initialClayHeight))

  const geometry = new THREE.LatheGeometry(
    profilePoints,
    SETTINGS.clayRadialSegments,
  )

  // 頂點編號 = 圓周分段編號 × 輪廓點數 + 輪廓點編號；
  // LatheGeometry 外層是圓周分段、內層是輪廓點，供任務 2.2 就地更新位置使用。
  const material = new THREE.MeshStandardMaterial({
    color: SETTINGS.clayColor,
    flatShading: SETTINGS.clayFlatShading,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.y = SETTINGS.wheelThickness

  const triangleCount = geometry.index
    ? geometry.index.count / 3
    : geometry.getAttribute('position').count / 3

  return { mesh, triangleCount }
}
