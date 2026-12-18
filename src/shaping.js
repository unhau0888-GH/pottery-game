import * as THREE from 'three'
import { SETTINGS } from './settings.js'

// 建立畫面座標射線，供陶胚命中與塑形操作平面共用。
export function createShaping(camera, canvas, turntable, pottery) {
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const planeNormal = new THREE.Vector3()
  const planeHorizontal = new THREE.Vector3()
  const planeOrigin = new THREE.Vector3()
  const operationPlane = new THREE.Plane()
  const planeIntersection = new THREE.Vector3()
  const touchPointerIds = new Set()
  // 預先配置下壓計算需要的輪廓緩衝區，避免每幀建立新陣列。
  const baseRadiiBuffer = new Float32Array(SETTINGS.claySideProfilePointCount)
  const compressedRadiiBuffer = new Float32Array(SETTINGS.claySideProfilePointCount)
  const compressedHeightsBuffer = new Float32Array(SETTINGS.claySideProfilePointCount)
  const resampledRadiiBuffer = new Float32Array(SETTINGS.claySideProfilePointCount)
  const cutRadiiBuffer = new Float32Array(SETTINGS.claySideProfilePointCount)
  const sideRadiiBuffer = new Float32Array(SETTINGS.claySideProfilePointCount)
  const sideBulgeBaseRadiiBuffer = new Float32Array(SETTINGS.claySideProfilePointCount)
  const sideBulgeWeightsBuffer = new Float32Array(SETTINGS.claySideProfilePointCount)
  const sideRiseRadiiBuffer = new Float32Array(SETTINGS.claySideProfilePointCount)
  const profilePointCount = SETTINGS.claySideProfilePointCount + 2
  let drag = null
  let lastUpdateMilliseconds = 0
  // 以下資訊只供診斷側面推擠原因，確認問題後會移除，不參與塑形判斷。
  const sideDebugRaycaster = SETTINGS.showDebugInfo ? new THREE.Raycaster() : null
  const sideDebugNdc = SETTINGS.showDebugInfo ? new THREE.Vector2() : null
  const sideDebugPlaneIntersection = SETTINGS.showDebugInfo ? new THREE.Vector3() : null
  const sideDebugPlaneOffset = SETTINGS.showDebugInfo ? new THREE.Vector3() : null
  let sideDebugChanged = false
  let lastPointerHit = null
  let pointerHitCount = 0
  let pointerMissCount = 0

  function setRayFromEvent(event) {
    const bounds = canvas.getBoundingClientRect()
    if (bounds.width === 0 || bounds.height === 0) {
      return false
    }

    ndc.set(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      -((event.clientY - bounds.top) / bounds.height) * 2 + 1,
    )
    camera.updateMatrixWorld()
    pottery.mesh.updateWorldMatrix(true, false)
    raycaster.setFromCamera(ndc, camera)
    return true
  }

  function findClayIntersection(event) {
    if (!setRayFromEvent(event)) {
      return null
    }
    return raycaster.intersectObject(pottery.mesh, false)[0] || null
  }

  function hitsClay(event) {
    return findClayIntersection(event) !== null
  }

  function handleDiagnosticPointerDown(event) {
    const isSingleTouch = event.pointerType === 'touch' && touchPointerIds.size === 1
    const isLeftMouse = event.pointerType === 'mouse' && event.button === 0
    if ((!isSingleTouch && !isLeftMouse) || !SETTINGS.showDebugInfo) {
      return
    }

    lastPointerHit = hitsClay(event)
    if (lastPointerHit) {
      pointerHitCount += 1
    } else {
      pointerMissCount += 1
    }
  }

  function getPointerHitDebugState() {
    if (!SETTINGS.showDebugInfo) {
      return null
    }

    return {
      hit: lastPointerHit,
      hitCount: pointerHitCount,
      missCount: pointerMissCount,
    }
  }

  function getSideDebugState() {
    if (!SETTINGS.showDebugInfo || !drag || drag.mode !== 'side') {
      return null
    }

    const bounds = canvas.getBoundingClientRect()
    if (bounds.width === 0 || bounds.height === 0) {
      return null
    }

    sideDebugNdc.set(
      ((drag.currentX - bounds.left) / bounds.width) * 2 - 1,
      -((drag.currentY - bounds.top) / bounds.height) * 2 + 1,
    )
    sideDebugRaycaster.setFromCamera(sideDebugNdc, camera)
    if (
      !sideDebugRaycaster.ray.intersectPlane(
        operationPlane,
        sideDebugPlaneIntersection,
      )
    ) {
      return null
    }

    const lateral = Math.abs(
      sideDebugPlaneOffset
        .copy(sideDebugPlaneIntersection)
        .sub(planeOrigin)
        .dot(planeHorizontal),
    )
    const worldY = sideDebugPlaneIntersection.y
    const fingerLateral = Math.max(
      SETTINGS.minClayRadius,
      drag.r0 + (lateral - drag.d0),
    )
    const fingerHeight = drag.h0 + (worldY - drag.yPlane0)

    return {
      d0: drag.d0,
      r0: drag.r0,
      lateral,
      fingerLateral,
      fingerHeight,
      radiusAtFingerHeight: pottery.getRadiusAtHeight(fingerHeight),
      changed: sideDebugChanged,
      started: drag.started,
    }
  }

  function getPlanePosition(ray) {
    if (!ray.intersectPlane(operationPlane, planeIntersection)) {
      return null
    }
    return {
      lateral: Math.abs(planeIntersection.clone().sub(planeOrigin).dot(planeHorizontal)),
      worldY: planeIntersection.y,
    }
  }

  function handleInteractionInterrupted() {
    touchPointerIds.clear()
    endDrag()
  }

  function endDrag() {
    drag = null
  }

  // 全域監看第二根觸控，確保落在畫布外也會結束塑形。
  function handleGlobalPointerDown(event) {
    if (event.pointerType !== 'touch') {
      return
    }
    touchPointerIds.add(event.pointerId)
    if (touchPointerIds.size > 1) {
      endDrag()
    }
  }

  function handleGlobalPointerEnd(event) {
    if (event.pointerType === 'touch') {
      touchPointerIds.delete(event.pointerId)
    }
    if (drag && drag.pointerId === event.pointerId) {
      endDrag()
    }
  }

  function handlePointerDown(event) {
    // 僅接受單指或滑鼠左鍵，且必須先命中陶胚才建立拖曳狀態。
    const isSingleTouch = event.pointerType === 'touch' && touchPointerIds.size === 1
    const isLeftMouse = event.pointerType === 'mouse' && event.button === 0
    if ((!isSingleTouch && !isLeftMouse) || drag) {
      return
    }

    const hit = findClayIntersection(event)
    if (!hit) {
      return
    }

    planeNormal.set(camera.position.x, 0, camera.position.z).normalize()
    planeHorizontal.set(-planeNormal.z, 0, planeNormal.x)
    turntable.getWorldPosition(planeOrigin)
    operationPlane.setFromNormalAndCoplanarPoint(planeNormal, planeOrigin)

    const startPlanePosition = getPlanePosition(raycaster.ray)
    if (!startPlanePosition) {
      return
    }

    const localHit = pottery.mesh.worldToLocal(hit.point.clone())
    const hitNormalY = hit.face ? hit.face.normal.y : 0
    const baseHeight = pottery.getHeight()
    let pressSegmentIndex = -1
    if (hit.face && hitNormalY >= SETTINGS.horizontalFaceNormalThreshold) {
      const profileIndexA = hit.face.a % profilePointCount
      const profileIndexB = hit.face.b % profilePointCount
      const profileIndexC = hit.face.c % profilePointCount
      if (
        profileIndexA === profilePointCount - 1
        || profileIndexB === profilePointCount - 1
        || profileIndexC === profilePointCount - 1
      ) {
        pressSegmentIndex = SETTINGS.claySideProfilePointCount - 1
      } else if (
        profileIndexA !== 0
        && profileIndexB !== 0
        && profileIndexC !== 0
      ) {
        let lowestSideIndex = SETTINGS.claySideProfilePointCount
        if (profileIndexA > 0) {
          lowestSideIndex = Math.min(lowestSideIndex, profileIndexA - 1)
        }
        if (profileIndexB > 0) {
          lowestSideIndex = Math.min(lowestSideIndex, profileIndexB - 1)
        }
        if (profileIndexC > 0) {
          lowestSideIndex = Math.min(lowestSideIndex, profileIndexC - 1)
        }
        pressSegmentIndex = lowestSideIndex
      }
    }
    const isPress = pressSegmentIndex >= 0
    const h0 = THREE.MathUtils.clamp(localHit.y, 0, baseHeight)
    if (isPress) {
      const radii = pottery.getRadii()
      for (let index = 0; index < baseRadiiBuffer.length; index += 1) {
        baseRadiiBuffer[index] = radii[index]
      }
    }

    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      currentX: event.clientX,
      currentY: event.clientY,
      mode: isPress ? 'press' : 'side',
      d0: startPlanePosition.lateral,
      yPlane0: startPlanePosition.worldY,
      h0,
      r0: pottery.getRadiusAtHeight(h0),
      baseHeight: isPress ? baseHeight : null,
      pressSegmentIndex: isPress ? pressSegmentIndex : null,
      pressPlaneY0: isPress ? hit.point.y : null,
      pressRho: 0,
      pressDeltaEff: 0,
      minDeltaY: 0,
      lastAppliedMinDeltaY: 0,
      lastProcessedX: null,
      lastProcessedY: null,
      started: false,
    }
    canvas.setPointerCapture(event.pointerId)
  }

  function handlePointerMove(event) {
    if (drag && drag.pointerId === event.pointerId) {
      drag.currentX = event.clientX
      drag.currentY = event.clientY
    }
  }

  function update() {
    if (SETTINGS.showDebugInfo && drag && drag.mode === 'side') {
      sideDebugChanged = false
    }
    if (!drag) {
      return null
    }

    // 只使用最新指標位置更新形狀，並在第一次越過移動門檻後持續塑形。
    const moveX = drag.currentX - drag.startX
    const moveY = drag.currentY - drag.startY
    if (
      !drag.started
      && Math.hypot(moveX, moveY) > SETTINGS.shapingStartMovePixels
    ) {
      drag.started = true
    }
    if (
      !drag.started
      || (
        drag.currentX === drag.lastProcessedX
        && drag.currentY === drag.lastProcessedY
      )
      || !setRayFromEvent({ clientX: drag.currentX, clientY: drag.currentY })
    ) {
      return null
    }

    const currentPlanePosition = getPlanePosition(raycaster.ray)
    if (!currentPlanePosition) {
      return null
    }

    const startTime = performance.now()
    const changed = drag.mode === 'press'
      ? updateHorizontalCompression(currentPlanePosition)
      : updateSidePush(currentPlanePosition)
    if (SETTINGS.showDebugInfo && drag.mode === 'side') {
      sideDebugChanged = changed
    }
    drag.lastProcessedX = drag.currentX
    drag.lastProcessedY = drag.currentY
    if (!changed) {
      return null
    }
    lastUpdateMilliseconds = performance.now() - startTime
    return lastUpdateMilliseconds
  }

  // 側壁只向內壓；圓頭接觸範圍內的輪廓半徑不得超出探針邊界。
  function updateSidePush(planePosition) {
    // 第一次處理側面推擠時，先記下尚未改變的杯口半徑。
    if (drag.sideTopRadius0 === undefined) {
      drag.sideTopRadius0 = pottery.getTopRadius()
    }

    const fingerLateral = Math.max(
      SETTINGS.minClayRadius,
      drag.r0 + (planePosition.lateral - drag.d0),
    )
    const fingerHeight = drag.h0 + (planePosition.worldY - drag.yPlane0)
    const currentHeight = pottery.getHeight()
    const currentRadii = pottery.getRadii()
    const contactRadius = SETTINGS.fingertipContactRadius
    let changed = false
    const now = performance.now()

    // 保留原本的內推半徑計算，先寫入預先配置的緩衝區。
    for (let index = 0; index < currentRadii.length; index += 1) {
      const radius = currentRadii[index]
      const pointHeight = currentHeight * index / (currentRadii.length - 1)
      const dy = pointHeight - fingerHeight
      let bound = Infinity
      if (Math.abs(dy) < contactRadius) {
        bound = fingerLateral + contactRadius
          - Math.sqrt(contactRadius ** 2 - dy ** 2)
      }
      const nextRadius = THREE.MathUtils.clamp(
        Math.min(radius, bound),
        SETTINGS.minClayRadius,
        SETTINGS.maxClayRadius,
      )
      changed = changed || nextRadius < radius
      cutRadiiBuffer[index] = nextRadius
    }

    // 依實際處理過的兩次側向位置，取得平滑後的外鼓比例。
    let bulgeRatio = (
      SETTINGS.sideBulgeRatioSlow + SETTINGS.sideBulgeRatioFast
    ) / 2
    let smoothedSpeed = drag.sideSmoothedSpeed || 0
    if (drag.sidePreviousLateral !== undefined) {
      const dt = (now - drag.sidePreviousUpdateMilliseconds) / 1000
      const lateralDelta = Math.abs(fingerLateral - drag.sidePreviousLateral)
      const verticalDelta = Math.abs(fingerHeight - drag.sidePreviousFingerHeight)
      const speed = dt > 0 ? lateralDelta / dt : 0
      smoothedSpeed += (
        speed - smoothedSpeed
      ) * SETTINGS.sideBulgeSpeedSmoothing
      const verticalMovementIsDominant = verticalDelta
        > SETTINGS.sideBulgeMaxVerticalRatio * lateralDelta
      if (verticalMovementIsDominant) {
        bulgeRatio = 0
      } else {
        const speedRatio = THREE.MathUtils.clamp(
          (smoothedSpeed - SETTINGS.sideBulgeSlowSpeed)
            / (SETTINGS.sideBulgeFastSpeed - SETTINGS.sideBulgeSlowSpeed),
          0,
          1,
        )
        bulgeRatio = THREE.MathUtils.lerp(
          SETTINGS.sideBulgeRatioSlow,
          SETTINGS.sideBulgeRatioFast,
          speedRatio,
        )
      }
    }
    drag.sideSmoothedSpeed = smoothedSpeed
    drag.sideBulgeRatio = bulgeRatio
    drag.sideActualBulgeRatio = 0
    drag.sideRiseDeltaHeight = 0
    drag.sidePreviousLateral = fingerLateral
    drag.sidePreviousFingerHeight = fingerHeight
    drag.sidePreviousUpdateMilliseconds = now

    if (changed) {
      // 被削掉的土量係數先分成外鼓與剩餘土量。
      const deltaK = pottery.calculateShapeFactor(currentRadii)
        - pottery.calculateShapeFactor(cutRadiiBuffer)
      const bulgeDeltaK = bulgeRatio * deltaK
      for (let index = 0; index < sideRadiiBuffer.length; index += 1) {
        sideRadiiBuffer[index] = cutRadiiBuffer[index]
      }
      const insertionHeight = Math.min(
        fingerHeight + contactRadius,
        currentHeight,
      )
      const upperAvailableRatio = THREE.MathUtils.clamp(
        (currentHeight - SETTINGS.sideBulgeTopMargin - insertionHeight)
          / SETTINGS.sideBulgeRange,
        0,
        1,
      )
      const lowerAvailableRatio = THREE.MathUtils.clamp(
        (fingerHeight - contactRadius) / SETTINGS.sideBulgeRange,
        0,
        1,
      )
      applySideBulgeRegion(
        SETTINGS.sideBulgeUpperShare * upperAvailableRatio * bulgeDeltaK,
        insertionHeight,
        contactRadius,
        true,
      )
      applySideBulgeRegion(
        (1 - SETTINGS.sideBulgeUpperShare)
          * lowerAvailableRatio
          * bulgeDeltaK,
        fingerHeight,
        contactRadius,
        false,
      )

      // 記錄外鼓實際吸收的土量，供除錯列顯示。
      const cutVolume = currentHeight * pottery.calculateShapeFactor(cutRadiiBuffer)
      const bulgedVolume = currentHeight * pottery.calculateShapeFactor(sideRadiiBuffer)
      const cutDeltaVolume = currentHeight * deltaK
      drag.sideActualBulgeRatio = cutDeltaVolume > 0
        ? (bulgedVolume - cutVolume) / cutDeltaVolume
        : 0

      // 剩餘土量以一小段等半徑圓柱插入上緣，將上半段整體抬高。
      const missingVolume = pottery.getVolume()
        - currentHeight * pottery.calculateShapeFactor(sideRadiiBuffer)
      if (missingVolume <= 0) {
        pottery.setRadii(sideRadiiBuffer)
        return changed
      }

      const insertionRadius = Math.max(
        SETTINGS.minClayRadius,
        interpolateRadiusAtHeight(
          sideRadiiBuffer,
          currentHeight,
          insertionHeight,
        ),
      )
      const maximumRise = SETTINGS.maxClayHeight - currentHeight
      const riseDeltaHeight = Math.min(
        missingVolume / (Math.PI * insertionRadius ** 2),
        maximumRise,
      )
      if (riseDeltaHeight <= 0) {
        pottery.setRadii(sideRadiiBuffer)
        return changed
      }

      const newHeight = currentHeight + riseDeltaHeight
      for (let index = 0; index < sideRiseRadiiBuffer.length; index += 1) {
        const targetHeight = newHeight * index / (sideRiseRadiiBuffer.length - 1)
        let radius
        if (targetHeight <= insertionHeight) {
          radius = interpolateRadiusAtHeight(
            sideRadiiBuffer,
            currentHeight,
            targetHeight,
          )
        } else if (targetHeight <= insertionHeight + riseDeltaHeight) {
          radius = insertionRadius
        } else {
          radius = interpolateRadiusAtHeight(
            sideRadiiBuffer,
            currentHeight,
            targetHeight - riseDeltaHeight,
          )
        }
        sideRiseRadiiBuffer[index] = radius
      }
      drag.sideRiseDeltaHeight = riseDeltaHeight
      pottery.setRadii(sideRiseRadiiBuffer)
    }
    return changed
  }

  // 在等距輪廓點之間依高度線性內插，供抬高前後重取樣共用。
  function interpolateRadiusAtHeight(radii, profileHeight, targetHeight) {
    const position = THREE.MathUtils.clamp(
      targetHeight / profileHeight,
      0,
      1,
    ) * (radii.length - 1)
    const lowerIndex = Math.min(
      Math.floor(position),
      radii.length - 2,
    )
    const fraction = position - lowerIndex
    return THREE.MathUtils.lerp(
      radii[lowerIndex],
      radii[lowerIndex + 1],
      fraction,
    )
  }

  // 在指定區域內求振幅，讓形狀係數增量接近目標土量。
  function applySideBulgeRegion(targetDeltaK, regionStartHeight, contactRadius, isUpper) {
    if (targetDeltaK <= 0) {
      return
    }

    let pointCount = 0
    const range = SETTINGS.sideBulgeRange
    const lowerBoundary = isUpper
      ? regionStartHeight
      : regionStartHeight - contactRadius - range
    const upperBoundary = isUpper
      ? regionStartHeight + range
      : regionStartHeight - contactRadius
    const currentHeight = pottery.getHeight()

    for (let index = 0; index < sideRadiiBuffer.length; index += 1) {
      const pointHeight = currentHeight * index / (sideRadiiBuffer.length - 1)
      let weight = 0
      if (pointHeight >= lowerBoundary && pointHeight <= upperBoundary) {
        if (isUpper) {
          const position = (pointHeight - lowerBoundary) / range
          weight = position <= SETTINGS.sideBulgeUpperPeakPosition
            ? position / SETTINGS.sideBulgeUpperPeakPosition
            : (1 - position)
              / (1 - SETTINGS.sideBulgeUpperPeakPosition)
        } else {
          weight = (pointHeight - lowerBoundary) / range
        }
      }
      if (isUpper) {
        // 靠近頂端時用 smoothstep 平滑收尾，避免輪廓突然變寬。
        const distanceRatio = THREE.MathUtils.clamp(
          (currentHeight - pointHeight) / SETTINGS.sideBulgeTopMargin,
          0,
          1,
        )
        const taper = distanceRatio ** 2
          * (3 - 2 * distanceRatio)
        weight *= taper
      }
      if (isUpper && index === sideRadiiBuffer.length - 1) {
        weight = 0
      }
      sideBulgeWeightsBuffer[index] = weight
      if (weight > 0) {
        pointCount += 1
      }
    }

    if (pointCount === 0) {
      return
    }

    // 保存區域加鼓前的半徑，二分搜尋時每次都從同一基準重新套用。
    for (let index = 0; index < sideRadiiBuffer.length; index += 1) {
      sideBulgeBaseRadiiBuffer[index] = sideRadiiBuffer[index]
    }
    const baseShapeFactor = pottery.calculateShapeFactor(
      sideBulgeBaseRadiiBuffer,
    )
    const radiusLimit = Math.min(
      SETTINGS.maxClayRadius,
      SETTINGS.sideBulgeMaxRadiusScale * drag.r0,
    )

    function applyAmplitude(amplitude) {
      for (let index = 0; index < sideRadiiBuffer.length; index += 1) {
        const targetRadius = Math.min(
          radiusLimit,
          sideBulgeBaseRadiiBuffer[index]
            + amplitude * sideBulgeWeightsBuffer[index],
        )
        sideRadiiBuffer[index] = Math.max(
          sideBulgeBaseRadiiBuffer[index],
          targetRadius,
        )
      }
    }

    applyAmplitude(radiusLimit)
    let amplitude = radiusLimit
    if (
      pottery.calculateShapeFactor(sideRadiiBuffer) - baseShapeFactor
      >= targetDeltaK
    ) {
      let lowerAmplitude = 0
      let upperAmplitude = radiusLimit
      for (
        let iteration = 0;
        iteration < SETTINGS.sideBulgeSearchIterations;
        iteration += 1
      ) {
        const middleAmplitude = (lowerAmplitude + upperAmplitude) / 2
        applyAmplitude(middleAmplitude)
        const increment = pottery.calculateShapeFactor(sideRadiiBuffer)
          - baseShapeFactor
        if (increment < targetDeltaK) {
          lowerAmplitude = middleAmplitude
        } else {
          upperAmplitude = middleAmplitude
        }
      }
      amplitude = upperAmplitude
    }

    // 上限無法達成目標時，直接使用半徑上限，剩餘土量交給後面的抬高流程。
    applyAmplitude(amplitude)
  }

  // 對命中的水平面以下逐薄片壓縮，並以體積守恆決定共同變寬半徑。
  function updateHorizontalCompression(planePosition) {
    drag.minDeltaY = Math.min(
      drag.minDeltaY,
      planePosition.worldY - drag.yPlane0,
    )
    if (drag.minDeltaY === drag.lastAppliedMinDeltaY) {
      return false
    }

    const delta = -drag.minDeltaY
    const dy = drag.baseHeight / (SETTINGS.claySideProfilePointCount - 1)
    const lastCompressedSegment = drag.pressSegmentIndex
    // 先算出半徑上限可造成的最大高度損失，再限制最小陶高。
    let maximumLoss = 0
    for (let segmentIndex = 0; segmentIndex < lastCompressedSegment; segmentIndex += 1) {
      const meanRadius = (
        baseRadiiBuffer[segmentIndex] + baseRadiiBuffer[segmentIndex + 1]
      ) / 2
      const newRadius = Math.max(meanRadius, SETTINGS.maxClayRadius)
      const newThickness = dy * (meanRadius / newRadius) ** 2
      maximumLoss += dy - newThickness
    }

    const availableHeightLoss = Math.max(
      0,
      drag.baseHeight - SETTINGS.minClayHeight,
    )
    const targetLoss = Math.min(delta, maximumLoss, availableHeightLoss)
    let rho = SETTINGS.minClayRadius

    // 用二分搜尋求出使總高度損失接近手指下壓量的共同半徑。
    if (targetLoss > 0) {
      let lowerRho = SETTINGS.minClayRadius
      let upperRho = SETTINGS.maxClayRadius
      if (targetLoss >= maximumLoss && maximumLoss <= availableHeightLoss) {
        rho = SETTINGS.maxClayRadius
      } else {
        for (
          let iteration = 0;
          iteration < SETTINGS.compressionBinarySearchIterations;
          iteration += 1
        ) {
          rho = (lowerRho + upperRho) / 2
          let lossAtRho = 0
          for (let segmentIndex = 0; segmentIndex < lastCompressedSegment; segmentIndex += 1) {
            const meanRadius = (
              baseRadiiBuffer[segmentIndex] + baseRadiiBuffer[segmentIndex + 1]
            ) / 2
            const newRadius = Math.max(meanRadius, rho)
            const newThickness = dy * (meanRadius / newRadius) ** 2
            lossAtRho += dy - newThickness
          }
          if (lossAtRho < targetLoss) {
            lowerRho = rho
          } else {
            upperRho = rho
          }
        }
        rho = upperRho
      }
    }

    let deltaEff = 0
    for (let segmentIndex = 0; segmentIndex < lastCompressedSegment; segmentIndex += 1) {
      const meanRadius = (
        baseRadiiBuffer[segmentIndex] + baseRadiiBuffer[segmentIndex + 1]
      ) / 2
      const newRadius = Math.max(meanRadius, rho)
      const newThickness = dy * (meanRadius / newRadius) ** 2
      deltaEff += dy - newThickness
    }
    deltaEff = Math.min(deltaEff, availableHeightLoss)

    if (deltaEff === drag.pressDeltaEff && rho === drag.pressRho) {
      drag.lastAppliedMinDeltaY = drag.minDeltaY
      return false
    }

    for (let index = 0; index < compressedRadiiBuffer.length; index += 1) {
      compressedRadiiBuffer[index] = index <= lastCompressedSegment
        ? Math.max(baseRadiiBuffer[index], rho)
        : baseRadiiBuffer[index]
    }

    compressedHeightsBuffer[0] = 0
    for (let segmentIndex = 0; segmentIndex < compressedHeightsBuffer.length - 1; segmentIndex += 1) {
      let thickness = dy
      if (segmentIndex < lastCompressedSegment) {
        const meanRadius = (
          baseRadiiBuffer[segmentIndex] + baseRadiiBuffer[segmentIndex + 1]
        ) / 2
        const newRadius = Math.max(meanRadius, rho)
        thickness = dy * (meanRadius / newRadius) ** 2
      }
      compressedHeightsBuffer[segmentIndex + 1] = (
        compressedHeightsBuffer[segmentIndex] + thickness
      )
    }

    // 將非等距的壓縮輪廓線性重取樣回等間距點，再交由陶胚依體積校正高度。
    const nextHeight = drag.baseHeight - deltaEff
    let sourceIndex = 0
    for (let index = 0; index < resampledRadiiBuffer.length; index += 1) {
      const targetHeight = nextHeight * index / (resampledRadiiBuffer.length - 1)
      while (
        sourceIndex < compressedHeightsBuffer.length - 2
        && compressedHeightsBuffer[sourceIndex + 1] < targetHeight
      ) {
        sourceIndex += 1
      }
      const lowerHeight = compressedHeightsBuffer[sourceIndex]
      const upperHeight = compressedHeightsBuffer[sourceIndex + 1]
      const fraction = (targetHeight - lowerHeight) / (upperHeight - lowerHeight)
      resampledRadiiBuffer[index] = THREE.MathUtils.lerp(
        compressedRadiiBuffer[sourceIndex],
        compressedRadiiBuffer[sourceIndex + 1],
        fraction,
      )
    }

    pottery.setRadii(resampledRadiiBuffer)
    drag.pressRho = rho
    drag.pressDeltaEff = deltaEff
    drag.lastAppliedMinDeltaY = drag.minDeltaY
    return true
  }

  window.addEventListener('pointerdown', handleGlobalPointerDown, true)
  if (SETTINGS.showDebugInfo) {
    window.addEventListener('pointerdown', handleDiagnosticPointerDown, true)
  }
  window.addEventListener('pointerup', handleGlobalPointerEnd, true)
  window.addEventListener('pointercancel', handleGlobalPointerEnd, true)
  window.addEventListener('blur', handleInteractionInterrupted)
  document.addEventListener('visibilitychange', handleInteractionInterrupted)
  canvas.addEventListener('pointerdown', handlePointerDown)
  canvas.addEventListener('pointermove', handlePointerMove)
  canvas.addEventListener('pointerup', handleGlobalPointerEnd)
  canvas.addEventListener('pointercancel', handleGlobalPointerEnd)

  return {
    update,
    hitsClay,
    getPointerHitDebugState,
    getSideDebugState,
    getBulgeDebugState: () => drag && drag.mode === 'side'
      ? {
          bulgeRatio: drag.sideBulgeRatio
            ?? (SETTINGS.sideBulgeRatioSlow + SETTINGS.sideBulgeRatioFast) / 2,
          smoothedSpeed: drag.sideSmoothedSpeed ?? 0,
          riseDeltaHeight: drag.sideRiseDeltaHeight ?? 0,
          actualBulgeRatio: drag.sideActualBulgeRatio ?? 0,
          topRadius: pottery.getTopRadius(),
          topRadius0: drag.sideTopRadius0 ?? pottery.getTopRadius(),
        }
      : null,
    getPressDebugState: () => drag && drag.mode === 'press'
      ? {
          planeHeight: drag.pressPlaneY0 - drag.pressDeltaEff,
          rho: drag.pressRho,
          deltaEff: drag.pressDeltaEff,
        }
      : null,
  }
}
