/**
 * A warning in presenter view when the dev server goes away. In Holi the server lives
 * only while the deck's tab is open, so a presenter view popped out into the browser
 * loses it when that tab closes. Vite reconnects by itself once the server is back,
 * and the warning goes with it. Never shown in the stage view or the deck tab.
 */

type Router = { currentRoute: { value: { path: string } } }

const TEXT = 'Holi-fanen med decket er lukket — åbn den igen'

export function setupServerBanner(router: Router) {
  const hot = import.meta.hot
  if (!hot || document.getElementById('syv-server-banner')) return
  const banner = document.createElement('div')
  banner.id = 'syv-server-banner'
  banner.className = 'syv-editor-message bg-main rounded-md shadow-xl'
  banner.dataset.tone = 'error'
  banner.setAttribute('role', 'alert')
  // The message style sets display: flex, which `hidden` would not override.
  const show = (on: boolean) => { banner.style.display = on ? '' : 'none' }
  show(false)
  const icon = document.createElement('div')
  icon.className = 'i-carbon:warning-alt syv-editor-message-icon'
  banner.append(icon, TEXT)
  document.body.append(banner)
  hot.on('vite:ws:disconnect', () => show(router.currentRoute.value.path.startsWith('/presenter')))
  hot.on('vite:ws:connect', () => show(false))
}
