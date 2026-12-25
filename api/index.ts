import { app } from '../server/app.js'

// Vercel passes a standard web Request to these functions.
export const maxDuration = 60
const handler = (req: Request) => app.fetch(req)
export const GET = handler
export const POST = handler
export const OPTIONS = handler
