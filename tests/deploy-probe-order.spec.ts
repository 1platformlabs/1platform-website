import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

const code = (path: string) =>
  readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => !line.trim().startsWith('#'))
    .join('\n')

test('PROD builds, then probes the new image, and only then stops the live one', () => {
  const workflow = code('.github/workflows/prod.yml')
  const at = ['build', 'probe', 'stop', 'start'].map((action) =>
    workflow.indexOf(`./deploy.sh prod ${action}`),
  )
  expect(at, 'the four steps must all be there').not.toContain(-1)
  expect(at).toEqual([...at].sort((a, b) => a - b))
  // A probe whose failure is swallowed would stop the live container anyway.
  expect(workflow).toMatch(/\.\/deploy\.sh prod probe\s*\n/)
  expect(workflow).toMatch(/set -euo pipefail/)
})

test('the probe runs the image compose builds, publishes nothing and creates no network', () => {
  const image = code('docker-compose.prod.yml').match(/^\s*image:\s*(\S+)/m)?.[1]
  expect(code('deploy.sh')).toContain(`bash deploy/docker/probe-image.sh ${image} `)
  const probe = code('deploy/docker/probe-image.sh')
  expect(probe).toMatch(/docker run -d --rm --name "\$NAME" --memory=/)
  expect(probe).not.toMatch(/\s(-p|--publish)\s|network create|\bdocker (stop|compose)\b/)
  expect(probe).toContain('trap cleanup EXIT')
})
