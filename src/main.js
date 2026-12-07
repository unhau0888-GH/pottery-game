import './style.css'
import * as THREE from 'three'

// 錄影實驗的可調設定
const RECORDING_DURATION_SECONDS = 5
const RECORDING_FRAME_RATE = 30

const app = document.querySelector('#app')
app.innerHTML = `
  <canvas id="scene" aria-label="持續旋轉的立方體"></canvas>
  <section class="diagnostics" aria-live="polite">
    <h1>錄影實驗診斷</h1>
    <p><strong>瀏覽器：</strong><span id="user-agent"></span></p>
    <p><strong>MediaRecorder：</strong><span id="recorder-status"></span></p>
    <p><strong>選用 mimeType：</strong><span id="mime-type"></span></p>
    <p><strong>錄影檔案：</strong><span id="file-info">尚未錄影</span></p>
    <p><strong>錯誤訊息：</strong><span id="error-info">無</span></p>
  </section>
  <section class="controls">
    <button id="record-button" type="button">錄 ${RECORDING_DURATION_SECONDS} 秒</button>
    <div id="result" class="result" hidden>
      <video id="recorded-video" controls playsinline></video>
      <a id="download-link" download="recording.webm">下載影片</a>
    </div>
    <p id="unsupported-message" class="unsupported-message" role="alert" hidden>
      此瀏覽器不支援錄影
    </p>
  </section>
`

const canvas = document.querySelector('#scene')
const recordButton = document.querySelector('#record-button')
const userAgentInfo = document.querySelector('#user-agent')
const recorderStatus = document.querySelector('#recorder-status')
const mimeTypeInfo = document.querySelector('#mime-type')
const fileInfo = document.querySelector('#file-info')
const errorInfo = document.querySelector('#error-info')
const result = document.querySelector('#result')
const recordedVideo = document.querySelector('#recorded-video')
const downloadLink = document.querySelector('#download-link')
const unsupportedMessage = document.querySelector('#unsupported-message')

// 初始化 Three.js 場景，讓畫布可直接提供給錄影 API。
const scene = new THREE.Scene()
scene.background = new THREE.Color('#17202a')

const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 100)
camera.position.set(2.8, 2.4, 4.2)
camera.lookAt(0, 0, 0)

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)

scene.add(new THREE.HemisphereLight(0xffffff, 0x526070, 2))
const keyLight = new THREE.DirectionalLight(0xffffff, 3)
keyLight.position.set(3, 4, 5)
scene.add(keyLight)

const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1.6, 1.6, 1.6),
  new THREE.MeshStandardMaterial({ color: '#f39c5a', roughness: 0.38, metalness: 0.08 }),
)
scene.add(cube)

function resizeScene() {
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  renderer.setSize(window.innerWidth, window.innerHeight)
}

window.addEventListener('resize', resizeScene)

function animate() {
  cube.rotation.x += 0.006
  cube.rotation.y += 0.01
  renderer.render(scene, camera)
  requestAnimationFrame(animate)
}

animate()

// 將瀏覽器錄影支援狀態呈現在診斷區。
userAgentInfo.textContent = navigator.userAgent
const mediaRecorderAvailable = typeof MediaRecorder !== 'undefined'
recorderStatus.textContent = mediaRecorderAvailable ? '是' : '否'

const supportedMimeTypes = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm']
const selectedMimeType = mediaRecorderAvailable
  ? supportedMimeTypes.find((type) => MediaRecorder.isTypeSupported(type)) || ''
  : ''

mimeTypeInfo.textContent = selectedMimeType || '無'

if (!mediaRecorderAvailable || !selectedMimeType) {
  recordButton.disabled = true
  unsupportedMessage.hidden = false
}

let countdownTimer
let recordingTimer
let recordingStream
let currentObjectUrl

function showError(message) {
  errorInfo.textContent = message
}

// 播放器無法解碼時，也將原因放入診斷資訊，方便截圖回報。
recordedVideo.addEventListener('error', () => {
  const mediaError = recordedVideo.error
  showError(
    mediaError
      ? `影片無法播放（錯誤代碼 ${mediaError.code}）：${mediaError.message || '瀏覽器無法解碼此影片。'}`
      : '影片無法播放。',
  )
})

function stopRecordingStream() {
  if (recordingStream) {
    recordingStream.getTracks().forEach((track) => track.stop())
    recordingStream = undefined
  }
}

// 按下按鈕後錄製指定秒數，並建立可播放及下載的影片。
recordButton.addEventListener('click', () => {
  if (!selectedMimeType || typeof canvas.captureStream !== 'function') {
    showError('此瀏覽器無法從畫布擷取錄影串流。')
    return
  }

  let recorder
  const chunks = []

  try {
    recordingStream = canvas.captureStream(RECORDING_FRAME_RATE)
    recorder = new MediaRecorder(recordingStream, { mimeType: selectedMimeType })
  } catch (error) {
    stopRecordingStream()
    showError(error instanceof Error ? error.message : String(error))
    return
  }

  result.hidden = true
  unsupportedMessage.hidden = true
  fileInfo.textContent = '錄影中…'
  errorInfo.textContent = '無'
  recordButton.disabled = true
  const endTime = Date.now() + RECORDING_DURATION_SECONDS * 1000

  const updateCountdown = () => {
    const secondsLeft = Math.max(0, Math.ceil((endTime - Date.now()) / 1000))
    recordButton.textContent = `錄影中 ${secondsLeft} 秒`
  }

  updateCountdown()
  countdownTimer = window.setInterval(updateCountdown, 100)

  recorder.addEventListener('dataavailable', (event) => {
    if (event.data.size > 0) chunks.push(event.data)
  })

  recorder.addEventListener('error', (event) => {
    showError(event.error?.message || '錄影時發生未明錯誤。')
  })

  recorder.addEventListener('stop', () => {
    window.clearInterval(countdownTimer)
    window.clearTimeout(recordingTimer)
    stopRecordingStream()
    recordButton.disabled = false
    recordButton.textContent = `錄 ${RECORDING_DURATION_SECONDS} 秒`

    if (chunks.length === 0) {
      fileInfo.textContent = '未產生影片檔案'
      if (errorInfo.textContent === '無') showError('錄影未產生任何資料。')
      return
    }

    const blob = new Blob(chunks, { type: recorder.mimeType || selectedMimeType })
    const fileType = blob.type || selectedMimeType
    const extension = fileType.includes('mp4') ? 'mp4' : 'webm'
    if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl)
    currentObjectUrl = URL.createObjectURL(blob)

    recordedVideo.src = currentObjectUrl
    downloadLink.href = currentObjectUrl
    downloadLink.download = `recording.${extension}`
    fileInfo.textContent = `${(blob.size / 1024).toFixed(1)} KB，${fileType}`
    result.hidden = false
  })

  try {
    recorder.start()
    recordingTimer = window.setTimeout(() => recorder.stop(), RECORDING_DURATION_SECONDS * 1000)
  } catch (error) {
    window.clearInterval(countdownTimer)
    stopRecordingStream()
    recordButton.disabled = false
    recordButton.textContent = `錄 ${RECORDING_DURATION_SECONDS} 秒`
    fileInfo.textContent = '尚未錄影'
    showError(error instanceof Error ? error.message : String(error))
  }
})
