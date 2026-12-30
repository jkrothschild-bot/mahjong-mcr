import { describe, expect, it } from 'vitest'
import { isLocalHost } from './localHost.js'

describe('isLocalHost', () => {
  it.each(['localhost', '127.0.0.1', '[::1]', '192.168.1.20', '10.0.0.5', '172.16.0.2', 'kevin-pc.local'])('treats %s as development', (host) => expect(isLocalHost(host)).toBe(true))
  it.each(['mymahjongguide.pages.dev', 'jkrothschild-bot.github.io', '172.32.0.1', '10.example.com'])('treats %s as public', (host) => expect(isLocalHost(host)).toBe(false))
})
