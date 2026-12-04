const express = require('express')
const { Pool } = require('pg')
const Redis = require('ioredis')
const healthz = require('node-healthz')

const list = (name, fallback) => (process.env[name] ?? fallback).split(',').filter(Boolean)
const optional = list('OPTIONAL', 'db-replica,payments-api')
const unmasked = list('UNMASK', '')

const pool = (url) => {
  const pool = new Pool({ connectionString: url, max: 2 })
  // Without a listener, an idle client dropped by the server crashes the process.
  pool.on('error', () => {})
  return pool
}
const primary = pool(process.env.DATABASE_URL ?? 'postgres://demo:demo@localhost:45432/demo')
const replica = pool(process.env.REPLICA_URL ?? 'postgres://demo:demo@localhost:45433/demo')
const redis = new Redis(process.env.REDIS_URL ?? 'redis://localhost:46379', {
  commandTimeout: 15_000,
})
redis.on('error', () => {})
const payments = process.env.PAYMENTS_URL ?? 'http://localhost:47080'

const check = (id, fn) => ({
  id,
  fn,
  required: !optional.includes(id),
  maskOutput: !unmasked.includes(id),
})

const app = express()
app.use(
  healthz.express({
    path: '/healthz',
    appName: process.env.APP_NAME ?? 'orders-api',
    envName: 'local',
    checks: [
      check('db-primary', () => primary.query('SELECT version()')),
      check('db-replica', async () => {
        const { rows } = await replica.query(
          'SELECT pg_is_in_recovery() AS standby, now() - pg_last_xact_replay_timestamp() AS lag',
        )
        if (!rows[0].standby) throw new Error('Not a standby')
        return rows[0]
      }),
      check('redis', () => redis.ping()),
      check('payments-api', async () => {
        const res = await fetch(`${payments}/health`)
        if (!res.ok) throw new Error(`Payments API responded ${res.status}`)
        return res.json()
      }),
    ],
  }),
)

const port = Number(process.env.PORT ?? 3010)
app.listen(port, () => console.log(`http://localhost:${port}/healthz`))
