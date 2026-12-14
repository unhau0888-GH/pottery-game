import * as THREE from 'three'
import { SETTINGS } from './settings.js'

// 以兩指中點或滑鼠左鍵拖曳控制相機；不處理捏合縮放或單指觸控。
export function createCameraControl(camera, canvas, shouldIgnoreMouse = () => false) {
  const target = new THREE.Vector3(0, SETTINGS.cameraTargetHeight, 0)
  const touchPointers = new Map()
  let azimuth = 0
  let elevation = THREE.MathUtils.degToRad(SETTINGS.cameraInitialElevationDegrees)
  let distance = 0
  let defaultDistance = 0
  let farDistanceScale = 1
  let distanceScale = 1
  let touchMidpoint = null
  let activeMousePointerId = null
  let mousePosition = null

  function applyCameraPosition() {
    const horizontalDistance = Math.cos(elevation) * distance
    camera.position.set(
      target.x + Math.sin(azimuth) * horizontalDistance,
      target.y + Math.sin(elevation) * distance,
      target.z + Math.cos(azimuth) * horizontalDistance,
    )
    camera.lookAt(target)
  }

  // 依畫面比例計算轉盤寬度與最高陶胚高度所需的距離，採兩者較遠值。
  function calculateFitDistance(aspectRatio, boundaryRatio) {
    const verticalHalfFov = THREE.MathUtils.degToRad(SETTINGS.cameraFieldOfView / 2)
    const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * aspectRatio)
    const fitElevation = THREE.MathUtils.degToRad(SETTINGS.cameraMinElevationDegrees)
    const sinElevation = Math.sin(fitElevation)
    const cosElevation = Math.cos(fitElevation)

    function cylinderDistance(radius, minY, maxY) {
      const maxYFromTarget = maxY - SETTINGS.cameraTargetHeight
      const maxDepth = radius * cosElevation + maxYFromTarget * sinElevation
      const maxVerticalExtent = radius * sinElevation
        + Math.max(
          Math.abs(minY - SETTINGS.cameraTargetHeight),
          Math.abs(maxYFromTarget),
        ) * cosElevation
      const horizontalDistance = maxDepth + radius / Math.tan(horizontalHalfFov)
      const verticalDistance = maxDepth + maxVerticalExtent / Math.tan(verticalHalfFov)
      return Math.max(horizontalDistance, verticalDistance)
    }

    const wheelDistance = cylinderDistance(
      SETTINGS.wheelRadius * boundaryRatio,
      0,
      SETTINGS.wheelThickness,
    )
    const potteryDistance = cylinderDistance(
      SETTINGS.initialClayRadius,
      SETTINGS.wheelThickness,
      SETTINGS.wheelThickness + SETTINGS.maxClayHeight,
    )

    return Math.max(wheelDistance, potteryDistance)
  }

  // 以預設取景距離為基準，限制縮放比例並更新相機位置。
  function setDistanceScale(nextScale) {
    const nextDistanceScale = THREE.MathUtils.clamp(
      nextScale,
      SETTINGS.cameraZoomNearScale,
      farDistanceScale,
    )
    if (nextDistanceScale === distanceScale) {
      return
    }

    distanceScale = nextDistanceScale
    distance = defaultDistance * distanceScale
    applyCameraPosition()
  }

  function zoomIn() {
    setDistanceScale(distanceScale / SETTINGS.cameraZoomStepScale)
  }

  function zoomOut() {
    setDistanceScale(distanceScale * SETTINGS.cameraZoomStepScale)
  }

  function resetZoom() {
    setDistanceScale(1)
  }

  // 畫面尺寸改變時重算上下限，保留縮放比例並夾在新範圍內。
  function resize(width = window.innerWidth, height = window.innerHeight) {
    const aspectRatio = width / height
    defaultDistance = calculateFitDistance(
      aspectRatio,
      SETTINGS.cameraFitBoundaryRatio,
    )
    const farDistance = calculateFitDistance(
      aspectRatio,
      SETTINGS.cameraZoomOutFitBoundaryRatio,
    )
    farDistanceScale = farDistance / defaultDistance
    distanceScale = THREE.MathUtils.clamp(
      distanceScale,
      SETTINGS.cameraZoomNearScale,
      farDistanceScale,
    )
    distance = defaultDistance * distanceScale
    applyCameraPosition()
  }

  function midpoint() {
    const pointers = Array.from(touchPointers.values())
    return {
      x: (pointers[0].x + pointers[1].x) / 2,
      y: (pointers[0].y + pointers[1].y) / 2,
    }
  }

  function rotateByPointerDelta(deltaX, deltaY) {
    azimuth -= deltaX * SETTINGS.cameraSensitivityRadiansPerPixel
    elevation += deltaY * SETTINGS.cameraSensitivityRadiansPerPixel
    elevation = THREE.MathUtils.clamp(
      elevation,
      THREE.MathUtils.degToRad(SETTINGS.cameraMinElevationDegrees),
      THREE.MathUtils.degToRad(SETTINGS.cameraMaxElevationDegrees),
    )
    applyCameraPosition()
  }

  function resetTouchMidpoint() {
    touchMidpoint = touchPointers.size === 2 ? midpoint() : null
  }

  // 視窗失焦或切到背景時清除指標狀態，避免觸控 ID 殘留讓後續轉視角失靈。
  function handleInteractionInterrupted() {
    touchPointers.clear()
    touchMidpoint = null
    activeMousePointerId = null
    mousePosition = null
  }

  function handleVisibilityChange() {
    if (document.hidden) {
      handleInteractionInterrupted()
    }
  }

  function handlePointerDown(event) {
    if (event.pointerType === 'touch') {
      touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      canvas.setPointerCapture(event.pointerId)
      resetTouchMidpoint()
      return
    }

    if (event.pointerType === 'mouse' && event.button === 0) {
      if (shouldIgnoreMouse(event)) {
        return
      }
      activeMousePointerId = event.pointerId
      mousePosition = { x: event.clientX, y: event.clientY }
      canvas.setPointerCapture(event.pointerId)
    }
  }

  function handlePointerMove(event) {
    if (event.pointerType === 'touch' && touchPointers.has(event.pointerId)) {
      touchPointers.set(event.pointerId, { x: event.clientX, y: event.clientY })

      if (touchPointers.size === 2) {
        const nextMidpoint = midpoint()
        if (touchMidpoint) {
          rotateByPointerDelta(
            nextMidpoint.x - touchMidpoint.x,
            nextMidpoint.y - touchMidpoint.y,
          )
        }
        touchMidpoint = nextMidpoint
      }
      return
    }

    if (
      event.pointerType === 'mouse'
      && event.pointerId === activeMousePointerId
      && mousePosition
    ) {
      rotateByPointerDelta(
        event.clientX - mousePosition.x,
        event.clientY - mousePosition.y,
      )
      mousePosition = { x: event.clientX, y: event.clientY }
    }
  }

  function handlePointerEnd(event) {
    if (event.pointerType === 'touch') {
      touchPointers.delete(event.pointerId)
      resetTouchMidpoint()
    }

    if (event.pointerId === activeMousePointerId) {
      activeMousePointerId = null
      mousePosition = null
    }
  }

  canvas.addEventListener('pointerdown', handlePointerDown)
  canvas.addEventListener('pointermove', handlePointerMove)
  canvas.addEventListener('pointerup', handlePointerEnd)
  canvas.addEventListener('pointercancel', handlePointerEnd)
  window.addEventListener('blur', handleInteractionInterrupted)
  document.addEventListener('visibilitychange', handleVisibilityChange)
  resize()

  return {
    resize,
    getDebugState() {
      const degrees = ((THREE.MathUtils.radToDeg(azimuth) % 360) + 360) % 360
      return {
        azimuthDegrees: degrees,
        elevationDegrees: THREE.MathUtils.radToDeg(elevation),
        fingerCount: touchPointers.size,
        distance,
      }
    },
    zoomIn,
    zoomOut,
    resetZoom,
    getZoomState() {
      // 提供按鈕判斷目前是否已到達縮放上下限。
      return {
        scale: distanceScale,
        atNearLimit: distanceScale <= SETTINGS.cameraZoomNearScale,
        atFarLimit: distanceScale >= farDistanceScale,
      }
    },
  }
}
