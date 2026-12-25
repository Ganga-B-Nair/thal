import { handle } from 'hono/vercel'
import { app } from '../server/app.js'

export const maxDuration = 60
export const GET = handle(app)
export const POST = handle(app)
export const OPTIONS = handle(app)
