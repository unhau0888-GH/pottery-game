import * as THREE from 'three'
import { SETTINGS } from './settings.js'

// 以底中心、等距側壁點與頂中心組成可旋轉對稱的陶胚輪廓。
export function createPottery() {
  const radii = Array(SETTINGS.claySideProfilePointCount).fill(SETTINGS.initialClayRadius)
  let height = SETTINGS.initialClayHeight
  let clayVolume = height * calculateK(radii)
  const profilePointCount = SETTINGS.claySideProfilePointCount + 2
  const profilePoints = [new THREE.Vector2(0, 0)]

  for (let pointIndex = 0; pointIndex < radii.length; pointIndex += 1) {
    profilePoints.push(
      new THREE.Vector2(
        radii[pointIndex],
        height * pointIndex / (radii.length - 1),
      ),
    )
  }
  profilePoints.push(new THREE.Vector2(0, height))

  const geometry = new THREE.LatheGeometry(profilePoints, SETTINGS.clayRadialSegments)

  // 頂點編號 = 圓周分段編號 × 輪廓點數 + 輪廓點編號；
  // LatheGeometry 外層是圓周分段、內層是輪廓點，供任務 2.2 就地更新位置使用。
  const material = new THREE.MeshStandardMaterial({
    color: SETTINGS.clayColor,
    flatShading: SETTINGS.clayFlatShading,
  })
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.y = SETTINGS.wheelThickness

  // 以分段圓台積分計算輪廓的體積係數 K。
  function calculateK(profileRadii) {
    let sum = 0
    for (let index = 0; index < profileRadii.length - 1; index += 1) {
      const currentRadius = profileRadii[index]
      const nextRadius = profileRadii[index + 1]
      sum += (
        currentRadius ** 2
        + currentRadius * nextRadius
        + nextRadius ** 2
      ) / 3
    }
    return Math.PI / (profileRadii.length - 1) * sum
  }

  // 直接依照 LatheGeometry 的頂點排列更新各圓周分段，保留原本幾何物件。
  function updateGeometry() {
    const positions = geometry.getAttribute('position')

    for (let segmentIndex = 0; segmentIndex <= SETTINGS.clayRadialSegments; segmentIndex += 1) {
      const angle = segmentIndex / SETTINGS.clayRadialSegments * Math.PI * 2
      const sinAngle = Math.sin(angle)
      const cosAngle = Math.cos(angle)

      for (let profileIndex = 0; profileIndex < profilePointCount; profileIndex += 1) {
        let radius = 0
        let pointHeight = 0

        if (profileIndex > 0 && profileIndex < profilePointCount - 1) {
          const sideIndex = profileIndex - 1
          radius = radii[sideIndex]
          pointHeight = height * sideIndex / (radii.length - 1)
        } else if (profileIndex === profilePointCount - 1) {
          pointHeight = height
        }

        const vertexIndex = segmentIndex * profilePointCount + profileIndex
        positions.setXYZ(
          vertexIndex,
          radius * sinAngle,
          pointHeight,
          radius * cosAngle,
        )
      }
    }

    positions.needsUpdate = true
    geometry.computeBoundingSphere()
    geometry.computeBoundingBox()
    if (!SETTINGS.clayFlatShading) {
      geometry.computeVertexNormals()
    }
  }

  // 半徑改變時以目標體積重算高度，超出高度範圍時更新目標體積。
  function setRadii(nextRadii) {
    radii.splice(0, radii.length, ...nextRadii)
    const shapeFactor = calculateK(radii)
    const unconstrainedHeight = clayVolume / shapeFactor
    height = THREE.MathUtils.clamp(
      unconstrainedHeight,
      SETTINGS.minClayHeight,
      SETTINGS.maxClayHeight,
    )
    clayVolume = height * shapeFactor
    updateGeometry()
  }

  // 依指定高度更新輪廓；用於按下頂面時依比例縮小並保持土量。
  function setShape(nextRadii, nextHeight) {
    radii.splice(0, radii.length, ...nextRadii)
    height = nextHeight
    clayVolume = height * calculateK(radii)
    updateGeometry()
  }

  // 依目前高度在線性輪廓中插值，取得接觸位置的半徑。
  function getRadiusAtHeight(localHeight) {
    const position = THREE.MathUtils.clamp(localHeight / height, 0, 1)
      * (radii.length - 1)
    const lowerIndex = Math.min(Math.floor(position), radii.length - 2)
    const fraction = position - lowerIndex
    return THREE.MathUtils.lerp(radii[lowerIndex], radii[lowerIndex + 1], fraction)
  }

  const triangleCount = geometry.index
    ? geometry.index.count / 3
    : geometry.getAttribute('position').count / 3

  return {
    mesh,
    triangleCount,
    setRadii,
    setShape,
    getRadii: () => radii.slice(),
    getHeight: () => height,
    getVolume: () => clayVolume,
    getRadiusAtHeight,
    reset() {
      radii.splice(
        0,
        radii.length,
        ...Array(SETTINGS.claySideProfilePointCount).fill(SETTINGS.initialClayRadius),
      )
      height = SETTINGS.initialClayHeight
      clayVolume = height * calculateK(radii)
      updateGeometry()
    },
  }
}
