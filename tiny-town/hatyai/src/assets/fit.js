// A phone told to show "desktop sites" lays every page out 980 px wide and shrinks it to fit: buttons and names come out
// at less than half their size, whatever the page asks for. The town then runs in a frame that is as wide as the phone
// really is, enlarged to fill the window. (This runs first, before the rest of the page is even loaded.)
;(() => {
  const flat = () => innerWidth > innerHeight,
    // how much wider the page is than the phone
    over = () => innerWidth / (flat() ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height))
  if (self !== top || !matchMedia('(pointer: coarse)').matches || over() < (flat() ? 1.04 : 1.2)) return
  window.stop()
  window.framed = true
  const frame = document.createElement('iframe'),
    fit = () => {
      const k = Math.max(1, over())
      Object.assign(frame.style, { width: innerWidth / k + 'px', height: innerHeight / k + 'px', transform: `scale(${k})` })
    }
  document.documentElement.innerHTML = '<head><meta name="theme-color" content="#f1e4cb"><title></title></head><body></body>'
  document.body.style.cssText = 'margin:0;overflow:hidden;touch-action:none;overscroll-behavior:none;background:#f1e4cb'
  frame.style.cssText = 'position:fixed;left:0;top:0;border:0;transform-origin:0 0'
  frame.allow = 'fullscreen; autoplay; clipboard-write; web-share'
  frame.src = location.pathname + (location.search ? location.search + '&' : '?') + 'phone' + location.hash
  fit()
  document.body.append(frame)
  frame.onload = () => {
    fit()
    try {
      document.title = frame.contentDocument.title
    } catch {}
  }
  addEventListener('resize', fit)
})()
