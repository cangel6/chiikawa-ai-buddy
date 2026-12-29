const { app, BrowserWindow, Menu, dialog, ipcMain, screen, shell } = require('electron')
const { spawn } = require('node:child_process')
const { once } = require('node:events')
const { readFileSync, writeFileSync, mkdirSync } = require('node:fs')
const { join } = require('node:path')
const readline = require('node:readline')
const { hookSettingsPath, setHookConnection } = require('./hook-connection.cjs')
const { appBundle, installedWithBrew } = require('./brew-update.cjs')
const { fetchLatestRelease, isNewer } = require('./release-info.cjs')

app.setName('chiikawa-buddy')

let serverProcess
let serverUrl
let petWindow
let collectionWindow
let speechWindow
let dragOrigin
let speechTimeout
let pendingSpeech
let speechReady = false
let closing = false
let availableUpdate
let updateCheck
let applyingUpdate = false

const appRoot = app.getAppPath()
const appIcon = join(__dirname, 'chiikawa-icon.png')
const pluginRoot = join(appRoot, 'plugins', 'chiikawa-buddy')
const serverScript = join(pluginRoot, 'web', 'server.mjs')
const speechSize = { width: 192, height: 64 }
const updateInterval = 30 * 60 * 1000
const preferencePath = () => join(app.getPath('userData'), 'buddy-window.json')

function savedBounds() {
  try {
    const value = JSON.parse(readFileSync(preferencePath(), 'utf8'))
    const candidate = { x: value.x, y: value.y, width: 120, height: 120 }
    return screen.getAllDisplays().some(({ workArea }) =>
      candidate.x < workArea.x + workArea.width && candidate.x + candidate.width > workArea.x
      && candidate.y < workArea.y + workArea.height && candidate.y + candidate.height > workArea.y)
      ? candidate : null
  } catch {
    return null
  }
}

function saveBounds() {
  if (!petWindow || petWindow.isDestroyed()) return
  const [x, y] = petWindow.getPosition()
  mkdirSync(app.getPath('userData'), { recursive: true })
  writeFileSync(preferencePath(), JSON.stringify({ x, y }))
}

function positionSpeech() {
  if (!speechWindow || speechWindow.isDestroyed() || !petWindow || petWindow.isDestroyed()) return
  const [petX, petY] = petWindow.getPosition()
  const area = screen.getDisplayMatching({ x: petX, y: petY, width: 120, height: 120 }).workArea
  const { width, height } = speechSize
  const x = Math.max(area.x, Math.min(petX + 60 - width / 2, area.x + area.width - width))
  let y = petY - height - 5
  let side = 'below'
  if (y < area.y) {
    y = petY + 125
    side = 'above'
  }
  y = Math.max(area.y, Math.min(y, area.y + area.height - height))
  speechWindow.setPosition(Math.round(x), Math.round(y))
  if (speechReady) speechWindow.webContents.send('bubble-side', side)
}

function showSpeech(line) {
  pendingSpeech = line
  if (!speechWindow || speechWindow.isDestroyed()) {
    speechReady = false
    speechWindow = new BrowserWindow({
      ...speechSize,
      frame: false,
      transparent: true,
      backgroundColor: '#00000000',
      hasShadow: false,
      resizable: false,
      movable: false,
      focusable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      show: false,
      webPreferences: {
        preload: join(__dirname, 'bubble-preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    })
    speechWindow.setIgnoreMouseEvents(true)
    speechWindow.setAlwaysOnTop(true)
    speechWindow.on('closed', () => { speechWindow = null; speechReady = false })
    speechWindow.webContents.on('did-finish-load', () => {
      speechReady = true
      showPendingSpeech()
    })
    speechWindow.loadFile(join(__dirname, 'bubble.html'))
  } else {
    showPendingSpeech()
  }
}

function showPendingSpeech() {
  if (!speechReady || !speechWindow || speechWindow.isDestroyed() || !pendingSpeech) return
  positionSpeech()
  speechWindow.webContents.send('bubble-text', pendingSpeech)
  pendingSpeech = undefined
  speechWindow.showInactive()
  clearTimeout(speechTimeout)
  speechTimeout = setTimeout(() => speechWindow?.hide(), 2400)
}

function startServer() {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, BUDDY_CARD_PORT: '0', ELECTRON_RUN_AS_NODE: '1' }
    serverProcess = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', serverScript], {
      cwd: appRoot,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    })
    const lines = readline.createInterface({ input: serverProcess.stdout })
    lines.on('line', (line) => {
      const match = line.match(/버디 카드: (http:\/\/127\.0\.0\.1:\d+\/?)/)
      if (match && !serverUrl) {
        serverUrl = match[1]
        resolve(serverUrl)
      }
    })
    let errors = ''
    serverProcess.stderr.on('data', (chunk) => { errors += chunk.toString() })
    serverProcess.once('error', reject)
    serverProcess.once('exit', (code) => {
      if (!serverUrl && !closing) reject(new Error(errors || `Local server exited (${code})`))
    })
  })
}

function openCollection() {
  if (!serverUrl) return
  if (!collectionWindow || collectionWindow.isDestroyed()) {
    collectionWindow = new BrowserWindow({
      width: 460,
      height: 560,
      minWidth: 300,
      minHeight: 290,
      title: 'chiikawa-buddy',
      icon: appIcon,
      show: false,
      autoHideMenuBar: true,
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
    })
    collectionWindow.setMenuBarVisibility(false)
    collectionWindow.once('ready-to-show', () => collectionWindow?.show())
    collectionWindow.on('closed', () => { collectionWindow = null })
    collectionWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  }
  collectionWindow.loadURL(serverUrl)
  collectionWindow.show()
  collectionWindow.focus()
}

async function changeHookConnection(tool, enabled) {
  const name = tool === 'codex' ? 'Codex' : 'Claude Code'
  const action = enabled ? '연결' : '연결 해제'
  const file = hookSettingsPath(tool)
  const { response } = await dialog.showMessageBox(petWindow, {
    type: 'question',
    message: `${name} 버디 훅 ${action}`,
    detail: `이 컴퓨터에서 사용하는 ${name}의 사용자 설정을 업데이트합니다.\n${file}`,
    buttons: ['취소', action],
    cancelId: 0,
    defaultId: 1,
  })
  if (response !== 1) return

  try {
    await setHookConnection({ tool, file, hookDirectory: join(pluginRoot, 'hooks'), executable: process.execPath, enabled })
    const detail = enabled && tool === 'codex'
      ? 'Codex를 다시 열고 설정 → Hooks 또는 /hooks에서 chiikawa-buddy 앱 연결 훅을 검토하고 신뢰해 주세요.'
      : `${name}를 다시 열어 새 세션에 적용해 주세요.`
    await dialog.showMessageBox(petWindow, {
      type: 'info', message: `${name} 버디 훅 ${action} 완료`, detail,
    })
  } catch (error) {
    await dialog.showMessageBox(petWindow, {
      type: 'error', message: `${name} 버디 훅 ${action} 실패`, detail: error.message,
    })
  }
}

async function checkForUpdates(interactive = false) {
  if (updateCheck) return
  updateCheck = fetchLatestRelease()
  try {
    const release = await updateCheck
    availableUpdate = release && isNewer(release.version, app.getVersion()) ? release : null
    if (!interactive) return
    if (!availableUpdate) {
      await dialog.showMessageBox(petWindow, {
        message: release ? '최신 버전을 사용하고 있습니다.' : '공개된 업데이트 릴리즈가 없습니다.',
        detail: `현재 버전 ${app.getVersion()}`,
      })
      return
    }
    const { response } = await dialog.showMessageBox(petWindow, {
      message: `새 버전 v${availableUpdate.version}이 있습니다.`,
      detail: [`현재 버전 ${app.getVersion()}`, availableUpdate.notes].filter(Boolean).join('\n\n'),
      buttons: ['닫기', '업데이트 실행'], cancelId: 0,
    })
    if (response === 1) await applyUpdate(availableUpdate)
  } catch (error) {
    if (interactive) await dialog.showMessageBox(petWindow, {
      type: 'error', message: '업데이트를 확인하지 못했습니다.', detail: error.message,
    })
  } finally {
    updateCheck = undefined
  }
}

async function applyUpdate(release) {
  if (!release || applyingUpdate) return
  applyingUpdate = true
  try {
    if (process.platform === 'darwin' && app.isPackaged) {
      const bundle = appBundle(process.execPath)
      const brew = await installedWithBrew(bundle)
      if (brew) {
        const worker = spawn(process.execPath, [join(__dirname, 'brew-update.cjs'), String(process.pid), bundle, brew], {
          env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, detached: true, stdio: 'ignore',
        })
        await once(worker, 'spawn')
        worker.unref()
        app.quit()
        return
      }
    }
    await shell.openExternal(release.url)
  } catch (error) {
    await dialog.showMessageBox(petWindow, {
      type: 'error', message: '업데이트를 시작하지 못했습니다.', detail: error.message,
    })
  } finally {
    applyingUpdate = false
  }
}

function createPet() {
  const bounds = savedBounds() || (() => {
    const { workArea } = screen.getPrimaryDisplay()
    return { x: workArea.x + workArea.width - 144, y: workArea.y + 24, width: 120, height: 120 }
  })()
  petWindow = new BrowserWindow({
    ...bounds,
    width: 120,
    height: 120,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  petWindow.setAlwaysOnTop(true)
  petWindow.once('ready-to-show', () => petWindow.showInactive())
  petWindow.on('moved', () => {
    saveBounds()
    positionSpeech()
  })
  petWindow.on('closed', () => { petWindow = null })
  petWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  petWindow.loadFile(join(__dirname, 'pet.html'), { query: { server: serverUrl } })
  petWindow.webContents.on('context-menu', () => {
    Menu.buildFromTemplate([
      { label: 'chiikawa-buddy 열기', click: openCollection },
      { label: '한마디 보기', click: () => petWindow?.webContents.send('say-line') },
      { label: '업데이트 확인', enabled: !updateCheck && !applyingUpdate, click: () => checkForUpdates(true) },
      ...(availableUpdate ? [{
        label: `업데이트 실행 (v${availableUpdate.version})`, enabled: !applyingUpdate,
        click: () => applyUpdate(availableUpdate),
      }] : []),
      { label: '훅 연결', submenu: [
        { label: 'Codex 연결', click: () => changeHookConnection('codex', true) },
        { label: 'Claude Code 연결', click: () => changeHookConnection('claude', true) },
        { type: 'separator' },
        { label: 'Codex 연결 해제', click: () => changeHookConnection('codex', false) },
        { label: 'Claude Code 연결 해제', click: () => changeHookConnection('claude', false) },
      ] },
      { type: 'separator' },
      { label: '버디 종료', click: () => app.quit() },
    ]).popup({ window: petWindow })
  })
}

ipcMain.on('pet-drag-start', (event, point) => {
  if (event.sender !== petWindow?.webContents) return
  dragOrigin = { pointer: point, window: petWindow.getPosition() }
})
ipcMain.on('pet-drag-move', (event, point) => {
  if (event.sender !== petWindow?.webContents || !dragOrigin) return
  petWindow.setPosition(
    Math.round(dragOrigin.window[0] + point.x - dragOrigin.pointer.x),
    Math.round(dragOrigin.window[1] + point.y - dragOrigin.pointer.y),
  )
  positionSpeech()
})
ipcMain.on('pet-drag-end', (event) => {
  if (event.sender !== petWindow?.webContents) return
  saveBounds()
  dragOrigin = null
})
ipcMain.on('open-collection', (event) => {
  if (event.sender === petWindow?.webContents) openCollection()
})
ipcMain.on('show-bubble', (event, line) => {
  if (event.sender === petWindow?.webContents && typeof line === 'string') showSpeech(line)
})
ipcMain.on('hide-bubble', (event) => {
  if (event.sender !== petWindow?.webContents) return
  pendingSpeech = undefined
  clearTimeout(speechTimeout)
  speechWindow?.hide()
})

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null)
  if (process.platform === 'darwin') app.dock?.hide()
  try {
    await startServer()
    createPet()
    void checkForUpdates()
    setInterval(() => void checkForUpdates(), updateInterval).unref()
  } catch (error) {
    dialog.showErrorBox('버디 카드 시작 실패', error.message)
    app.quit()
  }
})

app.on('before-quit', () => {
  closing = true
  saveBounds()
  clearTimeout(speechTimeout)
  if (serverProcess && !serverProcess.killed) serverProcess.kill()
})
