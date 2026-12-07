import './style.css'
import * as THREE from 'three'

// 效能實驗的集中設定區
const SETTINGS = {
  initialRadialSegments: 32,
  initialProfilePoints: 24,
  minRadialSegments: 8,
  maxRadialSegments: 512,
  minProfilePoints: 8,
  maxProfilePoints: 512,
  maxPixelRatio: 2,
  statisticsWindowSeconds: 10,
  fpsUpdateIntervalMilliseconds: 1000,
  tableRadius: 1.65,
  tableThickness: 0.16,
  tableRadialSegments: 64,
  shadowMapSize: 1024,
  rotationRadiansPerSecond: 0.5,
  cameraFieldOfView: 55,
  cameraPosition: { x: 3, y: 3.5, z: 5.5 },
  cameraLookAtHeight: 1.8,
  profileControlPoints: [
    [0.58, 0.01],
    [0.68, 0.06],
    [0.73, 0.2],
    [0.85, 0.48],
    [0.95, 0.82],
    [0.91, 1.12],
    [0.76, 1.42],
    [0.52, 1.65],
    [0.36, 1.78],
    [0.32, 2.08],
    [0.37, 2.16],
    [0.48, 2.23],
    [0.44, 2.28],
  ],
}

const app = document.querySelector('#app')
app.innerHTML = `
  <canvas id="scene" aria-label="轉盤上的旋轉陶瓶"></canvas>
  <section class="diagnostics" aria-live="polite">
    <h1>效能實驗診斷</h1>
    <p><strong>目前 FPS：</strong><span id="current-fps">計測中…</span></p>
    <p><strong>最近 ${SETTINGS.statisticsWindowSeconds} 秒平均 FPS：</strong><span id="average-fps">計測中…</span></p>
    <p><strong>最近 ${SETTINGS.statisticsWindowSeconds} 秒最低 FPS：</strong><span id="minimum-fps">計測中…</span></p>
    <p><strong>陶瓶三角面數：</strong><span id="triangle-count"></span></p>
    <p><strong>圓周分段／輪廓點數：</strong><span id="geometry-resolution"></span></p>
    <p><strong>裝置像素比／實際像素比：</strong><span id="pixel-ratio"></span></p>
    <p><strong>視窗尺寸：</strong><span id="viewport-size"></span></p>
    <p><strong>瀏覽器：</strong><span id="user-agent"></span></p>
  </section>
  <nav class="controls" aria-label="效能實驗控制">
    <button id="increase-button" type="button">面數加倍</button>
    <button id="decrease-button" type="button">面數減半</button>
    <button id="shadow-button" type="button">陰影：開</button>
  </nav>
`

const canvas = document.querySelector('#scene')
const currentFpsInfo = document.querySelector('#current-fps')
const averageFpsInfo = document.querySelector('#average-fps')
const minimumFpsInfo = document.querySelector('#minimum-fps')
const triangleCountInfo = document.querySelector('#triangle-count')
const geometryResolutionInfo = document.querySelector('#geometry-resolution')
const pixelRatioInfo = document.querySelector('#pixel-ratio')
const viewportSizeInfo = document.querySelector('#viewport-size')
const userAgentInfo = document.querySelector('#user-agent')
const increaseButton = document.querySelector('#increase-button')
const decreaseButton = document.querySelector('#decrease-button')
const shadowButton = document.querySelector('#shadow-button')

// 建立相機與光影，讓陶瓶和轉盤呈現接近遊戲的立體質感。
const scene = new THREE.Scene()
scene.background = new THREE.Color('#aeb8c2')

const camera = new THREE.PerspectiveCamera(
  SETTINGS.cameraFieldOfView,
  window.innerWidth / window.innerHeight,
  0.1,
  100,
)
camera.position.set(
  SETTINGS.cameraPosition.x,
  SETTINGS.cameraPosition.y,
  SETTINGS.cameraPosition.z,
)
camera.lookAt(0, SETTINGS.cameraLookAtHeight, 0)

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap

const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x55515a, 2)
scene.add(hemisphereLight)

const directionalLight = new THREE.DirectionalLight(0xffffff, 3)
directionalLight.position.set(4, 7, 5)
directionalLight.castShadow = true
directionalLight.shadow.mapSize.set(SETTINGS.shadowMapSize, SETTINGS.shadowMapSize)
directionalLight.shadow.camera.left = -4
directionalLight.shadow.camera.right = 4
directionalLight.shadow.camera.top = 4
directionalLight.shadow.camera.bottom = -4
directionalLight.shadow.camera.near = 0.5
directionalLight.shadow.camera.far = 16
directionalLight.shadow.bias = -0.0004
scene.add(directionalLight)

// 轉盤接收陶瓶投下的陰影，地面也接收整體陰影。
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: '#aeb8c2', roughness: 0.95 }),
)
floor.rotation.x = -Math.PI / 2
floor.position.y = -0.015
floor.receiveShadow = true
scene.add(floor)

const rotatingAssembly = new THREE.Group()
scene.add(rotatingAssembly)

const turntable = new THREE.Mesh(
  new THREE.CylinderGeometry(
    SETTINGS.tableRadius,
    SETTINGS.tableRadius,
    SETTINGS.tableThickness,
    SETTINGS.tableRadialSegments,
  ),
  new THREE.MeshStandardMaterial({ color: '#53616c', roughness: 0.62, metalness: 0.12 }),
)
turntable.position.y = SETTINGS.tableThickness / 2
turntable.receiveShadow = true
rotatingAssembly.add(turntable)

const potteryMaterial = new THREE.MeshStandardMaterial({
  color: '#bd7048',
  roughness: 0.32,
  metalness: 0.02,
})

let radialSegments = SETTINGS.initialRadialSegments
let profilePointCount = SETTINGS.initialProfilePoints
let pottery
let potteryTriangleCount = 0

// 以平滑曲線取樣成輪廓，再繞中心旋轉生成陶瓶表面。
function rebuildPottery() {
  const controlPoints = SETTINGS.profileControlPoints.map(
    ([radius, height]) => new THREE.Vector2(radius, height),
  )
  const profileCurve = new THREE.SplineCurve(controlPoints)
  const profilePoints = profileCurve.getPoints(profilePointCount - 1)
  const geometry = new THREE.LatheGeometry(profilePoints, radialSegments)
  geometry.computeVertexNormals()

  if (pottery) {
    pottery.geometry.dispose()
    pottery.geometry = geometry
  } else {
    pottery = new THREE.Mesh(geometry, potteryMaterial)
    pottery.position.y = SETTINGS.tableThickness
    pottery.castShadow = true
    rotatingAssembly.add(pottery)
  }

  potteryTriangleCount = geometry.index.count / 3
  updateGeometryDiagnostics()
}

// 顯示目前模型面數、分段設定與螢幕實際繪製尺寸。
function updateGeometryDiagnostics() {
  triangleCountInfo.textContent = potteryTriangleCount.toLocaleString()
  geometryResolutionInfo.textContent = `${radialSegments}／${profilePointCount}`
}

function updateViewportDiagnostics() {
  const devicePixelRatio = window.devicePixelRatio || 1
  const actualPixelRatio = Math.min(devicePixelRatio, SETTINGS.maxPixelRatio)
  renderer.setPixelRatio(actualPixelRatio)
  renderer.setSize(window.innerWidth, window.innerHeight)

  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  pixelRatioInfo.textContent = `${devicePixelRatio}／${renderer.getPixelRatio()}`
  viewportSizeInfo.textContent = `${window.innerWidth} × ${window.innerHeight} CSS 像素`
}

rebuildPottery()
updateViewportDiagnostics()
userAgentInfo.textContent = navigator.userAgent

window.addEventListener('resize', updateViewportDiagnostics)

let frameCount = 0
let currentFps = null
let fpsSamples = []
let fpsWindowStart = performance.now()
let previousFrameTime = fpsWindowStart
let fpsTimer

function updateFpsDiagnostics() {
  currentFpsInfo.textContent = currentFps === null ? '計測中…' : `${currentFps} FPS`

  if (fpsSamples.length === 0) {
    averageFpsInfo.textContent = '計測中…'
    minimumFpsInfo.textContent = '計測中…'
    return
  }

  const average = fpsSamples.reduce((total, sample) => total + sample, 0) / fpsSamples.length
  const samplePeriod = `${fpsSamples.length}/${SETTINGS.statisticsWindowSeconds} 秒`
  averageFpsInfo.textContent = `${Math.round(average)} FPS（${samplePeriod}）`
  minimumFpsInfo.textContent = `${Math.min(...fpsSamples)} FPS（${samplePeriod}）`
}

function sampleFps() {
  const now = performance.now()
  const elapsedMilliseconds = now - fpsWindowStart
  currentFps = Math.round((frameCount * 1000) / elapsedMilliseconds)
  fpsSamples.push(currentFps)
  if (fpsSamples.length > SETTINGS.statisticsWindowSeconds) fpsSamples.shift()

  frameCount = 0
  fpsWindowStart = now
  updateFpsDiagnostics()
}

// 面數改變後重新開始 FPS 統計，避免不同設定的數據混在一起。
function resetFpsStatistics() {
  window.clearInterval(fpsTimer)
  frameCount = 0
  currentFps = null
  fpsSamples = []
  fpsWindowStart = performance.now()
  updateFpsDiagnostics()
  fpsTimer = window.setInterval(sampleFps, SETTINGS.fpsUpdateIntervalMilliseconds)
}

function animate(now) {
  requestAnimationFrame(animate)
  const deltaSeconds = Math.min((now - previousFrameTime) / 1000, 0.1)
  previousFrameTime = now
  rotatingAssembly.rotation.y += deltaSeconds * SETTINGS.rotationRadiansPerSecond
  renderer.render(scene, camera)
  frameCount += 1
}

// 按鈕同步調整圓周分段與輪廓取樣點，並重建陶瓶幾何。
function changeResolution(direction) {
  const nextRadialSegments =
    direction > 0
      ? Math.min(SETTINGS.maxRadialSegments, radialSegments * 2)
      : Math.max(SETTINGS.minRadialSegments, Math.floor(radialSegments / 2))
  const nextProfilePointCount =
    direction > 0
      ? Math.min(SETTINGS.maxProfilePoints, profilePointCount * 2)
      : Math.max(SETTINGS.minProfilePoints, Math.floor(profilePointCount / 2))

  if (
    nextRadialSegments === radialSegments &&
    nextProfilePointCount === profilePointCount
  ) {
    return
  }

  radialSegments = nextRadialSegments
  profilePointCount = nextProfilePointCount
  rebuildPottery()
  resetFpsStatistics()
}

increaseButton.addEventListener('click', () => changeResolution(1))
decreaseButton.addEventListener('click', () => changeResolution(-1))

// 陰影開關會同步控制方向光與 Three.js 的陰影繪製。
let shadowsEnabled = true
shadowButton.addEventListener('click', () => {
  shadowsEnabled = !shadowsEnabled
  directionalLight.castShadow = shadowsEnabled
  renderer.shadowMap.enabled = shadowsEnabled
  shadowButton.textContent = shadowsEnabled ? '陰影：開' : '陰影：關'
})

resetFpsStatistics()
requestAnimationFrame(animate)
