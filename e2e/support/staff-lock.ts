import { mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { RUNTIME_DIR } from './constants.mjs'

const LOCKS_DIR = join(RUNTIME_DIR, 'locks')
const HC_META_LOCK = join(LOCKS_DIR, 'hc-meta')
const HC_WRITER_LOCK = join(LOCKS_DIR, 'hc-writer')
const EXCLUSIVE_SUBROLES_LOCK = join(LOCKS_DIR, 'exclusive-subroles')
const READER_PREFIX = 'hc-reader-'

const STALE_LOCK_MS = 90_000
const ACQUIRE_TIMEOUT_MS = 75_000
const POLL_INTERVAL_MS = 50

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function isStale(targetPath: string): Promise<boolean> {
  try {
    const info = await stat(targetPath)
    return Date.now() - info.mtimeMs > STALE_LOCK_MS
  } catch {
    return false
  }
}

async function acquireDirMutex(lockDir: string, label: string): Promise<void> {
  await mkdir(LOCKS_DIR, { recursive: true })
  const deadline = Date.now() + ACQUIRE_TIMEOUT_MS

  while (Date.now() < deadline) {
    try {
      await mkdir(lockDir)
      return
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (code !== 'EEXIST') {
        throw err
      }
      if (await isStale(lockDir)) {
        await rm(lockDir, { recursive: true, force: true })
        continue
      }
      await sleep(POLL_INTERVAL_MS)
    }
  }

  throw new Error(`Timeout aguardando lock "${label}" após ${ACQUIRE_TIMEOUT_MS}ms`)
}

async function releaseDirMutex(lockDir: string): Promise<void> {
  await rm(lockDir, { recursive: true, force: true })
}

async function listActiveReaders(): Promise<string[]> {
  await mkdir(LOCKS_DIR, { recursive: true })
  const entries = await readdir(LOCKS_DIR)
  const active: string[] = []
  for (const entry of entries) {
    if (!entry.startsWith(READER_PREFIX)) {
      continue
    }
    const fullPath = join(LOCKS_DIR, entry)
    if (await isStale(fullPath)) {
      await rm(fullPath, { force: true })
      continue
    }
    active.push(fullPath)
  }
  return active
}

/**
 * Lock compartilhado de leitura para testes que dependem de `headCoach` estar
 * com o subpapel `head_coach`. Permite execução paralela entre leitores e
 * aguarda apenas enquanto houver transferência de Head Coach ativa.
 *
 * Invariante anti-deadlock: sempre adquirir o lock de HeadCoach ANTES de
 * `withExclusiveSubroleLock`.
 */
export async function withHeadCoachRead<T>(fn: () => Promise<T>): Promise<T> {
  const readerFile = join(
    LOCKS_DIR,
    `${READER_PREFIX}${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  )
  const deadline = Date.now() + ACQUIRE_TIMEOUT_MS

  while (Date.now() < deadline) {
    await acquireDirMutex(HC_META_LOCK, 'hc-meta')
    try {
      let writerExists = false
      try {
        await stat(HC_WRITER_LOCK)
        writerExists = true
      } catch {
        writerExists = false
      }

      if (writerExists && (await isStale(HC_WRITER_LOCK))) {
        await rm(HC_WRITER_LOCK, { force: true })
        writerExists = false
      }

      if (!writerExists) {
        await writeFile(readerFile, String(process.pid))
        break
      }
    } finally {
      await releaseDirMutex(HC_META_LOCK)
    }

    if (Date.now() >= deadline) {
      throw new Error(`Timeout aguardando transferência de Head Coach após ${ACQUIRE_TIMEOUT_MS}ms`)
    }
    await sleep(POLL_INTERVAL_MS)
  }

  try {
    return await fn()
  } finally {
    await rm(readerFile, { force: true })
  }
}

/**
 * Lock exclusivo de escrita para cenários que transferem o cargo `head_coach`
 * do `headCoach` compartilhado e depois o restauram.
 *
 * Invariante anti-deadlock: sempre adquirir `withHeadCoachTransferLock` ANTES
 * de `withExclusiveSubroleLock`.
 */
export async function withHeadCoachTransferLock<T>(fn: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + ACQUIRE_TIMEOUT_MS

  while (Date.now() < deadline) {
    await acquireDirMutex(HC_META_LOCK, 'hc-meta')
    let claimed = false
    try {
      let writerExists = false
      try {
        await stat(HC_WRITER_LOCK)
        writerExists = true
      } catch {
        writerExists = false
      }

      if (writerExists && (await isStale(HC_WRITER_LOCK))) {
        await rm(HC_WRITER_LOCK, { force: true })
        writerExists = false
      }

      if (!writerExists) {
        await writeFile(HC_WRITER_LOCK, String(process.pid))
        claimed = true
      }
    } finally {
      await releaseDirMutex(HC_META_LOCK)
    }

    if (claimed) {
      break
    }
    if (Date.now() >= deadline) {
      throw new Error(`Timeout aguardando lock de escrita Head Coach após ${ACQUIRE_TIMEOUT_MS}ms`)
    }
    await sleep(POLL_INTERVAL_MS)
  }

  try {
    while (Date.now() < deadline) {
      const activeReaders = await listActiveReaders()
      if (activeReaders.length === 0) {
        break
      }
      await sleep(POLL_INTERVAL_MS)
    }
    const remaining = await listActiveReaders()
    if (remaining.length > 0) {
      throw new Error(`Timeout drenando leitores de Head Coach após ${ACQUIRE_TIMEOUT_MS}ms`)
    }
    return await fn()
  } finally {
    await rm(HC_WRITER_LOCK, { force: true })
  }
}

/**
 * Lock exclusivo para testes que atribuem `coordenador_ofensivo` ou
 * `coordenador_defensivo` (únicos por time no Postgres).
 */
export async function withExclusiveSubroleLock<T>(fn: () => Promise<T>): Promise<T> {
  await acquireDirMutex(EXCLUSIVE_SUBROLES_LOCK, 'exclusive-subroles')
  try {
    return await fn()
  } finally {
    await releaseDirMutex(EXCLUSIVE_SUBROLES_LOCK)
  }
}
