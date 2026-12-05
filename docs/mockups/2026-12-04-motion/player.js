// A small player shared by the motion mockups (not app code). Each mockup gives `build()`, which
// starts its animations with the Web Animations API and returns them; the player replays them,
// changes their speed, loops them with a pause, skips to the end (a click on the stage or a key),
// and under "Reduced motion" starts nothing, so the final state (the page's own CSS) shows at once.
// Only transform and opacity are animated (and SVG strokes drawn on the home page).
// A classic script (not a module), so the files open straight from the folder (file://).
;(() => {
function player({ build, stage, total, hold = 1600 }) {
  const controls = document.querySelector('[data-controls]')
  const time = document.querySelector('[data-time]')
  let running = []
  let rate = 1
  let loop = true
  let reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let timer = 0
  let frame = 0

  function clear() {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    running.forEach((a) => a.cancel())
    running = []
  }
  function tick() {
    const t = Math.min(
      total,
      Math.max(0, ...running.map((a) => Number(a.currentTime) || 0)),
    )
    if (time) time.textContent = `${Math.round(t)} / ${total} ms`
    frame = requestAnimationFrame(tick)
  }
  function play() {
    clear()
    stage.dataset.state = 'playing'
    if (reduced) {
      stage.dataset.state = 'done'
      if (time) time.textContent = 'reduced motion: the final state at once'
      return
    }
    running = build().flat()
    running.forEach((a) => (a.playbackRate = rate))
    tick()
    Promise.all(running.map((a) => a.finished))
      .then(() => {
        stage.dataset.state = 'done'
        if (loop) timer = setTimeout(play, hold / rate)
      })
      .catch(() => undefined)
  }
  function skip() {
    if (stage.dataset.state !== 'playing') return
    running.forEach((a) => a.finish())
  }

  stage.addEventListener('click', skip)
  addEventListener('keydown', (event) => {
    if (event.target.closest?.('[data-controls]')) return
    skip()
  })
  controls.addEventListener('click', (event) => {
    const button = event.target.closest('button')
    if (!button) return
    const { action, value } = button.dataset
    if (action === 'replay') play()
    if (action === 'speed') {
      rate = Number(value)
      running.forEach((a) => (a.playbackRate = rate))
    }
    if (action === 'loop') loop = !loop
    if (action === 'reduced') {
      reduced = !reduced
      play()
    }
    sync()
  })
  function sync() {
    controls.querySelectorAll('[data-action="speed"]').forEach((b) => {
      b.setAttribute('aria-pressed', String(Number(b.dataset.value) === rate))
    })
    controls
      .querySelector('[data-action="loop"]')
      .setAttribute('aria-pressed', String(loop))
    controls
      .querySelector('[data-action="reduced"]')
      .setAttribute('aria-pressed', String(reduced))
  }
  sync()
  play()
  return { play }
}

/** One animation of one element, from `from` to its own final state, `delay` ms after the start. */
function move(element, from, { delay = 0, duration = 200, easing = EASE.enter, to } = {}) {
  const rest = { transform: 'none', opacity: 1, strokeDashoffset: 0 }
  const end = to ?? Object.fromEntries(Object.keys(from).map((key) => [key, rest[key]]))
  return element.animate([from, end], { delay, duration, easing, fill: 'backwards' })
}

/** The app's tokens (`src/styles.css`), and the springs and the reveal proposed in M0. */
const EASE = {
  enter: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  move: 'cubic-bezier(0.4, 0, 0.2, 1)',
  // `land`: a short spring for a thing that lands (furniture, a product), as CSS `linear()`:
  // stiffness 400, damping 28 (mass 1), sampled over 450 ms: one overshoot of 4.6%.
  land: 'linear(0, 0.135 6.7%, 0.397 13.3%, 0.653 20%, 0.846 26.7%, 0.965 33.3%, 1.025 40%, 1.045 46.7%, 1.04 55.6%, 1.02 66.7%, 1.005 77.8%, 0.999 88.9%, 1)',
  // `settle`: a number or a bar reaching its value: stiffness 260, damping 30 (mass 1), sampled over
  // 600 ms: no overshoot, most of the way in the first third.
  settle: 'linear(0, 0.2 8.3%, 0.501 16.7%, 0.727 25%, 0.864 33.3%, 0.938 41.7%, 0.975 50%, 0.991 58.3%, 0.997 66.7%, 1)',
}
const DURATION = { fast: 150, base: 200, slow: 250, reveal: 600, camera: 700 }

window.Mock = { player, move, EASE, DURATION }
})()
