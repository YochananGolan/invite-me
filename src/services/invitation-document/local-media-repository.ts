import type { InvitationMedia } from '@/domain/invitation-media'
import { MediaError } from '@/domain/invitation-media'

export interface LocalMedia extends InvitationMedia {
  blob: Blob
}
const DATABASE = 'meet-m-invitation-media'
const STORE = 'files'

async function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' })
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new MediaError('storage'))
  })
}
export const localMediaRepository = {
  async delete(id: string): Promise<void> {
    const db = await database()
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE, 'readwrite')
        transaction.objectStore(STORE).delete(id)
        transaction.oncomplete = () => resolve()
        transaction.onerror = transaction.onabort = () => reject(new MediaError('storage'))
      })
    } finally {
      db.close()
    }
  },
  async put(asset: LocalMedia): Promise<void> {
    const db = await database()
    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(STORE, 'readwrite')
        transaction.objectStore(STORE).put(asset)
        transaction.oncomplete = () => resolve()
        transaction.onerror = transaction.onabort = () => reject(new MediaError('storage'))
      })
    } finally {
      db.close()
    }
  },
  async get(id: string): Promise<LocalMedia | null> {
    const db = await database()
    try {
      return await new Promise((resolve, reject) => {
        const request = db.transaction(STORE).objectStore(STORE).get(id)
        request.onsuccess = () => resolve((request.result as LocalMedia | undefined) ?? null)
        request.onerror = () => reject(new MediaError('storage'))
      })
    } finally {
      db.close()
    }
  },
}
