import AsyncStorage from '@react-native-async-storage/async-storage'

import type { KeyValueStore } from '@/lib/offline'
import type { CacheStore } from '@/lib/queryCache'

/** The phone's plain key-value storage (localStorage on the web preview), for what is not secret. */
export const phoneStore: KeyValueStore = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
}

/** The same storage for the answers kept between openings (`queryCache.ts`). */
export const answerStore: CacheStore = {
  getAllKeys: () => AsyncStorage.getAllKeys(),
  getMany: async (keys) => (keys.length > 0 ? AsyncStorage.multiGet(keys) : []),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeMany: (keys) => AsyncStorage.multiRemove(keys),
}
