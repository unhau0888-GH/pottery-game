// 任務 2.1、2.2 的可調數值集中在此處，其他檔案只讀取這份設定。
export const SETTINGS = Object.freeze({
  initialClayRadius: 0.3, // 起始陶土半徑
  initialClayHeight: 0.4, // 起始陶土高度
  maxClayHeight: 1.6, // 陶土高度上限
  maxClayRadius: 0.8, // 陶土半徑上限（世界長度）
  minClayRadius: 0.05, // 陶土半徑下限（世界長度）
  minClayHeight: 0.1, // 陶土高度下限（世界長度）
  fingertipContactRadius: 0.1, // 圓頭手指接觸半徑（世界長度）
  horizontalFaceNormalThreshold: 0.95, // 判定命中水平面的本地法線 y 分量門檻（無單位）
  compressionBinarySearchIterations: 30, // 下壓等寬半徑的二分搜尋次數
  sideBulgeRatioSlow: 0.7, // 慢速內推時，被擠掉的土變外鼓的比例
  sideBulgeRatioFast: 0.6, // 快速內推時的比例
  sideBulgeSlowSpeed: 0.3, // 低於此速度視為慢（世界長度/秒）
  sideBulgeFastSpeed: 2.0, // 高於此速度視為快（世界長度/秒）
  sideBulgeSpeedSmoothing: 0.3, // 速度的指數平滑係數
  sideBulgeMaxVerticalRatio: 0.5, // 上下移動超過側向移動的此倍數，視為同時上下移動
  sideBulgeUpperShare: 0.9, // 外鼓土量中分給接觸區上方的比例
  sideBulgeRange: 0.2, // 外鼓沿高度分佈的範圍（世界長度）
  sideBulgeSearchIterations: 20, // 求振幅的二分搜尋次數
  sideBulgeUpperPeakPosition: 0.5, // 上方外鼓高峰在範圍中的相對位置（0 到 1）
  sideBulgeMaxRadiusScale: 1.7, // 外鼓後半徑上限相對按下處半徑的倍率
  sideBulgeTopMargin: 0.08, // 外鼓在距離陶胚頂端此距離內逐漸縮小到 0（世界長度）
  shapingStartMovePixels: 4, // 開始塑形所需移動距離（像素）
  updateSampleCount: 30, // 更新耗時平均樣本數（次）
  wheelRadius: 1, // 轉盤半徑
  wheelThickness: 0.08, // 轉盤厚度
  wheelRotationSpeed: 0.5, // 轉盤每秒旋轉弧度
  wheelMarkerLength: 0.35, // 轉盤標記沿半徑方向的長度
  wheelMarkerWidth: 0.05, // 轉盤標記寬度
  wheelMarkerEdgeGap: 0.03, // 標記與轉盤邊緣的距離
  wheelMarkerSurfaceOffset: 0.001, // 標記離開盤面的微小距離，避免閃爍
  backgroundColor: '#c8c8c8', // 場景背景色
  wheelColor: '#5f5f5f', // 轉盤顏色
  wheelMarkerColor: '#3a3a3a', // 轉盤標記顏色
  clayColor: '#9a9a9a', // 陶土顏色
  wheelRadialSegments: 48, // 轉盤圓周分段
  clayRadialSegments: 48, // 陶胚圓周分段
  claySideProfilePointCount: 80, // 陶胚側壁輪廓點數
  clayFlatShading: true, // 是否使用平面著色顯示稜面
  cameraFieldOfView: 45, // 相機垂直視野角
  cameraNear: 0.1, // 相機最近可見距離
  cameraFar: 100, // 相機最遠可見距離
  cameraTargetHeight: 0.6, // 相機環繞目標點的高度
  cameraInitialElevationDegrees: 45, // 初始相機仰角
  cameraMinElevationDegrees: 10, // 相機仰角下限
  cameraMaxElevationDegrees: 65, // 相機仰角上限，避免俯視過高時操作平面垂直方向失準
  cameraSensitivityRadiansPerPixel: 0.005, // 每像素移動對應的視角弧度
  cameraFitBoundaryRatio: 0.5, // 相機取景時轉盤半徑的邊界比例(實驗值 0.5:以陶胚為主取景,轉盤邊緣可能被裁切;原值 1.2)
  cameraZoomOutFitBoundaryRatio: 1.2, // 最遠取景的轉盤邊界比例
  cameraZoomNearScale: 0.5, // 最近距離相對預設距離的比例
  cameraZoomStepScale: 1.25, // 每按一次的距離倍率
  maxPixelRatio: 2, // 渲染器使用的像素比上限
  showDebugInfo: true, // 是否顯示除錯資訊
  fpsWindowSeconds: 10, // FPS 平均與最低值的統計時間窗
  fpsSampleIntervalSeconds: 0.5, // FPS 統計更新間隔
  hemisphereLightIntensity: 2, // 半球光強度
  directionalLightIntensity: 2.5, // 平行光強度
  directionalLightPosition: Object.freeze({ x: 4, y: 7, z: 5 }), // 平行光位置
})
