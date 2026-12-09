import * as THREE from 'three'
import { SETTINGS } from './settings.js'

// 建立任務 2.1 使用的灰色場景、燈光、相機與可旋轉轉盤。
export function createScene(app) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(SETTINGS.backgroundColor)

  const camera = new THREE.PerspectiveCamera(
    SETTINGS.cameraFieldOfView,
    window.innerWidth / window.innerHeight,
    SETTINGS.cameraNear,
    SETTINGS.cameraFar,
  )

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.domElement.id = 'scene'
  renderer.domElement.setAttribute('aria-label', '轉盤上的灰色陶胚')
  renderer.shadowMap.enabled = false
  app.appendChild(renderer.domElement)

  const hemisphereLight = new THREE.HemisphereLight(
    '#ffffff',
    '#777777',
    SETTINGS.hemisphereLightIntensity,
  )
  scene.add(hemisphereLight)

  const directionalLight = new THREE.DirectionalLight(
    '#ffffff',
    SETTINGS.directionalLightIntensity,
  )
  directionalLight.position.set(
    SETTINGS.directionalLightPosition.x,
    SETTINGS.directionalLightPosition.y,
    SETTINGS.directionalLightPosition.z,
  )
  directionalLight.castShadow = false
  scene.add(directionalLight)

  // 轉盤群組同時承載盤面、標記與陶胚，旋轉時三者保持相對位置。
  const turntable = new THREE.Group()
  const wheel = new THREE.Mesh(
    new THREE.CylinderGeometry(
      SETTINGS.wheelRadius,
      SETTINGS.wheelRadius,
      SETTINGS.wheelThickness,
      SETTINGS.wheelRadialSegments,
    ),
    new THREE.MeshStandardMaterial({ color: SETTINGS.wheelColor }),
  )
  wheel.position.y = SETTINGS.wheelThickness / 2
  turntable.add(wheel)

  const marker = new THREE.Mesh(
    new THREE.PlaneGeometry(SETTINGS.wheelMarkerLength, SETTINGS.wheelMarkerWidth),
    new THREE.MeshStandardMaterial({
      color: SETTINGS.wheelMarkerColor,
      side: THREE.DoubleSide,
    }),
  )
  marker.rotation.x = -Math.PI / 2
  marker.position.set(
    SETTINGS.wheelRadius
      - SETTINGS.wheelMarkerEdgeGap
      - SETTINGS.wheelMarkerLength / 2,
    SETTINGS.wheelThickness + SETTINGS.wheelMarkerSurfaceOffset,
    0,
  )
  turntable.add(marker)
  scene.add(turntable)

  function resize() {
    const width = window.innerWidth
    const height = window.innerHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, SETTINGS.maxPixelRatio))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  resize()

  return { scene, camera, renderer, turntable, resize }
}
