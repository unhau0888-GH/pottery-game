import './style.css'
import { createCameraControl } from './cameraControl.js'
import { createPottery } from './pottery.js'
import { createScene } from './scene.js'
import { createShaping } from './shaping.js'
import { SETTINGS } from './settings.js'

// 主程式負責組裝場景、更新除錯文字與執行動畫迴圈。
const app = document.querySelector('#app')
if (!app) {
  throw new Error('找不到 #app 容器，無法啟動場景。')
}

if (SETTINGS.showDebugInfo) {
  app.innerHTML = '<div id="debug-info" aria-live="off"></div><button id="reset-button" type="button">重設</button>'
}

const { scene, camera, renderer, turntable, resize: resizeScene } = createScene(app)
const pottery = createPottery()
turntable.add(pottery.mesh)

const shaping = createShaping(camera, renderer.domElement, turntable, pottery)
const cameraControl = createCameraControl(
  camera,
  renderer.domElement,
  shaping.hitsClay,
)
const debugInfo = document.querySelector('#debug-info')
const resetButton = document.querySelector('#reset-button')

if (resetButton) {
  resetButton.addEventListener('pointerdown', (event) => event.stopPropagation())
  resetButton.addEventListener('click', () => {
    pottery.reset()
    cameraControl.resetZoom()
  })
}

// 建立獨立於除錯資訊的相機縮放按鈕。
const zoomInButton = document.createElement('button')
zoomInButton.id = 'zoom-in-button'
zoomInButton.type = 'button'
zoomInButton.textContent = '＋'
zoomInButton.setAttribute('aria-label', '放大')
zoomInButton.addEventListener('pointerdown', (event) => event.stopPropagation())
zoomInButton.addEventListener('click', () => cameraControl.zoomIn())
app.appendChild(zoomInButton)

const zoomOutButton = document.createElement('button')
zoomOutButton.id = 'zoom-out-button'
zoomOutButton.type = 'button'
zoomOutButton.textContent = '－'
zoomOutButton.setAttribute('aria-label', '縮小')
zoomOutButton.addEventListener('pointerdown', (event) => event.stopPropagation())
zoomOutButton.addEventListener('click', () => cameraControl.zoomOut())
app.appendChild(zoomOutButton)

function resize() {
  resizeScene()
  cameraControl.resize()
}

window.addEventListener('resize', resize)
resize()

const fpsSamples = []
const updateSamples = []
let fpsFrameCount = 0
let fpsSampleStart = performance.now()
let fpsSummary = '計測中'

function updateFpsSummary(now) {
  const elapsedMilliseconds = now - fpsSampleStart
  if (elapsedMilliseconds < SETTINGS.fpsSampleIntervalSeconds * 1000) {
    return
  }

  const sample = {
    start: fpsSampleStart,
    end: now,
    fps: fpsFrameCount / (elapsedMilliseconds / 1000),
  }
  fpsSamples.push(sample)
  fpsFrameCount = 0
  fpsSampleStart = now

  const windowStart = now - SETTINGS.fpsWindowSeconds * 1000
  while (fpsSamples.length > 0 && fpsSamples[0].end < windowStart) {
    fpsSamples.shift()
  }

  let frameCount = 0
  let sampledMilliseconds = 0
  let minimumFps = Infinity
  for (const fpsSample of fpsSamples) {
    const overlapStart = Math.max(fpsSample.start, windowStart)
    const overlapMilliseconds = fpsSample.end - overlapStart
    if (overlapMilliseconds <= 0) {
      continue
    }

    frameCount += fpsSample.fps * (overlapMilliseconds / 1000)
    sampledMilliseconds += overlapMilliseconds
    minimumFps = Math.min(minimumFps, fpsSample.fps)
  }

  if (sampledMilliseconds > 0) {
    const averageFps = frameCount / (sampledMilliseconds / 1000)
    fpsSummary = `${Math.round(averageFps)}/${Math.round(minimumFps)}`
  }
}

let previousFrameTime = performance.now()

function animate(now) {
  requestAnimationFrame(animate)
  const deltaSeconds = (now - previousFrameTime) / 1000
  previousFrameTime = now
  turntable.rotation.y += SETTINGS.wheelRotationSpeed * deltaSeconds
  const updateMilliseconds = shaping.update()
  if (updateMilliseconds !== null) {
    updateSamples.push(updateMilliseconds)
    if (updateSamples.length > SETTINGS.updateSampleCount) {
      updateSamples.shift()
    }
  }
  renderer.render(scene, camera)

  // 每幀同步縮放上下限，只在按鈕停用狀態改變時更新 DOM。
  const zoomState = cameraControl.getZoomState()
  if (zoomInButton.disabled !== zoomState.atNearLimit) {
    zoomInButton.disabled = zoomState.atNearLimit
  }
  if (zoomOutButton.disabled !== zoomState.atFarLimit) {
    zoomOutButton.disabled = zoomState.atFarLimit
  }

  fpsFrameCount += 1
  updateFpsSummary(now)

  if (debugInfo) {
    const cameraState = cameraControl.getDebugState()
    const debugLines = [
      `FPS 平均/最低 ${fpsSummary}`,
      `三角面 ${pottery.triangleCount}`,
      `方位 ${Math.round(cameraState.azimuthDegrees)}°`,
      `仰角 ${Math.round(cameraState.elevationDegrees)}°`,
      `距離 ${cameraState.distance.toFixed(2)}`,
      `手指 ${cameraState.fingerCount}`,
      `高度 ${pottery.getHeight().toFixed(2)}`,
      `體積 ${pottery.getVolume().toFixed(4)}`,
      `更新平均 ${(
        updateSamples.length === 0
          ? 0
          : updateSamples.reduce((total, sample) => total + sample, 0) / updateSamples.length
      ).toFixed(2)} ms`,
    ]
    const pointerHitDebug = shaping.getPointerHitDebugState()
    if (pointerHitDebug) {
      const lastHitLabel = pointerHitDebug.hit === null
        ? '尚無'
        : pointerHitDebug.hit
          ? '命中'
          : '未命中'
      debugLines.push(
        `側面推擠診斷 最近按下 ${lastHitLabel}（命中 ${pointerHitDebug.hitCount}、未命中 ${pointerHitDebug.missCount}）`,
      )
    }
    const sideDebug = shaping.getSideDebugState()
    if (sideDebug) {
      debugLines.push(
        `d0 ${sideDebug.d0.toFixed(3)} · r0 ${sideDebug.r0.toFixed(3)} · lateral ${sideDebug.lateral.toFixed(3)} · fingerLateral ${sideDebug.fingerLateral.toFixed(3)} · fingerHeight ${sideDebug.fingerHeight.toFixed(3)} · 該高度半徑 ${sideDebug.radiusAtFingerHeight.toFixed(3)} · 本幀變形 ${sideDebug.changed} · started ${sideDebug.started}`,
      )
    }
    const bulgeDebug = shaping.getBulgeDebugState()
    if (bulgeDebug) {
      debugLines.push(
        `外鼓比例 ${(bulgeDebug.bulgeRatio * 100).toFixed(0)}%`,
        `平滑速度 ${bulgeDebug.smoothedSpeed.toFixed(2)}`,
        `本次抬高 Δh ${bulgeDebug.riseDeltaHeight.toFixed(3)}`,
        `外鼓實際占比 ${(bulgeDebug.actualBulgeRatio * 100).toFixed(0)}%`,
        `頂端半徑 ${bulgeDebug.topRadius.toFixed(3)}（按下時 ${bulgeDebug.topRadius0.toFixed(3)}）`,
      )
    }
    const pressDebug = shaping.getPressDebugState()
    if (pressDebug) {
      debugLines.push(
        `被壓面高度 ${pressDebug.planeHeight.toFixed(2)}`,
        `ρ ${pressDebug.rho.toFixed(3)}`,
        `已壓量 Δeff ${pressDebug.deltaEff.toFixed(3)}`,
      )
    }
    const debugText = debugLines.join('　·　')
    if (debugInfo.textContent !== debugText) {
      debugInfo.textContent = debugText
    }
  }
}

requestAnimationFrame(animate)
