// Renders several /healthz HTML variants to /tmp for visual review.
import { writeFileSync, mkdirSync } from 'node:fs'
import * as healthz from '../dist/index'

const outDir = '/tmp/claude-node-healthz'
mkdirSync(outDir, { recursive: true })

const wait = (ms: number, fail?: string) => () =>
  new Promise<void>((resolve, reject) =>
    setTimeout(() => (fail ? reject(new Error(fail)) : resolve()), ms),
  )

type Checks = NonNullable<
  NonNullable<Parameters<typeof healthz.check>[0]>['checks']
>
type Check = Checks[number]

const scenarios: Array<{
  name: string
  checks: Check[]
  timeout?: number
}> = [
  {
    name: '1-happy',
    checks: [
      { id: 'PostgreSQL', required: true, fn: wait(32) },
      { id: 'Redis', fn: wait(10) },
    ],
  },
  {
    name: '2-required-failed',
    checks: [
      {
        id: 'PostgreSQL',
        required: true,
        fn: wait(45, 'connection refused: ECONNREFUSED 10.0.0.4:5432'),
      },
      { id: 'Redis', fn: wait(8) },
    ],
  },
  {
    name: '3-timeout',
    checks: [
      { id: 'PostgreSQL', required: true, fn: wait(500) },
      { id: 'Redis', fn: wait(5) },
    ],
    timeout: 50,
  },
  {
    name: '4-many-checks',
    checks: [
      { id: 'PostgreSQL (primary)', required: true, fn: wait(28) },
      { id: 'PostgreSQL (replica)', required: true, fn: wait(64) },
      { id: 'Redis', fn: wait(6) },
      { id: 'Kafka', required: true, fn: wait(120) },
      { id: 'S3 Object Storage', fn: wait(210) },
      { id: 'Elasticsearch', fn: wait(340) },
      { id: 'Mailgun API', fn: wait(180) },
      { id: 'Stripe API', required: true, fn: wait(95) },
      { id: 'Internal Auth Service', required: true, fn: wait(42) },
      { id: 'Feature Flags', fn: wait(18) },
    ],
  },
  {
    name: '5-mixed-disaster',
    checks: [
      {
        id: 'PostgreSQL',
        required: true,
        fn: wait(60, 'FATAL: too many connections for role "app" (max=100)'),
      },
      { id: 'Redis', required: true, fn: wait(800) },
      { id: 'Kafka', required: true, fn: wait(420) },
      { id: 'S3', fn: wait(950) },
      {
        id: 'Stripe',
        fn: wait(30, 'rate_limited: too many requests, retry-after 12s'),
      },
      { id: 'Feature Flags', fn: wait(8) },
    ],
    timeout: 600,
  },
  {
    name: '7-degraded',
    checks: [
      { id: 'PostgreSQL', required: true, fn: wait(32) },
      { id: 'Redis', required: true, fn: wait(10) },
      {
        id: 'Mailgun API',
        maskOutput: false,
        fn: wait(
          45,
          'connect ECONNREFUSED 10.0.4.17:5432\n    at TCPConnectWrap.afterConnect [as oncomplete] (node:net:1605:16)',
        ),
      },
      { id: 'Feature Flags', fn: wait(12, 'flag service 503') },
    ],
  },
  {
    name: '6-long-names',
    checks: [
      {
        id: 'PostgreSQL Primary Cluster (us-east-1, write replica leader)',
        required: true,
        fn: wait(72),
      },
      {
        id: 'kafka-broker-prod-eu-central-1-az-c-very-long-identifier',
        fn: wait(
          110,
          'Broker handshake failed: SASL/SCRAM-SHA-512 authentication error — invalid credentials or expired token; check vault path /prod/kafka/credentials',
        ),
      },
      { id: 'Redis', fn: wait(8) },
    ],
  },
]

const refused = (address: string) =>
  Object.assign(new Error(`connect ECONNREFUSED ${address}`), {
    code: 'ECONNREFUSED',
    errno: -61,
    syscall: 'connect',
  })

scenarios.push({
  name: '8-readme',
  checks: [
    {
      id: 'postgres',
      required: true,
      maskOutput: false,
      fn: async () => {
        await new Promise((resolve) => setTimeout(resolve, 31))
        throw refused('10.0.0.12:5432')
      },
    },
    { id: 'redis', required: true, fn: wait(5) },
    { id: 'pubsub', fn: wait(102) },
    {
      id: 'payments-gateway',
      fn: wait(600, 'upstream 502'),
      latencyLevents: [100, 500],
    },
  ],
})

const run = async () => {
  for (const s of scenarios) {
    const result = await healthz.check({
      appName: 'orders-api',
      envName: 'production',
      buildVer: '4f2a9c1',
      checks: s.checks,
      timeout: s.timeout,
    })
    const html = healthz.html(result)
    const path = `${outDir}/${s.name}.html`
    writeFileSync(path, html)
    console.log(`${s.name}\t${result.status}\t${path}`)
  }
}

run().catch((e) => {
  console.error(e)
  process.exit(1)
})
