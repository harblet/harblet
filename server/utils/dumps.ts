import { createReadStream } from 'node:fs'
import { pipeline } from 'node:stream'
import type { Readable } from 'node:stream'
import { createGunzip } from 'node:zlib'

export type Dump = { path: string, format: 'custom' | 'tar' | 'sql', gzip: boolean }

const ownership = /^(?:ALTER .* OWNER TO |GRANT |REVOKE |ALTER DEFAULT PRIVILEGES |SET SESSION AUTHORIZATION ).*;\r?$/
const copy = /^COPY .* FROM stdin;\r?$/

function invalidFile(message: string) {
  return createError({ statusCode: 400, message, data: { errors: [{ name: 'file', message }] } })
}

function open(path: string, gzip: boolean): Readable {
  const file = createReadStream(path)
  return gzip ? pipeline(file, createGunzip(), () => {}) : file
}

async function readStart(path: string, gzip: boolean) {
  let start = Buffer.alloc(0)
  for await (const chunk of open(path, gzip)) {
    start = Buffer.concat([start, chunk])
    if (start.length >= 64 * 1024) {
      break
    }
  }
  return start
}

export async function detectDump(path: string): Promise<Dump> {
  let start = await readStart(path, false)
  const gzip = start[0] === 0x1F && start[1] === 0x8B
  if (gzip) {
    start = await readStart(path, true).catch(() => Buffer.alloc(0))
  }

  const text = start.toString('latin1')
  if (text.startsWith('PGDMP')) {
    return { path, format: 'custom', gzip }
  }
  if (text.startsWith('toc.dat\0')) {
    return { path, format: 'tar', gzip }
  }
  if (/^-- PostgreSQL database cluster dump\r?$/m.test(text)) {
    throw invalidFile('This file holds a whole PostgreSQL server. Dump only the database, with pg_dump instead of pg_dumpall.')
  }
  if (!/^-- PostgreSQL database dump\r?$/m.test(text)) {
    throw invalidFile('This file isn\'t a PostgreSQL dump. Choose a file made with pg_dump.')
  }
  if (/^\\connect /m.test(text)) {
    throw invalidFile('This file creates its own database. Dump it again without --create.')
  }
  return { path, format: 'sql', gzip }
}

function openQuote(line: string, quote: string) {
  const opening = /--|'|"|\$(?:[a-z_]\w*)?\$/gi
  while (true) {
    if (quote) {
      const end = line.indexOf(quote, opening.lastIndex)
      if (end === -1) {
        return quote
      }
      opening.lastIndex = end + quote.length
    }
    const match = opening.exec(line)
    if (!match || match[0] === '--') {
      return ''
    }
    quote = match[0]
  }
}

async function* withoutOwnership(source: AsyncIterable<Buffer>) {
  let rest = Buffer.alloc(0)
  let copying = false
  let complete = false
  let quote = ''

  for await (const chunk of source) {
    const data = Buffer.concat([rest, chunk])
    const output: Buffer[] = []
    let position = 0
    while (true) {
      if (copying) {
        const end = data.indexOf('\n\\.', position)
        const next = end === -1 ? Math.max(position, data.length - 2) : end + 1
        output.push(data.subarray(position, next))
        position = next
        if (end === -1) {
          break
        }
        copying = false
      }
      const end = data.indexOf('\n', position)
      if (end === -1) {
        break
      }
      const line = data.toString('latin1', position, end)
      if (!quote && ownership.test(line)) {
        position = end
      } else if (!quote && copy.test(line)) {
        copying = true
      } else {
        complete ||= !quote && line.trimEnd() === '-- PostgreSQL database dump complete'
        quote = openQuote(line, quote)
      }
      const next = copying ? end : end + 1
      output.push(data.subarray(position, next))
      position = next
    }
    rest = data.subarray(position)
    yield Buffer.concat(output)
  }

  if (!complete) {
    throw new Error('The file is incomplete, because the line pg_dump writes at the end is missing. Dump the database again.')
  }
  yield Buffer.concat([rest, Buffer.from('\n\\echo complete\n')])
}

async function* withMarker(source: AsyncIterable<Buffer>) {
  let end = Buffer.alloc(0)
  for await (const chunk of source) {
    end = Buffer.concat([end, chunk]).subarray(-1024)
    yield chunk
  }
  if (!end.equals(Buffer.alloc(1024))) {
    throw new Error('The file is incomplete, because the end of the tar file is missing. Dump the database again.')
  }
  for (let i = 0; i < 16; i++) {
    yield Buffer.alloc(64 * 1024)
  }
  yield Buffer.from('complete')
}

export function openDump({ path, format, gzip }: Dump): Readable {
  const file = open(path, gzip)
  switch (format) {
    case 'custom':
      return file
    case 'tar':
      return pipeline(file, withMarker, () => {})
    case 'sql':
      return pipeline(file, withoutOwnership, () => {})
  }
}
