import test, { describe } from 'node:test'
import { equal, ok } from 'node:assert'
import { libVersion } from './version'

describe('version', () => {
  test('libVersion is a non-empty string', () => {
    ok(typeof libVersion === 'string')
    ok(libVersion.length > 0)
  })
  test('libVersion matches our own package.json under ts-node', () => {
    equal(libVersion, require('../package.json').version)
  })
})
