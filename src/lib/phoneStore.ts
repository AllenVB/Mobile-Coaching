import AsyncStorage from '@react-native-async-storage/async-storage'

import type { KeyValueStore } from '@/lib/offline'

/** The phone's plain key-value storage (localStorage on the web preview), for what is not secret. */
export const phoneStore: KeyValueStore = {
  getItem: (key) => AsyncStorage.getItem(key),
  setItem: (key, value) => AsyncStorage.setItem(key, value),
  removeItem: (key) => AsyncStorage.removeItem(key),
}
