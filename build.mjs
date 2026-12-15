import {copyFile} from 'node:fs/promises'
await copyFile('node_modules/@vercel/analytics/dist/index.mjs','public/analytics.mjs')
