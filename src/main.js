import './style.css'
import { createCameraControl } from './cameraControl.js'
import { createPottery } from './pottery.js'
import { createScene } from './scene.js'
import { SETTINGS } from './settings.js'

// 主程式負責組裝場景、更新除錯文字與執行動畫迴圈。
const app = document.querySelector('#app')
if (!app) {
  throw new Error('找不到 #app 容器，無法啟動場景。')
}

if (SETTINGS.showDebugInfo) {
  app.innerHTML = '<div id="debug-info" aria-live="off"></div>'
}

const { scene, camera, renderer, turntable, resize: resizeScene } = createScene(app)
const { mesh: pottery, triangleCount } = createPottery()
turntable.add(pottery)

const cameraControl = createCameraControl(camera, renderer.domElement)
const debugInfo = document.querySelector('#debug-info')

function resize() {
  resizeScene()
  cameraControl.resize()
}

window.addEventListener('resize', resize)
resize()

const fpsSamples = []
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
  renderer.render(scene, camera)

  fpsFrameCount += 1
  updateFpsSummary(now)

  if (debugInfo) {
    const cameraState = cameraControl.getDebugState()
    const debugText = [
      `FPS 平均/最低 ${fpsSummary}`,
      `三角面 ${triangleCount}`,
      `方位 ${Math.round(cameraState.azimuthDegrees)}°`,
      `仰角 ${Math.round(cameraState.elevationDegrees)}°`,
      `手指 ${cameraState.fingerCount}`,
    ].join('　·　')
    if (debugInfo.textContent !== debugText) {
      debugInfo.textContent = debugText
    }
  }
}

requestAnimationFrame(animate)
