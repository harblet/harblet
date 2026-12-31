import { createWriteStream } from 'node:fs'
import { rm, statfs, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { v7 as uuidv7 } from 'uuid'

type Upload = { id: string, serviceId: string, name: string, size: number, received: number, path: string, expiry: NodeJS.Timeout }

const uploads = new Map<string, Upload>()

// k3s stops containers when less than 5% of the disk is free.
const reserve = import.meta.dev ? 0 : 0.1

export async function createUpload(serviceId: string, name: string, size: number) {
  const disk = await statfs(tmpdir())
  const expected = [...uploads.values()].reduce((total, upload) => total + upload.size - upload.received, size)
  if (disk.bavail * disk.bsize - expected < disk.blocks * disk.bsize * reserve) {
    throw createError({ statusCode: 409, message: 'The server Harblet runs on doesn\'t have enough free disk space for this file.' })
  }
  const id = uuidv7()
  const path = join(tmpdir(), `harblet-upload-${id}`)
  await writeFile(path, '')
  uploads.set(id, { id, serviceId, name, size, received: 0, path, expiry: setTimeout(() => deleteUpload(id), 60 * 60_000) })
  return id
}

export function findUpload(id: string) {
  const upload = uploads.get(id)
  if (!upload) {
    throw createError({ statusCode: 404, message: 'The upload is gone. Upload the file again.' })
  }
  return upload
}

export async function writeUpload(upload: Upload, offset: number, length: number, body: Readable) {
  if (offset > upload.received || !(offset + length <= upload.size)) {
    throw createError({ statusCode: 400, message: 'This part doesn\'t fit the file. Upload the file again.' })
  }
  upload.expiry.refresh()
  await pipeline(body, createWriteStream(upload.path, { flags: 'r+', start: offset }))
  upload.received = Math.max(upload.received, offset + length)
}

export function takeUpload(upload: Upload) {
  clearTimeout(upload.expiry)
  uploads.delete(upload.id)
}

export async function deleteUpload(id: string) {
  const upload = uploads.get(id)
  if (upload) {
    takeUpload(upload)
    await rm(upload.path, { force: true })
  }
}
