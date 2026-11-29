/**
 * A warning in presenter view when the dev server goes away. In Holi the server lives
 * only while the deck's tab is open, so a presenter view popped out into the browser
 * loses it when that tab closes. Vite reconnects by itself once the server is back,
 * and the warning goes with it. Never shown in the stage view or the deck tab.
 */
import { t } from '../i18n/index.ts'

type Router = { currentRoute: { value: { path: string } } }

export function setupServerBanner(router: Router) {
  const hot = import.meta.hot
  if (!hot || document.getElementById('prezzi-server-banner')) return
  const banner = document.createElement('div')
  banner.id = 'prezzi-server-banner'
  banner.className = 'prezzi-editor-message bg-main rounded-md shadow-xl'
  banner.dataset.tone = 'error'
  banner.setAttribute('role', 'alert')
  // The message style sets display: flex, which `hidden` would not override.
  const show = (on: boolean) => { banner.style.display = on ? '' : 'none' }
  show(false)
  const icon = document.createElement('div')
  icon.className = 'i-carbon:warning-alt prezzi-editor-message-icon'
  banner.append(icon, t.banner.serverGone)
  document.body.append(banner)
  hot.on('vite:ws:disconnect', () => show(router.currentRoute.value.path.startsWith('/presenter')))
  hot.on('vite:ws:connect', () => show(false))
}
