package expo.modules.readerkeys

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Lets the reader turn pages with the hardware volume keys. While capture is on, volume key
 * presses are consumed (the volume does not change) and sent to JS as `onVolumeKey` events.
 */
class ReaderKeysModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ReaderKeys")

    Events("onVolumeKey")

    OnCreate {
      ReaderKeysState.emitter = { direction ->
        sendEvent("onVolumeKey", mapOf("direction" to direction))
      }
    }

    OnDestroy {
      ReaderKeysState.emitter = null
      ReaderKeysState.capturing = false
    }

    Function("setCapturing") { enabled: Boolean ->
      ReaderKeysState.capturing = enabled
    }
  }
}

internal object ReaderKeysState {
  @Volatile var capturing: Boolean = false
  @Volatile var emitter: ((String) -> Unit)? = null
}
