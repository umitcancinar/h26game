import '@fontsource-variable/manrope'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-ext-700.css'
import '@fontsource/barlow-condensed/latin-800.css'
import '@fontsource/barlow-condensed/latin-ext-800.css'
import './style.css'
import ebyuSeal from './assets/ebyu-seal.webp'
import { createSound } from './audio'
import { approachColors, FINISH, PASSENGERS, START, STOPS, scoreRun, stoppingEstimate, type CameraView, type Run } from './model'
import { CONFIRM_DWELL } from './occupancy'

const iconPaths = {
  play: 'M9 5.5 19 12 9 18.5z',
  arrow: 'M4 12h15m-6-6 6 6-6 6',
  bus: 'M5 17V6c0-2 14-2 14 0v11M5 17h14m-12 0v3m10-3v3M5 11h14M8 14h1m6 0h1',
  view: 'M2 12s4-6 10-6 10 6 10 6-4 6-10 6-10-6-10-6z M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  train: 'M6 15V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v9l-2 2H8z M6 10h12m-8 4h.1m3.9 0h.1M9 17l-3 4m9-4 3 4',
  pause: 'M9 5v14m6-14v14',
  speaker: 'M4 9h4l5-4v14l-5-4H4z M16 9a4 4 0 0 1 0 6m2-9a8 8 0 0 1 0 12',
  mute: 'M4 9h4l5-4v14l-5-4H4z M17 9l5 6m0-6-5 6',
  wheel: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0z M4.7 7.2 9 10.7m10.3-3.5L15 10.7m-3 3.9V20m2.6-8a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 1 1 5.2 0z',
  pedal: 'M8 20h8l1-14a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2l1 14zm2-11h4m-4 4h4m-3 4h2',
  route: 'M6 20a2 2 0 1 1 0-4 2 2 0 1 1 0 4z M18 8a2 2 0 1 1 0-4 2 2 0 1 1 0 4zM8 18h8a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h8',
  check: 'm5 12 4 4L19 6',
  cross: 'M6 6l12 12M6 18 18 6',
  center: 'M8 3H3v5m13-5h5v5m0 8v5h-5M3 16v5h5m6-9a2 2 0 1 1-4 0 2 2 0 1 1 4 0z',
} as const

type Icon = keyof typeof iconPaths
const icon = (name: Icon) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPaths[name]}"/></svg>`
const guideControls = `
  <ul class="help-list">
    <li><strong>Etrafına bak.</strong> 3B sahneyi parmağınla veya fareyle sürükle. Kabinde <strong>Bakışı ortala</strong> düğmesiyle görüşü sıfırla.</li>
    <li><strong>Kamerayı değiştir.</strong> Üstten Dış, Otobüs veya Tren’i seç. Otobüste <strong>Yolcu gözü</strong> düğmesiyle yolcu koltuğuna geç.</li>
    <li><strong>Telefonda sür.</strong> Direksiyonu sola veya sağa sürükle. Hızlanmak ya da yavaşlamak için gaz ve fren pedallarına basılı tut.</li>
    <li><strong>Klavyeyle sür.</strong> W veya ↑ ile gaz ver, S veya ↓ ile frenle, A ve D ile yön ver. 1–4 tuşlarıyla kamera değiştir.</li>
    <li><strong>Otomatik sürüş.</strong> Sahneleri izlemek için hız kontrolünü servise bırakabilirsin.</li>
  </ul>
`
const app = document.querySelector<HTMLDivElement>('#app')!
app.innerHTML = `
  <main class="menu" id="menu">
    <header class="menu-bar">
      <a class="game-brand" href="./"><img src="./mark.svg" alt="" width="37" height="37"><span>SON TESLİM<small>EBYÜ ’26</small></span></a>
      <button class="quiet menu-help" data-action="help">Nasıl oynanır? ${icon('arrow')}</button>
    </header>
    <section class="hero" aria-labelledby="game-title">
      <div class="hero-visual" role="img" aria-label="Erzincan Binali Yıldırım Üniversitesi logolu ring otobüsü">
        <div class="hero-art">
          <div class="bus-side-mark">
            <img src="${ebyuSeal}" alt="" width="160" height="160">
            <span>ERZİNCAN BİNALİ YILDIRIM<br>ÜNİVERSİTESİ</span>
          </div>
          <div class="bus-front-mark">
            <img src="${ebyuSeal}" alt="" width="160" height="160">
            <span>EBYÜ</span>
          </div>
        </div>
      </div>
      <div class="hero-copy">
        <p class="overline"><span></span> ERZİNCAN · AKŞAM SERVİSİ</p>
        <h1 id="game-title">SON<br><em>TESLİM</em></h1>
        <p class="hero-description">Öğrencileri yurda götür. Raylarda vereceğin karar, seferin sonunu belirleyecek.</p>
        <div class="menu-actions">
          <button class="primary" data-action="start">${icon('play')} Oyuna başla ${icon('arrow')}</button>
        </div>
      </div>
      <div class="hero-route" aria-label="Sefer rotası">
        <span>${icon('route')} RİNG 01</span>
        <strong>Öğrenci yurdu</strong><i></i><strong>Yerleşke yurdu</strong>
      </div>
    </section>
  </main>

  <main class="game" id="game" hidden>
    <div class="viewport" id="viewport" tabindex="0"></div>
    <div class="loading" id="loading" role="status" hidden><span></span><strong>Kampüs hazırlanıyor</strong></div>
    <header class="hud-top">
      <div class="hud-trip">
        <img src="./mark.svg" alt="" width="35" height="35">
        <div><span>RİNG 01</span><strong>Son Teslim</strong></div>
      </div>
      <nav class="cameras" aria-label="Kamera seçimi">
        <button data-camera="outside" aria-label="Dış kamera" aria-pressed="true">${icon('view')} <span>Dış</span></button>
        <button data-camera="bus" aria-label="Otobüs içi kamera" aria-pressed="false">${icon('bus')} <span>Otobüs</span></button>
        <button data-camera="train" aria-label="Tren kabini kamerası" aria-pressed="false">${icon('train')} <span>Tren</span></button>
      </nav>
      <div class="hud-tools">
        <button class="square" data-action="audio" aria-label="Sesi aç" aria-pressed="false">${icon('mute')}</button>
        <button class="square" data-action="pause" aria-label="Duraklat">${icon('pause')}</button>
      </div>
    </header>
    <section class="objective" aria-label="Görev">
      <div class="objective-icon">${icon('route')}</div>
      <div class="objective-content"><span id="chapter">RİNG 01 · BİNİŞ</span><strong id="objective-title">Öğrenciler biniyor</strong><p id="objective-note">Kapılar açık. Yolcuları bekle.</p>
        <div id="approach-readout" class="approach-readout" hidden>
          <div><b id="approach-level"></b><b id="approach-distance"></b></div>
          <p id="approach-required"></p>
        </div>
        <div id="crossing-link" class="crossing-link" aria-label="İşgal modeli ve LoRa" hidden>
          <div class="crossing-link-head"><b id="link-status" role="status"></b><b id="link-timer"></b></div>
          <progress id="link-progress" aria-label="İşgal doğrulama süresi" max="${CONFIRM_DWELL}" value="0"></progress>
          <p>Sanal LiDAR ve 4 yük hücresi · Eğitilmiş model</p>
          <div class="link-recipients" role="status">
            <b id="dispatch-receipt">Yönetim paneli · Bekliyor</b>
            <b id="cab-receipt">Makinist · Bekliyor</b>
          </div>
        </div>
      </div>
    </section>
    <div class="cabin-tools" id="cabin-tools" hidden>
      <button class="cabin-angle" data-action="bus-angle" hidden>${icon('view')} <span>Yolcu gözü</span></button>
      <button class="square" data-action="center" aria-label="Bakışı ortala" title="Bakışı ortala">${icon('center')}</button>
    </div>
    <div class="hud-bottom">
      <section class="telemetry" aria-label="Sürüş göstergeleri">
        <div class="speed-tile"><strong id="speed">0</strong><span>KM/SA</span></div>
        <div class="route-tile">
          <div class="route-info"><span id="riders">0 / ${PASSENGERS} yolcu</span><span id="comfort">Konfor %100</span></div>
          <div class="route-progress" aria-hidden="true"><i id="progress"></i><b></b><b></b><b></b><b></b></div>
          <div class="route-labels"><span>Yurt</span><span>Geçit</span><span>Yerleşke</span></div>
        </div>
      </section>
      <button class="assist" data-action="assist" aria-pressed="false">Otomatik sürüş</button>
      <button class="assist" data-action="result" hidden>Sefer sonucu</button>
    </div>
    <div class="drive-input" id="drive-input" aria-label="Sürüş kontrolleri">
      <div class="steering-wheel" id="steering-wheel" role="slider" tabindex="0" aria-label="Direksiyon" aria-valuemin="-100" aria-valuemax="100" aria-valuenow="0">
        <i class="steering-art">${icon('wheel')}</i>
      </div>
      <div class="pedals">
        <button data-control="brake" aria-label="Fren">${icon('pedal')}<span>Fren</span></button>
        <button data-control="gas" aria-label="Gaz">${icon('pedal')}<span>Gaz</span></button>
      </div>
    </div>
    <div class="keyboard-help" id="keyboard-help"><kbd>W</kbd> Gaz <kbd>S</kbd> Fren <kbd>A</kbd><kbd>D</kbd> Yön</div>
  </main>
  <dialog class="dialog" id="panel" aria-labelledby="dialog-title" aria-describedby="dialog-description"></dialog>
`

const $ = <T extends HTMLElement = HTMLElement>(query: string) => document.querySelector<T>(query)!
const menu = $('#menu')
const gameShell = $('#game')
const viewport = $('#viewport')
const loading = $('#loading')
const panel = $<HTMLDialogElement>('#panel')
const objective = $('#objective-title')
const note = $('#objective-note')
const chapter = $('#chapter')
const approachReadout = $('#approach-readout')
const approachLevel = $('#approach-level')
const approachDistance = $('#approach-distance')
const approachRequired = $('#approach-required')
const crossingLink = $('#crossing-link')
const linkStatus = $('#link-status')
const linkTimer = $('#link-timer')
const linkProgress = $<HTMLProgressElement>('#link-progress')
const dispatchReceipt = $('#dispatch-receipt')
const cabReceipt = $('#cab-receipt')
const speed = $('#speed')
const riders = $('#riders')
const comfort = $('#comfort')
const progress = $('#progress')
const assistButton = $<HTMLButtonElement>('[data-action="assist"]')
const resultButton = $<HTMLButtonElement>('[data-action="result"]')
const driveInput = $('#drive-input')
const steeringWheel = $('#steering-wheel')
const steeringArt = steeringWheel.querySelector('i')!
const keyboardHelp = $('#keyboard-help')
const cabinTools = $('#cabin-tools')
const busAngle = $<HTMLButtonElement>('[data-action="bus-angle"]')
const busAngleLabel = busAngle.querySelector('span')!
const cameras = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-camera]'))
const audioButton = $<HTMLButtonElement>('[data-action="audio"]')
const sound = createSound(playing => {
  if (audioButton.getAttribute('aria-pressed') === String(playing)) return
  audioButton.innerHTML = icon(playing ? 'speaker' : 'mute')
  audioButton.setAttribute('aria-pressed', String(playing))
  audioButton.setAttribute('aria-label', playing ? 'Sesi kapat' : 'Sesi aç')
})
const keys = new Set<string>()
const touches = new Map<number, string>()
let steeringDrag: { id: number; center: number; sensitivity: number } | undefined
let analogSteering = 0
let game: ReturnType<typeof import('./game')['createGame']> | undefined
let assisted = false
let booting = false
let paused = false
let highestRider = 0
let currentChapter: Run['phase'] | undefined
let openCard = ''
let heardDispatch = false
const seconds = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const approachLabels = { approach: 'Yaklaşıyor', caution: 'Durma sınırına yakın', critical: 'Kritik · mesafe yetersiz' }

const chapters: Record<Run['phase'], [string, string, string]> = {
  boarding: ['BİNİŞ', 'Öğrenciler biniyor', 'Kapılar açık. Yolcuları bekle.'],
  drive: ['SÜRÜŞ', 'Yerleşke yurduna git', 'Yolcuların konforu için hızını ve yönünü dengede tut.'],
  decision: ['GEÇİT', 'Servis raylarda kaldı', 'Tren yaklaşıyor. Geçit korumasını seç.'],
  approach: ['GEÇİT', 'Tren yaklaşıyor', 'Otobüsü ve yaklaşan treni üç kameradan takip et.'],
  stopped: ['GEÇİT', 'Tren durdu', 'Yeniden çalıştır ve yerleşke yurduna devam et.'],
  impact: ['GEÇİT', 'Çarpışma', 'Tren, raylarda kalan otobüse çarptı.'],
  crashed: ['SONUÇ', 'Sefer tamamlanamadı', 'Geçitteki karara geri dönüp diğer sonucu gör.'],
  arrived: ['VARIŞ', 'Teslim tamamlandı', 'Öğrenciler yerleşke yurduna ulaştı.'],
}

function fill(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value
}

function update(run: Run, view: CameraView) {
  if (run.phase !== currentChapter) {
    currentChapter = run.phase
    const [label, title, description] = chapters[run.phase]
    gameShell.dataset.phase = run.phase
    fill(chapter, `RİNG 01 · ${label}`)
    fill(objective, title)
    fill(note, run.phase === 'drive' && run.hemzkom ? 'Geçit açıldı. Varış durağına devam et.' : description)
    const canDrive = run.phase === 'drive'
    assistButton.hidden = !canDrive
    driveInput.hidden = !canDrive
    keyboardHelp.hidden = !canDrive
    if (!canDrive) clearControls()
  }
  if (run.phase === 'approach') {
    fill(note, run.braking ? 'Makinist fren yapıyor.'
      : run.receivedAt !== null ? 'İşgal uyarısı iki alıcıya ulaştı.'
      : run.hemzkom ? 'Geçit birimi işgali doğruluyor.' : 'Otomatik uyarı yok. Tren yaklaşmaya devam ediyor.')
  } else if (run.phase === 'drive' && run.hemzkom === null && run.z < 13) {
    fill(note, 'Motor tekliyor. Servis geçide girmeden hız kaybediyor.')
  }
  const approach = stoppingEstimate(run)
  approachReadout.hidden = !approach
  if (approach) {
    approachReadout.dataset.level = approach.level
    approachReadout.style.setProperty('--signal-level', approachColors[approach.level])
    fill(approachLevel, approachLabels[approach.level])
    fill(approachDistance, `${Math.ceil(approach.remaining)} m kaldı`)
    fill(approachRequired, `Durmak için ${Math.ceil(approach.required)} m gerekiyor`)
  }
  const delivered = run.receivedAt !== null && (run.phase === 'approach' || run.phase === 'stopped')
  crossingLink.hidden = !run.hemzkom || (run.phase !== 'approach' && run.phase !== 'stopped')
  if (!crossingLink.hidden) {
    crossingLink.dataset.delivered = String(delivered)
    fill(linkStatus, delivered ? 'İşgal algılandı · LoRa iletildi' : 'İşgal doğrulanıyor')
    fill(linkTimer, `${seconds.format(Math.floor(run.confirmationElapsed * 10) / 10)} / ${CONFIRM_DWELL} sn`)
    linkProgress.value = run.confirmationElapsed
    linkProgress.hidden = delivered
    fill(dispatchReceipt, delivered ? 'Yönetim paneli ✓' : 'Yönetim paneli · Bekliyor')
    fill(cabReceipt, delivered ? 'Makinist ✓' : 'Makinist · Bekliyor')
  }
  if (delivered && !heardDispatch) sound.cue('signal')
  heardDispatch = delivered
  fill(speed, String(Math.round((view === 'train' ? run.trainSpeed : run.speed) * 3.6)))
  fill(riders, `${run.boarded} / ${PASSENGERS} yolcu`)
  fill(comfort, `Konfor %${Math.round(run.comfort)}`)
  progress.style.transform = `scaleX(${Math.max(0, Math.min(1, (START - run.z) / (START - FINISH)))})`
  const inBus = view === 'bus' || view === 'passenger'
  cabinTools.hidden = view === 'outside'
  busAngle.hidden = !inBus
  fill(busAngleLabel, view === 'passenger' ? 'Sürücü koltuğu' : 'Yolcu gözü')
  gameShell.dataset.view = view
  cameras.forEach(button => {
    const selected = button.dataset.camera === (inBus ? 'bus' : view) ? 'true' : 'false'
    if (button.getAttribute('aria-pressed') !== selected) button.setAttribute('aria-pressed', selected)
  })
  sound.update(run, view, !paused && !document.hidden && !gameShell.hidden)
  if (run.boarded > highestRider && run.phase === 'boarding') sound.cue('board')
  highestRider = run.boarded
}

function open(title: string, kicker: string, text: string, body: string, kind: string) {
  openCard = kind
  panel.innerHTML = `
    <div class="dialog-top"><span class="overline">${kicker}</span><button class="square" data-action="${['help', 'pause', 'error'].includes(kind) ? 'close' : 'home'}" aria-label="${['help', 'pause', 'error'].includes(kind) ? 'Kapat' : 'Ana menüye dön'}">${icon('cross')}</button></div>
    <h2 id="dialog-title">${title}</h2><p id="dialog-description">${text}</p>${body}
  `
  if (!panel.open) panel.showModal()
  panel.querySelector<HTMLButtonElement>('.choices button, .dialog-actions .primary, .dialog-actions button')?.focus()
}

function closePanel() {
  if (panel.open) panel.close()
  openCard = ''
}

function mainAction(action: string, label: string) {
  return `<button class="primary" data-action="${action}">${label} ${icon('arrow')}</button>`
}

function recordScore(value: number) {
  try {
    const best = Math.max(Number(localStorage.getItem('son-teslim-best')) || 0, value)
    localStorage.setItem('son-teslim-best', String(best))
    return best
  } catch {
    return value
  }
}

function phaseChanged(run: Run, prior: Run['phase']) {
  if (prior === 'boarding' && run.phase === 'drive') sound.cue('door-close')
  if (run.phase === 'decision') {
    sound.cue('stall')
    open('Geçitte kaldın', 'SEFER KARARI', 'Otobüs rayların üzerinde durdu. Yaklaşan trene otomatik uyarı iletilsin mi?', `
      <div class="choices">
        <button class="choice safe" data-action="choose-on"><span>01</span><strong>HEMZKOM var</strong><small>İşgal 6 saniyede doğrulanır. LoRa, merkeze ve trene uyarı iletir.</small>${icon('arrow')}</button>
        <button class="choice danger" data-action="choose-off"><span>02</span><strong>HEMZKOM yok</strong><small>Tren otomatik uyarı alamaz.</small>${icon('arrow')}</button>
      </div>`, 'decision')
  } else if (run.phase === 'stopped') {
    sound.cue('safe')
    open('Tren durdu', 'HEMZKOM · KORUNAN GEÇİT', 'İşgal 6 saniyede doğrulandı. Yönetim paneli ve makinist LoRa uyarısını aldı. Servis yeniden çalışıyor.', `
      <div class="dialog-actions">${mainAction('resume-drive', 'Seferi tamamla')}</div>`, 'stopped')
  } else if (run.phase === 'impact') {
    sound.cue('impact')
  } else if (run.phase === 'crashed') {
    crashResult()
  } else if (run.phase === 'arrived') {
    sound.cue('safe')
    const score = scoreRun(run)
    open('Teslim tamamlandı', 'YERLEŞKE YURDU · VARIŞ', 'Dört öğrenci yurda ulaştı. Daha dengeli bir sürüşle en iyi puanını geçebilirsin.', `
      <dl class="final-score"><div><dt>Sefer puanı</dt><dd>${score}</dd></div><div><dt>En iyi puan</dt><dd>${recordScore(score)}</dd></div><div><dt>Yolcu konforu</dt><dd>%${Math.round(run.comfort)}</dd></div></dl>
      <div class="dialog-actions">${mainAction('start', 'Yeniden oyna')}<button class="quiet" data-action="home">Ana menü</button></div>`, 'arrived')
  }
}

function crashResult() {
  resultButton.hidden = true
  open('Sefer yarıda kaldı', 'HEMZKOM · UYARI YOK', 'Otomatik uyarı alamayan tren otobüse çarptı. Aynı geçide dön ve diğer seçeneği dene.', `
    <div class="dialog-actions">${mainAction('retry', 'Kararı yeniden ver')}<button class="quiet" data-action="review">Sahneyi incele</button></div>`, 'crashed')
}

function readControls() {
  const keyboard = (...codes: string[]) => codes.some(code => keys.has(code))
  const pedals = Array.from(touches.values())
  return {
    gas: keyboard('KeyW', 'ArrowUp') || pedals.includes('gas'),
    brake: keyboard('KeyS', 'ArrowDown', 'Space') || pedals.includes('brake'),
    steer: steeringDrag
      ? analogSteering
      : Number(keyboard('KeyD', 'ArrowRight')) - Number(keyboard('KeyA', 'ArrowLeft')),
  }
}

function clearControls() {
  keys.clear()
  touches.clear()
  steeringDrag = undefined
  setSteering(0)
  driveInput.querySelectorAll('.held').forEach(item => item.classList.remove('held'))
}

async function start() {
  if (booting) return
  booting = true
  sound.unlock()
  closePanel()
  menu.hidden = true
  gameShell.hidden = false
  loading.hidden = false
  try {
    if (!game) {
      const { createGame } = await import('./game')
      await new Promise(requestAnimationFrame)
      game = createGame(viewport, {
        readControls, update, phaseChanged,
        lostContext: () => showError('3B bağlantısı kesildi. Sayfayı yenileyip tekrar deneyebilirsin.'),
      })
    }
    highestRider = 0
    currentChapter = undefined
    paused = false
    assisted = false
    assistButton.setAttribute('aria-pressed', 'false')
    resultButton.hidden = true
    clearControls()
    game.start()
    sound.cue('door-open')
    viewport.focus()
  } catch (error) {
    console.error(error)
    showError('3B sahne açılamadı. WebGL destekli bir tarayıcıda yeniden dene.')
  } finally {
    loading.hidden = true
    booting = false
  }
}

function showError(text: string) {
  open('Oyun başlatılamadı', '3B SAHNE', text, `<div class="dialog-actions">${mainAction('home', 'Ana menü')}</div>`, 'error')
}

function home() {
  closePanel()
  game?.stop()
  sound.leave()
  clearControls()
  gameShell.hidden = true
  menu.hidden = false
  $('[data-action="start"]').focus()
}

function pause() {
  if (!game || phaseLocked()) return
  if (paused) {
    paused = false
    sound.unlock()
    game.pause(false)
    closePanel()
    viewport.focus()
  } else {
    paused = true
    clearControls()
    game.pause(true)
    sound.leave()
    open('Oyun duraklatıldı', 'RİNG 01', 'Sefer kaldığın yerden devam edecek.', `
      <details class="guide-details">
        <summary>3B kontrol rehberi</summary>
        ${guideControls}
      </details>
      <div class="dialog-actions">${mainAction('pause', 'Devam et')}<button class="quiet" data-action="home">Ana menü</button></div>`, 'pause')
  }
}

function phaseLocked() {
  return panel.open && openCard !== 'pause'
}

app.addEventListener('click', event => {
  const target = (event.target as HTMLElement).closest<HTMLButtonElement>('button')
  if (!target) return
  const action = target.dataset.action
  if (!gameShell.hidden && !paused && action !== 'audio' && action !== 'home' && action !== 'start') {
    sound.unlock()
  }
  if (target.dataset.camera) {
    game?.setView(target.dataset.camera as CameraView)
    viewport.focus()
    return
  }
  switch (action) {
    case 'start': void start(); break
    case 'home': home(); break
    case 'help':
      open('Nasıl oynanır?', 'ETKİLEŞİMLİ 3B OYUN', 'Öğrenciler binince servisi sür ve hemzemin geçitte kararını ver.', `
        ${guideControls}
        <div class="dialog-actions">${mainAction('start', 'Oyuna başla')}</div>`, 'help')
      break
    case 'pause': pause(); break
    case 'close':
      if (openCard === 'pause') pause()
      else if (openCard === 'error') home()
      else closePanel()
      break
    case 'audio': sound.toggle(); break
    case 'assist':
      assisted = !assisted
      game?.assist(assisted)
      assistButton.setAttribute('aria-pressed', String(assisted))
      viewport.focus()
      break
    case 'bus-angle':
      game?.setView(game.view() === 'passenger' ? 'bus' : 'passenger')
      viewport.focus()
      break
    case 'center':
      game?.center()
      viewport.focus()
      break
    case 'choose-on':
    case 'choose-off':
      closePanel()
      game?.decide(target.dataset.action === 'choose-on')
      viewport.focus()
      break
    case 'retry':
      closePanel()
      resultButton.hidden = true
      game?.replay()
      break
    case 'review':
      closePanel()
      resultButton.hidden = false
      viewport.focus()
      break
    case 'result':
      crashResult()
      break
    case 'resume-drive':
      closePanel()
      game?.resume()
      viewport.focus()
      break
  }
})

panel.addEventListener('cancel', event => {
  event.preventDefault()
  if (openCard === 'pause') pause()
  else if (openCard === 'help') closePanel()
  else if (openCard === 'error') home()
})

const driveKeys = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'])
window.addEventListener('keydown', event => {
  if (gameShell.hidden || !game) return
  if (event.code === 'Escape' && !panel.open) {
    event.preventDefault()
    pause()
  }
  if (panel.open || event.altKey || event.metaKey || event.ctrlKey) return
  const option = { Digit1: 'outside', Digit2: 'bus', Digit3: 'train', Digit4: 'passenger' }[event.code] as CameraView | undefined
  if (option) game.setView(option)
  if (event.code === 'Home') {
    event.preventDefault()
    game.center()
  }
  if (driveKeys.has(event.code)) {
    if (event.code === 'Space' && event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    keys.add(event.code)
  }
})
window.addEventListener('keyup', event => { keys.delete(event.code) })
window.addEventListener('blur', clearControls)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearControls()
    sound.leave()
  } else if (!gameShell.hidden && !paused) {
    sound.unlock()
  }
})

app.addEventListener('pointerup', event => {
  if (!gameShell.hidden && !paused && (event.target as Element).closest('#viewport, #drive-input')) {
    sound.unlock()
  }
})

driveInput.addEventListener('pointerdown', event => {
  const target = (event.target as Element).closest<HTMLButtonElement>('[data-control]')
  const control = target?.dataset.control
  if (!target || !control) return
  event.preventDefault()
  target.setPointerCapture(event.pointerId)
  target.classList.add('held')
  touches.set(event.pointerId, control)
})

function releaseControl(event: PointerEvent) {
  const control = touches.get(event.pointerId)
  touches.delete(event.pointerId)
  if (control && !Array.from(touches.values()).includes(control)) {
    driveInput.querySelector(`[data-control="${control}"]`)?.classList.remove('held')
  }
}
driveInput.addEventListener('pointerup', releaseControl)
driveInput.addEventListener('pointercancel', releaseControl)
driveInput.addEventListener('lostpointercapture', releaseControl)

function setSteering(value: number) {
  const next = Math.max(-1, Math.min(1, value))
  if (next === analogSteering) return
  analogSteering = next
  steeringArt.style.transform = `rotate(${next * 114}deg)`
  steeringWheel.setAttribute('aria-valuenow', String(Math.round(next * 100)))
}

steeringWheel.addEventListener('pointerdown', event => {
  if (panel.open || steeringDrag) return
  event.preventDefault()
  steeringWheel.setPointerCapture(event.pointerId)
  const { left, width } = steeringWheel.getBoundingClientRect()
  steeringDrag = { id: event.pointerId, center: left + width / 2, sensitivity: width * 0.40 }
  steeringWheel.classList.add('held')
  setSteering((event.clientX - steeringDrag.center) / steeringDrag.sensitivity)
})
steeringWheel.addEventListener('pointermove', event => {
  if (event.pointerId !== steeringDrag?.id) return
  setSteering((event.clientX - steeringDrag.center) / steeringDrag.sensitivity)
})
function releaseSteering(event: PointerEvent) {
  if (event.pointerId !== steeringDrag?.id) return
  steeringDrag = undefined
  setSteering(0)
  steeringWheel.classList.remove('held')
}
steeringWheel.addEventListener('pointerup', releaseSteering)
steeringWheel.addEventListener('pointercancel', releaseSteering)
steeringWheel.addEventListener('lostpointercapture', releaseSteering)
steeringWheel.addEventListener('keydown', event => {
  if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return
  setSteering(event.code === 'ArrowLeft' ? -1 : 1)
})
steeringWheel.addEventListener('keyup', () => { if (!steeringDrag) setSteering(0) })
steeringWheel.addEventListener('blur', () => { if (!steeringDrag) setSteering(0) })

let drag: { id: number; x: number; y: number } | undefined
viewport.addEventListener('pointerdown', event => {
  if (!game || panel.open || event.button !== 0) return
  viewport.setPointerCapture(event.pointerId)
  drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
})
viewport.addEventListener('pointermove', event => {
  if (!drag || drag.id !== event.pointerId) return
  game?.look(event.clientX - drag.x, event.clientY - drag.y)
  drag.x = event.clientX
  drag.y = event.clientY
})
viewport.addEventListener('lostpointercapture', () => { drag = undefined })

// Keeping the route table in the model lets the alternate runs share the same checkpoints.
progress.setAttribute('title', STOPS.map(stop => stop.title).join(' → '))
