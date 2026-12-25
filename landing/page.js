const $ = (s, r = document) => r.querySelector(s)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
document.documentElement.classList.add('js')
if (calm) document.documentElement.classList.add('calm')

// Scrolling drives everything: a "camera" over the device, the finger, the screens and the charts.
// data-scr: screens before and after the tap; data-tap: where, in app pixels; data-at: when; data-cam: zoom and focus.
const X = [99, 132.43, 157.5, 190.93, 216, 249.43, 274.5, 307.93, 333]
const LINES = {
  stoi: { v: [45, 45.4, 45.2, 45, 45.2, 45.4, 45.1, 45.3, 45], y: v => 599.5 - (v - 45) * 11.4, c: '#f5b83d' },
  rosnie: { v: [132.5, 135, 135, 132.5, 135, 137.5, 135, 137.5, 140], y: v => 656.5 - (v - 132) * 14.25, c: '#2bd598' },
}
const clamp = v => Math.min(1, Math.max(0, v))
const ease = x => x * x * (3 - 2 * x)
const mix = (a, b, t) => a + (b - a) * t
const px = v => Math.round(v * devicePixelRatio) / devicePixelRatio
const small = matchMedia('(max-width:820px)')

// Browser bars (also in Messenger, Instagram...) hide while scrolling and change the window height. On touch screens
// the page keeps the height it started with, so nothing moves under the finger; only turning the phone (or being at the very top) measures again.
let viewH = innerHeight, viewW = innerWidth, turned = 0
const touch = matchMedia('(pointer:coarse)').matches
const measure = () => {
  if (innerWidth !== viewW) { viewW = innerWidth; turned = Date.now() }
  else if (touch && scrollY > 1 && Date.now() - turned > 600) return
  viewH = innerHeight
  document.documentElement.classList.toggle('low', viewH <= 720)
  if (touch) document.documentElement.style.setProperty('--vh', viewH / 100 + 'px')
}
measure()
addEventListener('resize', measure)
const el = (cls, html = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; return d }
const BAR = '<b class="isl"></b><div class="bar"><span>9:41</span><svg viewBox="0 0 76 14" fill="currentColor"><path d="M0 9.500h3.500V13H0zM5.500 7H9v6H5.500zM11 4h3.500v9H11zM16.500 1H20v12h-3.500z"/><path d="M34.500 13l2.600-3.100a4 4 0 0 0-5.200 0zM29.600 7.200l1.500 1.800a5.300 5.300 0 0 1 6.800 0l1.500-1.800a7.700 7.700 0 0 0-9.800 0zM27 4.100l1.500 1.800a9.400 9.400 0 0 1 12 0L42 4.100a11.700 11.700 0 0 0-15 0z"/><rect x="48.600" y="1.600" width="22" height="11" rx="3.400" fill="none" stroke="currentColor" stroke-opacity=".5"/><rect x="50.300" y="3.300" width="18.600" height="7.600" rx="2"/><path d="M72.200 5.200v3.800a2 2 0 0 0 0-3.800z" opacity=".5"/></svg></div>'
// Phones get the computer screens at 2400 px instead of 3600 (-m): the same sharpness there, less than half the memory.
const pic = name => { const i = new Image(); i.alt = ''; i.decoding = 'sync'; i.src = `media/${name}${small.matches && /^[kc]-(?!bok)/.test(name) ? '-m' : ''}.webp`; return i }
const phone = () => el('iph', `<div class="glass"><div class="app"></div>${BAR}</div>`)

function chart({ v, y, c }, box) {
  const pts = v.map((n, i) => [X[i], y(n)])
  box.insertAdjacentHTML('beforeend', `<svg viewBox="0 0 390 844"><path class="l" pathLength="1" d="M${pts.map(p => p.join(' ')).join('L')}" stroke="${c}"/>${pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="4.200"/>`).join('')}</svg>`)
  const path = $('path', box), dots = box.querySelectorAll('circle')
  return k => {
    path.style.strokeDashoffset = 1 - k
    dots.forEach((d, i) => { d.style.opacity = k * (dots.length - 1) >= i - 0.02 ? 1 : 0 })
  }
}

document.querySelectorAll('.story').forEach(story => {
  const stage = $('.stage', story), web = story.classList.contains('coach')
  const [W, H] = web ? [1440, 900] : [390, 797]
  let device, screen, guest = null
  if (web) {
    const win = el('win', '<div class="win-top"><b></b><b></b><b></b><span>GymGate</span></div><div class="view"><div class="in"></div></div>')
    stage.append(win)
    device = screen = $('.in', win)
  } else {
    stage.append(device = phone())
    screen = $('.app', device)
  }
  const beats = [...story.querySelectorAll('.beat')].map(b => {
    const d = b.dataset, sc = el('sc')
    d.scr.split(' ').forEach(n => sc.append(pic(n)))
    if (web && 'long' in d) { const side = pic('c-bok'); side.className = 'side'; sc.append(side) }
    screen.append(sc)
    if (d.phone) {
      guest = phone()
      const g = el('sc'); g.style.visibility = 'visible'
      d.phone.split(' ').forEach(n => g.append(pic(n)))
      $('.app', guest).append(g); stage.append(guest)
    }
    const [z, a, c] = (web && small.matches && d.small || d.cam).split(' ').map(Number)
    return { el: b, sc, z, x: c === undefined ? .5 : a, y: c === undefined ? a : c, push: 'push' in d, long: 'long' in d,
      tap: d.tap?.split(' ').map(Number), at: +(d.at || 0), guest: !!d.phone, draw: LINES[d.line] && chart(LINES[d.line], sc) }
  })
  if (web) {
    // On the computer sections the text stands over the window and both stay on screen; the beats only give the scroll its length.
    const pin = el('pin'), caps = el('caps')
    beats.forEach(b => caps.append(b.cap = $('.hold', b.el)))
    stage.before(pin); pin.append(caps, stage)
  }
  const finger = el('finger')
  screen.append(finger)
  const Z = Math.max(...beats.map(b => b.z))
  stage.style.setProperty('--z', Z)
  let cam = null, busy = false, hit = false, base = [0, 0], still = null

  // Scaling a finished layer blurs the text, so a camera at rest gets its real size instead of a scale, on whole pixels.
  function rest(s) {
    if (s === still) return
    still = s
    if (web) device.style.width = s ? px(base[0] * s) + 'px' : ''
    else if (s) device.style.setProperty('--iw', px(base[0] * s * .936) / .936 + 'px')
    else device.style.removeProperty('--iw')
    screen.style.setProperty('--sw', screen.offsetWidth + 'px')
  }
  function snap(node, box, move) {
    node.style.transform = move(0, 0)
    const r = box.getBoundingClientRect(), x = px(r.left) - r.left, y = px(r.top) - r.top
    if (Math.abs(x) + Math.abs(y) > .01) node.style.transform = move(x, y)
  }

  function frame() {
    const vh = viewH, box = story.getBoundingClientRect()
    if (box.bottom < -vh || box.top > 2 * vh) { busy = false; return }
    const read = vh * (small.matches && !web ? .77 : .5)
    const mid = beats.map(b => { const r = b.el.getBoundingClientRect(); return r.top + r.height / 2 })
    let i = 0
    while (i < mid.length - 1 && mid[i + 1] <= read) i++
    const k = i < mid.length - 1 ? clamp((read - mid[i]) / (mid[i + 1] - mid[i])) : 0
    // The camera rests on a beat and travels only between beats.
    const m = calm ? Math.round(k) : ease(clamp((k - .4) / .24)), a = beats[i], b = beats[i + 1] || beats[i]
    const goal = [mix(a.z, b.z, m), mix(a.x, b.x, m), mix(a.y, b.y, m)]
    cam = cam && !calm ? cam.map((c, j) => mix(c, goal[j], .2)) : goal
    busy = goal.some((g, j) => Math.abs(g - cam[j]) > .0006)
    if (!busy) cam = goal
    const s = cam[0] / Z, scale = busy ? ` scale(${s.toFixed(4)})` : ''
    rest(busy ? 0 : s)
    if (web) {
      // Keep the window filled: the focus never shows what is outside the screen.
      const v = device.parentElement, w = base[0] * s, h = base[1] * s
      const x = Math.min(0, Math.max(v.clientWidth - w, v.clientWidth / 2 - cam[1] * w)), y = Math.min(0, Math.max(v.clientHeight - h, v.clientHeight / 2 - cam[2] * h))
      snap(device, device, (dx, dy) => `translate(${x + dx}px,${y + dy}px)${scale}`)
    } else {
      const y = (.5 - cam[2]) * base[1] * s
      snap(device, screen, (dx, dy) => `translate(-50%,-50%) translate(${dx}px,${y + dy}px)${scale}`)
    }

    const on = m >= .5 ? i + 1 : i
    beats.forEach((q, j) => {
      const own = (read - mid[j]) / q.el.offsetHeight, next = j === i + 1 && m > 0
      q.el.classList.toggle('on', j === on)
      q.cap?.classList.toggle('on', j === on)
      q.sc.style.visibility = j === i || next ? 'visible' : 'hidden'
      // On touch screens the change always finishes by itself: a finger often stops half way and would leave two screens mixed.
      const shown = j === i ? 1 : !next ? 0 : touch ? +(m >= .5) : m
      q.sc.classList.toggle('swap', touch && next)
      // A new screen slides over the old one, like in the app; another state of the same screen just appears.
      q.sc.style.transform = q.push && shown < 1 ? `translateX(${((1 - shown) * 100).toFixed(2)}%)` : ''
      q.sc.style.opacity = q.push ? 1 : shown
      if (j !== i && !next) return
      q.sc.classList.toggle('done', !!q.tap && own >= q.at)
      q.draw?.(calm ? 1 : ease(clamp((own + .3) / .42)))
      if (q.long) { const p = q.sc.firstChild; p.style.transform = `translateY(${px(-(calm ? 0 : clamp((own + .33) / .66)) * Math.max(0, p.offsetHeight - screen.offsetHeight))}px)` }
    })
    if (guest) {
      const g = beats.findIndex(b => b.guest), go = (read - mid[g]) / beats[g].el.offsetHeight, up = ease(clamp((go - .02) / .14))
      snap(guest, $('.app', guest), (dx, dy) => `translate(${dx}px,${(1 - up) * 1.3 * guest.offsetHeight + dy}px)`)
      guest.style.visibility = $('.sc', guest).style.visibility = up ? 'visible' : 'hidden'
      $('.sc', guest).classList.toggle('done', go > .24)
    }
    const q = beats[on], own = (read - mid[on]) / q.el.offsetHeight - q.at
    if (q.tap && !calm) {
      const near = ease(clamp((own + .3) / .24))
      finger.style.left = mix(q.tap[0] / W + (web ? .2 : .3), q.tap[0] / W, near) * 100 + '%'
      finger.style.top = `calc(${mix(q.tap[1] + (web ? 160 : 190), q.tap[1], near) / W} * var(--sw))`
      finger.style.opacity = Math.min(clamp((own + .3) / .1), clamp((.12 - own) / .06))
      const now = own > -.03 && own < .12
      if (now !== hit) finger.classList.toggle('hit', hit = now)
    } else finger.style.opacity = 0
    if (busy) requestAnimationFrame(frame)
  }
  const wake = () => { if (!busy) { busy = true; requestAnimationFrame(frame) } }
  const size = () => { rest(0); base = [device.offsetWidth, device.offsetHeight]; screen.style.setProperty('--sw', screen.offsetWidth + 'px'); wake() }
  addEventListener('scroll', wake, { passive: true })
  addEventListener('resize', size)
  addEventListener('load', size)
  size()
})

// The row of phones first stands still with a whole phone in view, then moves sideways with the scroll; the long screen scrolls when its phone is in the middle.
if ($('.tour')) {
  const tour = $('.tour'), track = $('.track', tour)
  track.querySelectorAll('.glass').forEach(g => g.insertAdjacentHTML('beforeend', BAR))
  const move = () => {
    const r = tour.getBoundingClientRect()
    if (r.bottom < 0 || r.top > viewH) return
    track.style.transform = `translateX(${px(-clamp((-r.top / (r.height - viewH) - .14) / .78) * (track.offsetWidth - innerWidth))}px)`
    track.querySelectorAll('.app').forEach(app => {
      const p = app.firstElementChild, b = app.getBoundingClientRect(), k = clamp(1 - (b.left + b.width / 2) / innerWidth)
      p.style.transform = `translateY(${px(-ease(clamp((k - .15) / .55)) * Math.max(0, p.offsetHeight - app.offsetHeight))}px)`
    })
  }
  if (!calm) { addEventListener('scroll', () => requestAnimationFrame(move), { passive: true }); addEventListener('resize', move); addEventListener('load', move); move() }
}

// Deadlift: scrolling lifts the bar, lockout brings the record.
if ($('.lift')) {
  const lift = $('.lift'), ctx = $('#lift').getContext('2d'), N = 32, frames = []
  let drawn = -1
  function draw() {
    const box = lift.getBoundingClientRect()
    const k = calm ? 1 : Math.min(1, Math.max(0, -box.top / (box.height - viewH) / 0.72))
    const f = Math.round(k * (N - 1))
    lift.classList.toggle('up', k >= 0.97)
    if (f === drawn || !frames[f]?.complete || !frames[f].naturalWidth) return
    drawn = f
    ctx.clearRect(0, 0, 900, 975)
    ctx.drawImage(frames[f], 0, 0)
  }
  new IntersectionObserver(([e], o) => {
    if (!e.isIntersecting) return
    o.disconnect()
    for (let i = 0; i < N; i++) {
      frames[i] = new Image()
      frames[i].onload = draw
      frames[i].src = `media/lift/${String(i).padStart(2, '0')}.webp`
    }
  }, { rootMargin: '150% 0px' }).observe(lift)
  addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true })
  addEventListener('resize', draw)
}

if ($('#film')) {
  const film = $('#film'), video = $('video', film)
  document.querySelectorAll('[data-film]').forEach(b => { b.onclick = () => { film.showModal(); video.play().catch(() => {}) } })
  film.onclose = () => video.pause()
  film.onclick = e => { if (e.target === film) film.close() }
}
