import './style.css'
import * as THREE from 'three'

// 觸控與效能實驗的集中設定區
const SETTINGS = {
  initialRadialSegments: 40,
  initialProfilePoints: 38,
  minRadialSegments: 10,
  maxRadialSegments: 320,
  minProfilePoints: 10,
  maxProfilePoints: 304,
  maxPixelRatio: 2,
  fpsWindowSeconds: 10,
  fpsSampleIntervalMilliseconds: 500,
  updateSampleCount: 30,
  sigmaHeightRatio: 0.08,
  gaussianDenominatorFactor: 2,
  minRadius: 0.01,
  maxRadius: 1.4,
  binarySearchIterations: 32,
  rotationRadiansPerSecond: 0.5,
  maxFrameDeltaSeconds: 0.1,
  indicesPerTriangle: 3,
  cameraFieldOfView: 55,
  cameraNear: 0.1,
  cameraFar: 100,
  cameraPosition: { x: 3, y: 3.5, z: 5.5 },
  cameraLookAtHeight: 1.8,
  hemisphereLightIntensity: 2,
  directionalLightIntensity: 3,
  directionalLightPosition: { x: 4, y: 7, z: 5 },
  shadowCameraBounds: 4,
  shadowCameraNear: 0.5,
  shadowCameraFar: 16,
  shadowBias: -0.0004,
  floorSize: 200,
  floorHeight: -0.015,
  floorRoughness: 0.95,
  tableRadius: 1.65,
  tableThickness: 0.16,
  tableRadialSegments: 64,
  tableRoughness: 0.62,
  tableMetalness: 0.12,
  potteryRoughness: 0.32,
  potteryMetalness: 0.02,
  shadowMapSize: 1024,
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
  <div id="pointer-marker" aria-hidden="true"></div>
  <section class="diagnostics compact" aria-live="polite">
    <h1>觸控與塑形效能實驗</h1>
    <div class="readouts">
      <p><strong>指標類型</strong><span id="pointer-type">尚未觸控</span></p>
      <p><strong>同時手指數</strong><span id="finger-count">0</span></p>
      <p><strong>手指位置</strong><span id="pointer-position">—</span></p>
      <p><strong>拖曳高度 h0</strong><span id="drag-height">—</span></p>
      <p><strong>半徑 r0／目前</strong><span id="radius-values">—</span></p>
      <p><strong>推拉量 delta</strong><span id="drag-delta">—</span></p>
      <p><strong>壁面相對手指的漂移</strong><span id="wall-distance">—</span></p>
      <p><strong>頁面捲動／縮放</strong><span id="viewport-state">—</span></p>
      <p><strong>更新模式</strong><span id="update-mode">B：就地更新</span></p>
      <p class="keep"><strong>目前 FPS</strong><span id="current-fps">計測中…</span></p>
      <p><strong>最近 ${SETTINGS.fpsWindowSeconds} 秒平均／最低 FPS</strong><span id="recent-fps">計測中…</span></p>
      <p class="keep"><strong>最近 ${SETTINGS.updateSampleCount} 次更新平均</strong><span id="update-duration">尚無更新</span></p>
      <p class="keep"><strong>三角面數</strong><span id="triangle-count">—</span></p>
      <p><strong>圓周／高度點數</strong><span id="geometry-resolution">—</span></p>
      <p class="interaction-status keep"><strong>觸控狀態</strong><span id="interaction-status">等待單指拖曳</span></p>
    </div>
    <p class="drag-summary"><strong>上一次拖曳摘要：</strong><span id="drag-summary">尚未拖曳</span></p>
  </section>
  <nav class="controls" aria-label="實驗控制">
    <button id="increase-button" type="button">面數加倍</button>
    <button id="decrease-button" type="button">面數減半</button>
    <button id="shadow-button" type="button">陰影：開</button>
    <button id="mode-button" type="button">更新模式：B</button>
    <button id="reset-button" type="button">重設形狀</button>
    <button id="diagnostics-button" type="button">診斷：收合</button>
  </nav>
`

const canvas = document.querySelector('#scene')
const pointerMarker = document.querySelector('#pointer-marker')
const readout = (id) => document.querySelector(`#${id}`)
const pointerTypeInfo = readout('pointer-type')
const fingerCountInfo = readout('finger-count')
const pointerPositionInfo = readout('pointer-position')
const dragHeightInfo = readout('drag-height')
const radiusValuesInfo = readout('radius-values')
const dragDeltaInfo = readout('drag-delta')
const wallDistanceInfo = readout('wall-distance')
const viewportStateInfo = readout('viewport-state')
const updateModeInfo = readout('update-mode')
const currentFpsInfo = readout('current-fps')
const recentFpsInfo = readout('recent-fps')
const updateDurationInfo = readout('update-duration')
const triangleCountInfo = readout('triangle-count')
const geometryResolutionInfo = readout('geometry-resolution')
const interactionStatusInfo = readout('interaction-status')
const dragSummaryInfo = readout('drag-summary')
const diagnosticsPanel = document.querySelector('.diagnostics')
const increaseButton = readout('increase-button')
const decreaseButton = readout('decrease-button')
const shadowButton = readout('shadow-button')
const modeButton = readout('mode-button')
const resetButton = readout('reset-button')
const diagnosticsButton = readout('diagnostics-button')
const controls = [
  increaseButton,
  decreaseButton,
  shadowButton,
  modeButton,
  resetButton,
  diagnosticsButton,
]

// 建立相機、光影、地面與持續旋轉的轉盤。
const scene = new THREE.Scene()
scene.background = new THREE.Color('#aeb8c2')

const camera = new THREE.PerspectiveCamera(
  SETTINGS.cameraFieldOfView,
  window.innerWidth / window.innerHeight,
  SETTINGS.cameraNear,
  SETTINGS.cameraFar,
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

scene.add(
  new THREE.HemisphereLight(
    0xffffff,
    0x55515a,
    SETTINGS.hemisphereLightIntensity,
  ),
)
const directionalLight = new THREE.DirectionalLight(
  0xffffff,
  SETTINGS.directionalLightIntensity,
)
directionalLight.position.set(
  SETTINGS.directionalLightPosition.x,
  SETTINGS.directionalLightPosition.y,
  SETTINGS.directionalLightPosition.z,
)
directionalLight.castShadow = true
directionalLight.shadow.mapSize.set(SETTINGS.shadowMapSize, SETTINGS.shadowMapSize)
directionalLight.shadow.camera.left = -SETTINGS.shadowCameraBounds
directionalLight.shadow.camera.right = SETTINGS.shadowCameraBounds
directionalLight.shadow.camera.top = SETTINGS.shadowCameraBounds
directionalLight.shadow.camera.bottom = -SETTINGS.shadowCameraBounds
directionalLight.shadow.camera.near = SETTINGS.shadowCameraNear
directionalLight.shadow.camera.far = SETTINGS.shadowCameraFar
directionalLight.shadow.bias = SETTINGS.shadowBias
scene.add(directionalLight)

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(SETTINGS.floorSize, SETTINGS.floorSize),
  new THREE.MeshStandardMaterial({
    color: '#aeb8c2',
    roughness: SETTINGS.floorRoughness,
  }),
)
floor.rotation.x = -Math.PI / 2
floor.position.y = SETTINGS.floorHeight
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
  new THREE.MeshStandardMaterial({
    color: '#53616c',
    roughness: SETTINGS.tableRoughness,
    metalness: SETTINGS.tableMetalness,
  }),
)
turntable.position.y = SETTINGS.tableThickness / 2
turntable.receiveShadow = true
rotatingAssembly.add(turntable)

const potteryMaterial = new THREE.MeshStandardMaterial({
  color: '#bd7048',
  roughness: SETTINGS.potteryRoughness,
  metalness: SETTINGS.potteryMetalness,
})

const profileMinHeight = SETTINGS.profileControlPoints[0][1]
const profileMaxHeight =
  SETTINGS.profileControlPoints[SETTINGS.profileControlPoints.length - 1][1]
const potteryHeight = profileMaxHeight - profileMinHeight
const sigma = potteryHeight * SETTINGS.sigmaHeightRatio
const profileCurve = new THREE.SplineCurve(
  SETTINGS.profileControlPoints.map(([radius, height]) => new THREE.Vector2(radius, height)),
)

let radialSegments = SETTINGS.initialRadialSegments
let profilePointCount = SETTINGS.initialProfilePoints
let radii = createInitialRadii(profilePointCount)
let pottery
let geometryMode = 'B'
let shadowsEnabled = true
let drag = null
let hasPendingPointerMove = false
let latestPointerPosition = { x: 0, y: 0 }
let latestPointerType = '尚未觸控'
let latestPointerId = null
const activePointers = new Map()
const raycaster = new THREE.Raycaster()
const ndc = new THREE.Vector2()
const planeHit = new THREE.Vector3()
const dragPlaneNormal = new THREE.Vector3(
  SETTINGS.cameraPosition.x,
  0,
  SETTINGS.cameraPosition.z,
).normalize()
const dragPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(
  dragPlaneNormal,
  new THREE.Vector3(0, 0, 0),
)
const planeHorizontal = new THREE.Vector3(
  -dragPlaneNormal.z,
  0,
  dragPlaneNormal.x,
).normalize()
const recentFpsSamples = []
const updateDurations = []

// 以高度等距取樣曲線，讓每個輪廓點都對應固定高度。
function createInitialRadii(pointCount) {
  return Array.from({ length: pointCount }, (_, index) => {
    const height =
      profileMinHeight + (potteryHeight * index) / (pointCount - 1)
    let low = 0
    let high = 1

    for (let iteration = 0; iteration < SETTINGS.binarySearchIterations; iteration += 1) {
      const middle = (low + high) / 2
      if (profileCurve.getPoint(middle).y < height) low = middle
      else high = middle
    }

    return THREE.MathUtils.clamp(
      profileCurve.getPoint((low + high) / 2).x,
      SETTINGS.minRadius,
      SETTINGS.maxRadius,
    )
  })
}

function heightAtIndex(index) {
  return profileMinHeight + (potteryHeight * index) / (radii.length - 1)
}

function radiusAtHeight(height, values = radii) {
  const index = THREE.MathUtils.clamp(
    ((height - profileMinHeight) / potteryHeight) * (values.length - 1),
    0,
    values.length - 1,
  )
  const lowerIndex = Math.floor(index)
  const upperIndex = Math.min(lowerIndex + 1, values.length - 1)
  const fraction = index - lowerIndex
  return THREE.MathUtils.lerp(values[lowerIndex], values[upperIndex], fraction)
}

function createPotteryGeometry(values) {
  const points = values.map(
    (radius, index) => new THREE.Vector2(radius, heightAtIndex(index)),
  )
  const geometry = new THREE.LatheGeometry(points, radialSegments)
  geometry.computeVertexNormals()
  return geometry
}

// A 模式重新建立幾何；B 模式沿用頂點緩衝區，只更新位置與法線。
function updatePotteryGeometry(values) {
  const geometry = pottery.geometry

  if (geometryMode === 'A') {
    const nextGeometry = createPotteryGeometry(values)
    pottery.geometry = nextGeometry
    geometry.dispose()
    return
  }

  const positions = geometry.attributes.position
  for (let profileIndex = 0; profileIndex < values.length; profileIndex += 1) {
    const radius = values[profileIndex]
    const height = heightAtIndex(profileIndex)
    for (let segmentIndex = 0; segmentIndex <= radialSegments; segmentIndex += 1) {
      const angle = (segmentIndex / radialSegments) * Math.PI * 2
      // LatheGeometry 頂點排列為外層圓周分段、內層輪廓點。
      const vertexIndex = segmentIndex * values.length + profileIndex
      positions.setXYZ(
        vertexIndex,
        radius * Math.sin(angle),
        height,
        radius * Math.cos(angle),
      )
    }
  }
  positions.needsUpdate = true
  geometry.computeVertexNormals()
  geometry.attributes.normal.needsUpdate = true
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
}

function replacePotteryGeometry(values) {
  const previousGeometry = pottery.geometry
  pottery.geometry = createPotteryGeometry(values)
  if (previousGeometry) previousGeometry.dispose()
}

function updateGeometryDiagnostics() {
  triangleCountInfo.textContent = Math.round(
    pottery.geometry.index.count / SETTINGS.indicesPerTriangle,
  ).toLocaleString()
  geometryResolutionInfo.textContent = `${radialSegments}／${profilePointCount}`
}

// 建立陶瓶，並提供觸控射線可以命中的網格。
pottery = new THREE.Mesh(createPotteryGeometry(radii), potteryMaterial)
pottery.position.y = SETTINGS.tableThickness
pottery.castShadow = true
rotatingAssembly.add(pottery)
updateGeometryDiagnostics()

function updateViewportSize() {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, SETTINGS.maxPixelRatio)
  renderer.setPixelRatio(pixelRatio)
  renderer.setSize(window.innerWidth, window.innerHeight)
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  updateViewportDiagnostics()
}

function updateViewportDiagnostics() {
  const scale = window.visualViewport ? window.visualViewport.scale : 1
  viewportStateInfo.textContent = `${window.scrollY} px／${scale.toFixed(2)}×`
}

function updateModeDiagnostics() {
  const modeName = geometryMode === 'A' ? 'A：重建' : 'B：就地更新'
  updateModeInfo.textContent = modeName
  modeButton.textContent = `更新模式：${geometryMode}`
}

function updatePointerDiagnostics() {
  const touchCount = Array.from(activePointers.values()).filter(
    (pointerType) => pointerType === 'touch',
  ).length
  fingerCountInfo.textContent = String(touchCount)
  pointerTypeInfo.textContent = latestPointerType
  pointerPositionInfo.textContent =
    latestPointerId === null
      ? '—'
      : `${latestPointerPosition.x.toFixed(1)}，${latestPointerPosition.y.toFixed(1)} CSS px`
  updateViewportDiagnostics()
}

function updateShapeDiagnostics(delta, wallDistance) {
  if (!drag) return
  dragHeightInfo.textContent =
    `${drag.h0.toFixed(3)}（${(((drag.h0 - profileMinHeight) / potteryHeight) * 100).toFixed(1)}%）`
  radiusValuesInfo.textContent =
    `${drag.r0.toFixed(3)}／${radiusAtHeight(drag.h0).toFixed(3)}`
  dragDeltaInfo.textContent = `${delta >= 0 ? '+' : ''}${delta.toFixed(3)}`
  wallDistanceInfo.textContent = `${wallDistance.toFixed(1)} CSS px`
}

function updatePerformanceDiagnostics(now = performance.now()) {
  const cutoff = now - SETTINGS.fpsWindowSeconds * 1000
  while (recentFpsSamples.length > 0 && recentFpsSamples[0].time < cutoff) {
    recentFpsSamples.shift()
  }

  if (recentFpsSamples.length === 0) {
    currentFpsInfo.textContent = '計測中…'
    recentFpsInfo.textContent = '計測中…'
  } else {
    const samples = recentFpsSamples.map((sample) => sample.fps)
    const average = samples.reduce((sum, fps) => sum + fps, 0) / samples.length
    currentFpsInfo.textContent = `${Math.round(samples[samples.length - 1])} FPS`
    recentFpsInfo.textContent =
      `${Math.round(average)}／${Math.round(Math.min(...samples))} FPS`
  }

  updateDurationReadout()
}

function updateDurationReadout() {
  if (updateDurations.length === 0) {
    updateDurationInfo.textContent = '尚無更新'
    return
  }
  const average =
    updateDurations.reduce((sum, duration) => sum + duration, 0) /
    updateDurations.length
  updateDurationInfo.textContent = `${average.toFixed(2)} 毫秒`
}

function updateFpsSample(now) {
  const elapsed = now - fpsSampleStart
  const fps = (frameCount * 1000) / elapsed
  recentFpsSamples.push({ time: now, fps })
  frameCount = 0
  fpsSampleStart = now

  if (drag) {
    const dragElapsed = now - drag.fpsSampleStart
    if (dragElapsed > 0 && drag.fpsFrameCount > 0) {
      drag.fpsSamples.push((drag.fpsFrameCount * 1000) / dragElapsed)
    }
    drag.fpsFrameCount = 0
    drag.fpsSampleStart = now
  }
  updatePerformanceDiagnostics(now)
}

let frameCount = 0
let fpsSampleStart = performance.now()
let previousFrameTime = fpsSampleStart
window.setInterval(
  () => updateFpsSample(performance.now()),
  SETTINGS.fpsSampleIntervalMilliseconds,
)

function getCanvasCoordinates(clientX, clientY) {
  const bounds = canvas.getBoundingClientRect()
  ndc.x = ((clientX - bounds.left) / bounds.width) * 2 - 1
  ndc.y = -((clientY - bounds.top) / bounds.height) * 2 + 1
}

function intersectDragPlane(clientX, clientY) {
  getCanvasCoordinates(clientX, clientY)
  raycaster.setFromCamera(ndc, camera)
  return raycaster.ray.intersectPlane(dragPlane, planeHit)
}

function distanceFromAxis(point) {
  return Math.abs(point.x * planeHorizontal.x + point.z * planeHorizontal.z)
}

function updatePointerMarker(clientX, clientY) {
  pointerMarker.style.left = `${clientX}px`
  pointerMarker.style.top = `${clientY}px`
  pointerMarker.classList.add('visible')
}

function screenPositionOf(worldPosition) {
  const projected = worldPosition.clone().project(camera)
  return {
    x: ((projected.x + 1) * window.innerWidth) / 2,
    y: ((1 - projected.y) * window.innerHeight) / 2,
  }
}

function screenDistanceToWall(clientX, clientY, radius, side, height) {
  const wallPosition = new THREE.Vector3(
    planeHorizontal.x * side * radius,
    height + pottery.position.y,
    planeHorizontal.z * side * radius,
  )
  const wallScreenPosition = screenPositionOf(wallPosition)
  return Math.hypot(
    clientX - wallScreenPosition.x,
    clientY - wallScreenPosition.y,
  )
}

// 每個動畫影格最多讀取一次最新位置並重算形狀。
function applyPendingPointerMove() {
  if (!drag || !hasPendingPointerMove) return
  hasPendingPointerMove = false

  const hit = intersectDragPlane(latestPointerPosition.x, latestPointerPosition.y)
  if (!hit) {
    interactionStatusInfo.textContent = '手指射線未與操作平面相交'
    return
  }

  const distance = distanceFromAxis(hit)
  const delta = distance - drag.d0
  const nextRadii = drag.baseRadii.map((baseRadius, index) => {
    const height = heightAtIndex(index)
    const heightOffset = height - drag.h0
    const weight = Math.exp(
      -(heightOffset * heightOffset) /
        (SETTINGS.gaussianDenominatorFactor * sigma * sigma),
    )
    return THREE.MathUtils.clamp(
      baseRadius + delta * weight,
      SETTINGS.minRadius,
      SETTINGS.maxRadius,
    )
  })

  const updateStart = performance.now()
  updatePotteryGeometry(nextRadii)
  const updateElapsed = performance.now() - updateStart
  radii = nextRadii
  updateDurations.push(updateElapsed)
  if (updateDurations.length > SETTINGS.updateSampleCount) updateDurations.shift()
  drag.updateDurations.push(updateElapsed)
  updateGeometryDiagnostics()

  const currentRadius = radiusAtHeight(drag.h0)
  const screenDistance = screenDistanceToWall(
    latestPointerPosition.x,
    latestPointerPosition.y,
    currentRadius,
    drag.side,
    drag.h0,
  )
  const wallDrift = Math.abs(screenDistance - drag.initialWallDistance)
  updateShapeDiagnostics(delta, wallDrift)
  interactionStatusInfo.textContent = '單指拖曳中'
}

function setControlsDisabled(disabled) {
  controls.forEach((button) => {
    button.disabled = disabled
  })
}

function startDrag(event) {
  event.preventDefault()
  if (drag || activePointers.size !== 1) {
    updatePointerDiagnostics()
    return
  }

  latestPointerId = event.pointerId
  latestPointerType = event.pointerType
  latestPointerPosition = { x: event.clientX, y: event.clientY }
  updatePointerMarker(event.clientX, event.clientY)
  updatePointerDiagnostics()

  getCanvasCoordinates(event.clientX, event.clientY)
  raycaster.setFromCamera(ndc, camera)
  const intersections = raycaster.intersectObject(pottery, false)
  if (intersections.length === 0) {
    interactionStatusInfo.textContent = '未點到陶瓶'
    return
  }

  const hit = intersectDragPlane(event.clientX, event.clientY)
  if (!hit) {
    interactionStatusInfo.textContent = '手指射線未與操作平面相交'
    return
  }

  const localHit = pottery.worldToLocal(intersections[0].point.clone())
  const h0 = THREE.MathUtils.clamp(localHit.y, profileMinHeight, profileMaxHeight)
  const signedSidePosition =
    hit.x * planeHorizontal.x + hit.z * planeHorizontal.z
  const side = Math.sign(signedSidePosition) || 1
  const r0 = radiusAtHeight(h0)
  const initialWallDistance = screenDistanceToWall(
    event.clientX,
    event.clientY,
    r0,
    side,
    h0,
  )
  drag = {
    pointerId: event.pointerId,
    pointerType: event.pointerType,
    h0,
    r0,
    d0: distanceFromAxis(hit),
    side,
    initialWallDistance,
    baseRadii: radii.slice(),
    startTime: performance.now(),
    fpsSampleStart: performance.now(),
    fpsFrameCount: 0,
    fpsSamples: [],
    updateDurations: [],
    mode: geometryMode,
    triangleCount: pottery.geometry.index.count / SETTINGS.indicesPerTriangle,
  }
  hasPendingPointerMove = false
  interactionStatusInfo.textContent = '單指拖曳中'
  setControlsDisabled(true)
  canvas.setPointerCapture(event.pointerId)
  updateShapeDiagnostics(0, 0)
}

function finishDrag(event) {
  if (!drag || event.pointerId !== drag.pointerId) return
  if (hasPendingPointerMove) {
    drag.pendingEndEvent = { pointerId: event.pointerId, type: event.type }
    return
  }

  const endTime = performance.now()
  const remainder = endTime - drag.fpsSampleStart
  if (remainder > 0 && drag.fpsFrameCount > 0) {
    drag.fpsSamples.push((drag.fpsFrameCount * 1000) / remainder)
  }

  const durationSeconds = (endTime - drag.startTime) / 1000
  const averageFps =
    drag.fpsSamples.length > 0
      ? drag.fpsSamples.reduce((sum, fps) => sum + fps, 0) / drag.fpsSamples.length
      : null
  const minimumFps =
    drag.fpsSamples.length > 0 ? Math.min(...drag.fpsSamples) : null
  const averageUpdate =
    drag.updateDurations.length > 0
      ? drag.updateDurations.reduce((sum, duration) => sum + duration, 0) /
        drag.updateDurations.length
      : null
  const endingDrag = drag
  const fpsSummary =
    averageFps === null
      ? '尚無 FPS 樣本'
      : `${Math.round(averageFps)}／${Math.round(minimumFps)}`
  const updateSummary =
    averageUpdate === null ? '無更新' : `${averageUpdate.toFixed(2)} 毫秒`
  dragSummaryInfo.textContent =
    `${durationSeconds.toFixed(2)} 秒；拖曳 FPS 平均／最低 ${fpsSummary}；` +
    `更新平均 ${updateSummary}；模式 ${endingDrag.mode}；` +
    `${Math.round(endingDrag.triangleCount).toLocaleString()} 三角面`

  drag = null
  hasPendingPointerMove = false
  setControlsDisabled(false)
  interactionStatusInfo.textContent =
    event.type === 'pointercancel' ? '拖曳已取消，形狀保留' : '拖曳結束，形狀保留'
  updatePointerDiagnostics()
}

// 只使用 Pointer Events 追蹤指標；多指時只接受第一個操作指標。
window.addEventListener(
  'pointerdown',
  (event) => {
    activePointers.set(event.pointerId, event.pointerType)
    if (activePointers.size === 1) {
      latestPointerId = event.pointerId
      latestPointerType = event.pointerType
      latestPointerPosition = { x: event.clientX, y: event.clientY }
    }
    updatePointerDiagnostics()
  },
  true,
)

window.addEventListener('pointermove', (event) => {
  if (activePointers.size > 0 && event.pointerId !== latestPointerId) return
  latestPointerId = event.pointerId
  latestPointerType = event.pointerType
  latestPointerPosition = { x: event.clientX, y: event.clientY }
  updatePointerMarker(event.clientX, event.clientY)
  if (drag && event.pointerId === drag.pointerId) hasPendingPointerMove = true
  updatePointerDiagnostics()
})

window.addEventListener('pointerup', (event) => {
  activePointers.delete(event.pointerId)
  updatePointerDiagnostics()
})
window.addEventListener('pointercancel', (event) => {
  activePointers.delete(event.pointerId)
  updatePointerDiagnostics()
})
canvas.addEventListener('pointerdown', startDrag)
canvas.addEventListener('pointerup', finishDrag)
canvas.addEventListener('pointercancel', finishDrag)
window.addEventListener('contextmenu', (event) => event.preventDefault())

// 解析度變更時對目前輪廓重新取樣，不回到預設形狀。
function changeResolution(direction) {
  if (drag) return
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

  const oldRadii = radii
  const oldPointCount = profilePointCount
  radialSegments = nextRadialSegments
  profilePointCount = nextProfilePointCount
  radii = Array.from({ length: profilePointCount }, (_, index) => {
    const height =
      profileMinHeight + (potteryHeight * index) / (profilePointCount - 1)
    const oldIndex =
      ((height - profileMinHeight) / potteryHeight) * (oldPointCount - 1)
    const lowerIndex = Math.floor(oldIndex)
    const upperIndex = Math.min(lowerIndex + 1, oldPointCount - 1)
    return THREE.MathUtils.lerp(
      oldRadii[lowerIndex],
      oldRadii[upperIndex],
      oldIndex - lowerIndex,
    )
  })
  replacePotteryGeometry(radii)
  updateGeometryDiagnostics()
}

increaseButton.addEventListener('click', () => changeResolution(1))
decreaseButton.addEventListener('click', () => changeResolution(-1))

shadowButton.addEventListener('click', () => {
  if (drag) return
  shadowsEnabled = !shadowsEnabled
  directionalLight.castShadow = shadowsEnabled
  renderer.shadowMap.enabled = shadowsEnabled
  shadowButton.textContent = shadowsEnabled ? '陰影：開' : '陰影：關'
})

modeButton.addEventListener('click', () => {
  if (drag) return
  geometryMode = geometryMode === 'A' ? 'B' : 'A'
  updateModeDiagnostics()
})

resetButton.addEventListener('click', () => {
  if (drag) return
  radii = createInitialRadii(profilePointCount)
  replacePotteryGeometry(radii)
  updateGeometryDiagnostics()
  dragHeightInfo.textContent = '—'
  radiusValuesInfo.textContent = '—'
  dragDeltaInfo.textContent = '—'
  wallDistanceInfo.textContent = '—'
  interactionStatusInfo.textContent = '形狀已重設'
})

// 切換診斷面板顯示，並讓按鈕文字反映目前狀態。
diagnosticsButton.addEventListener('click', () => {
  const isCompact = diagnosticsPanel.classList.toggle('compact')
  diagnosticsButton.textContent = isCompact ? '診斷：收合' : '診斷：展開'
})

function animate(now) {
  requestAnimationFrame(animate)
  const elapsedSeconds = Math.min(
    (now - previousFrameTime) / 1000,
    SETTINGS.maxFrameDeltaSeconds,
  )
  previousFrameTime = now
  rotatingAssembly.rotation.y += elapsedSeconds * SETTINGS.rotationRadiansPerSecond
  applyPendingPointerMove()
  if (drag && drag.pendingEndEvent && !hasPendingPointerMove) {
    finishDrag(drag.pendingEndEvent)
  }
  renderer.render(scene, camera)
  frameCount += 1
  if (drag) drag.fpsFrameCount += 1
}

window.addEventListener('resize', updateViewportSize)
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', updateViewportDiagnostics)
  window.visualViewport.addEventListener('scroll', updateViewportDiagnostics)
}

updateModeDiagnostics()
updateViewportSize()
updatePointerDiagnostics()
updatePerformanceDiagnostics()
requestAnimationFrame(animate)
