import { App as Native } from '@capacitor/app'
import '@fontsource-variable/anek-malayalam/standard.css'
import '@fontsource-variable/literata'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { isAndroid } from './lib/nudge'
import './style.css'

if (isAndroid) {
  // "Read two pages" on the nudge opens the book it was showing.
  const openBook = (url?: string) => {
    const id = url?.match(/^thal:\/\/read\/(\d+)$/)?.[1]
    if (id) location.hash = `#/read/${id}`
  }
  void Native.addListener('appUrlOpen', (e) => openBook(e.url))
  void Native.getLaunchUrl().then((e) => openBook(e?.url))
  // The phone's back button closes a sheet, then goes back a screen, then leaves the app.
  void Native.addListener('backButton', ({ canGoBack }) => {
    const sheet = document.querySelector('dialog[open]')
    if (sheet) sheet.dispatchEvent(new Event('cancel', { cancelable: true }))
    else if (canGoBack && location.hash !== '#/' && location.hash !== '') history.back()
    else void Native.minimizeApp()
  })
}
createRoot(document.getElementById('root')!).render(<App />)
