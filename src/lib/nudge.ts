// The scroll nudge. A web page cannot see other apps, so this works only in the Android app.
import { Capacitor, registerPlugin } from '@capacitor/core'

export type NudgeStatus = { usage: boolean; overlay: boolean; running: boolean }
export interface NudgePlugin {
  status(): Promise<NudgeStatus>
  askUsage(): Promise<void>
  askOverlay(): Promise<void>
  start(o: { packages: string[]; title: string; line: string; read: number; color: string }): Promise<void>
  stop(): Promise<void>
}
export const Nudge = registerPlugin<NudgePlugin>('Nudge')
export const isAndroid = Capacitor.getPlatform() === 'android'

export const WATCHED = [
  { id: 'com.instagram.android', name: 'Instagram' },
  { id: 'com.google.android.youtube', name: 'YouTube' },
  { id: 'com.facebook.katana', name: 'Facebook' },
  { id: 'com.snapchat.android', name: 'Snapchat' },
]
