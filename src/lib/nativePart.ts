import { requireOptionalNativeModule } from 'expo'

/**
 * Loads a module that only works together with a native part, or gives null where this build does not have it (Expo Go,
 * an older development client). The check has to come before the load: Metro reports an error thrown while a module
 * loads as fatal by itself and never passes it on, so a try/catch around the require alone does not save the app.
 */
export function loadWithNativePart<T>(nativeName: string, load: () => T): T | null {
  if (!requireOptionalNativeModule(nativeName)) return null
  try {
    return load()
  } catch {
    return null
  }
}
