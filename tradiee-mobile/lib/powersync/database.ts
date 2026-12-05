import { PowerSyncDatabase } from '@powersync/react-native'
import { AppSchema } from './schema'

// Constructing PowerSyncDatabase touches the native powersync-sqlite-core
// framework. On iOS physical devices, doing that at JS module-evaluation
// time — before the RN bridge has finished its first render pass — crashes
// with an uncaught native exception the app can never recover from
// (confirmed by bisection, 2026-08-24: stubbing this out was the only thing
// that got the app past login on-device). Lazily constructed on first call
// instead — see app/_layout.tsx, which calls this from inside a useEffect
// so construction always happens after first paint.
let instance: PowerSyncDatabase | undefined

export function getDb(): PowerSyncDatabase {
  if (!instance) {
    instance = new PowerSyncDatabase({
      schema: AppSchema,
      database: {
        dbFilename: 'tradelogix.db',
      },
    })
  }
  return instance
}
