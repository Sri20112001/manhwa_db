package expo.modules.readerkeys

import android.content.Context
import android.view.KeyEvent
import expo.modules.core.interfaces.Package
import expo.modules.core.interfaces.ReactActivityHandler

class ReaderKeysPackage : Package {
  override fun createReactActivityHandlers(activityContext: Context?): List<ReactActivityHandler> {
    return listOf(ReaderKeysActivityHandler())
  }
}

private class ReaderKeysActivityHandler : ReactActivityHandler {
  private fun isVolumeKey(keyCode: Int) =
    keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN

  override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
    if (!ReaderKeysState.capturing || !isVolumeKey(keyCode)) return false
    val emitter = ReaderKeysState.emitter ?: return false
    emitter(if (keyCode == KeyEvent.KEYCODE_VOLUME_UP) "up" else "down")
    return true
  }

  override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean {
    // Swallow the matching key-up so the system volume panel does not appear.
    return ReaderKeysState.capturing && ReaderKeysState.emitter != null && isVolumeKey(keyCode)
  }
}
