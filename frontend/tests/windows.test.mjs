import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'

test('Windows • módulos não disputam o mesmo import sem extensão', () => {
  const files = readdirSync(new URL('../src/', import.meta.url)).filter(name => /\.tsx?$/.test(name))
  const stems = files.map(name => name.replace(/\.tsx?$/, '').toLowerCase())
  assert.equal(new Set(stems).size, files.length)
})
