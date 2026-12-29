import { readFileSync } from 'node:fs'
import { openStore } from '../lib/store.mjs'

const event = JSON.parse(readFileSync(0, 'utf8'))
const store = openStore()
try {
  store.record(event)
} finally {
  store.close()
}
