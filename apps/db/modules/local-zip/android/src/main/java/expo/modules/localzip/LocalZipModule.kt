package expo.modules.localzip

import android.content.Intent
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.nio.charset.Charset
import java.util.zip.ZipEntry
import java.util.zip.ZipException
import java.util.zip.ZipFile
import java.util.zip.ZipInputStream

class LocalZipModule : Module() {
  private val ioScope = CoroutineScope(Dispatchers.IO)

  override fun definition() = ModuleDefinition {
    Name("LocalZip")

    AsyncFunction("takePersistablePermission") { uriString: String ->
      persistReadPermission(uriString)
      true
    }

    AsyncFunction("indexArchive") { uriString: String, coverOutPath: String, promise: expo.modules.kotlin.Promise ->
      ioScope.launch {
        try {
          val result = indexArchiveInternal(uriString, coverOutPath)
          promise.resolve(result)
        } catch (t: Throwable) {
          promise.reject("LOCAL_ZIP_INDEX_ERROR", t.message ?: "Failed to index archive", t)
        }
      }
    }

    AsyncFunction("extractEntries") { uriString: String, targets: List<Map<String, String>>, promise: expo.modules.kotlin.Promise ->
      ioScope.launch {
        try {
          val result = extractEntriesInternal(uriString, targets)
          promise.resolve(result)
        } catch (t: Throwable) {
          promise.reject("LOCAL_ZIP_EXTRACT_ERROR", t.message ?: "Failed to extract archive entries", t)
        }
      }
    }
  }

  private fun isImageEntry(name: String): Boolean {
    if (name.startsWith("__MACOSX/")) return false
    val segments = name.split('/')
    if (segments.any { it.startsWith(".") }) return false
    val lower = name.lowercase()
    return lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg") ||
      lower.endsWith(".png") ||
      lower.endsWith(".webp") ||
      lower.endsWith(".gif") ||
      lower.endsWith(".avif")
  }

  private fun naturalCompare(a: String, b: String): Int {
    var i = 0
    var j = 0
    while (i < a.length && j < b.length) {
      val ca = a[i]
      val cb = b[j]
      if (ca.isDigit() && cb.isDigit()) {
        var na = 0L
        while (i < a.length && a[i].isDigit()) {
          na = na * 10 + (a[i] - '0')
          i++
        }
        var nb = 0L
        while (j < b.length && b[j].isDigit()) {
          nb = nb * 10 + (b[j] - '0')
          j++
        }
        if (na != nb) return na.compareTo(nb)
      } else {
        val la = ca.lowercaseChar()
        val lb = cb.lowercaseChar()
        if (la != lb) return la.compareTo(lb)
        i++
        j++
      }
    }
    return a.length.compareTo(b.length)
  }

  private fun persistReadPermission(uriString: String) {
    val context = appContext.reactContext ?: return
    val uri = Uri.parse(uriString)
    if (uri.scheme == "content") {
      try {
        context.contentResolver.takePersistableUriPermission(
          uri,
          Intent.FLAG_GRANT_READ_URI_PERMISSION
        )
      } catch (_: Throwable) {
        // Provider may not support persistable grants; ignore safely.
      }
    }
  }

  private fun resolveFilePath(uriString: String): File? {
    val uri = Uri.parse(uriString)
    if (uri.scheme == null || uri.scheme == "file") {
      val path = uri.path ?: return null
      val file = File(path)
      if (file.exists()) return file
    }
    return null
  }

  private fun writeStreamToFile(input: java.io.InputStream, outFile: File) {
    outFile.parentFile?.mkdirs()
    FileOutputStream(outFile).use { out ->
      val buffer = ByteArray(16 * 1024)
      while (true) {
        val read = input.read(buffer)
        if (read <= 0) break
        out.write(buffer, 0, read)
      }
    }
  }

  /**
   * Zip entry names are decoded as UTF-8 by default. Archives made by many
   * Windows tools store names in a legacy code page (e.g. CP949/Shift_JIS/GBK),
   * which makes UTF-8 decoding throw "malformed input". In that case we retry
   * with Cp437, which decodes any byte sequence. Both indexArchive and
   * extractEntries use this same order, so a given archive always resolves to
   * the same charset and entry paths from indexArchive can be looked up again.
   */
  private val charsetCandidates: List<Charset> = listOf(Charsets.UTF_8, Charset.forName("Cp437"))

  private fun isCharsetFailure(t: Throwable): Boolean {
    var cur: Throwable? = t
    while (cur != null) {
      if (cur is ZipException || cur is IllegalArgumentException) return true
      cur = cur.cause
    }
    return false
  }

  private fun <T> withCharsetFallback(block: (Charset) -> T): T {
    var lastError: Throwable? = null
    for ((index, charset) in charsetCandidates.withIndex()) {
      try {
        return block(charset)
      } catch (t: Throwable) {
        if (index == charsetCandidates.lastIndex || !isCharsetFailure(t)) throw t
        lastError = t
      }
    }
    throw lastError ?: IllegalStateException("Unable to read archive")
  }

  private fun indexArchiveInternal(uriString: String, coverOutPath: String): Map<String, Any> {
    persistReadPermission(uriString)
    val directFile = resolveFilePath(uriString)

    if (directFile != null) {
      return withCharsetFallback { charset ->
        val imagePaths = mutableListOf<String>()
        ZipFile(directFile, charset).use { zip ->
          val enumEntries = zip.entries()
          while (enumEntries.hasMoreElements()) {
            val entry = enumEntries.nextElement()
            if (!entry.isDirectory && isImageEntry(entry.name)) {
              imagePaths.add(entry.name)
            }
          }
          imagePaths.sortWith { a, b -> naturalCompare(a, b) }
          var coverExtracted = false
          if (imagePaths.isNotEmpty() && coverOutPath.isNotEmpty()) {
            val firstEntry = zip.getEntry(imagePaths[0])
            if (firstEntry != null) {
              zip.getInputStream(firstEntry).use { input ->
                writeStreamToFile(input, File(Uri.parse(coverOutPath).path ?: coverOutPath))
              }
              coverExtracted = true
            }
          }
          mapOf(
            "entries" to imagePaths,
            "coverExtracted" to coverExtracted,
            "charset" to charset.name()
          )
        }
      }
    }

    val context = appContext.reactContext ?: throw IllegalStateException("React context unavailable")
    val uri = Uri.parse(uriString)

    return withCharsetFallback { charset ->
      val imagePaths = mutableListOf<String>()
      context.contentResolver.openInputStream(uri)?.use { raw ->
        ZipInputStream(BufferedInputStream(raw, 32 * 1024), charset).use { zis ->
          var entry: ZipEntry? = zis.nextEntry
          while (entry != null) {
            if (!entry.isDirectory && isImageEntry(entry.name)) {
              imagePaths.add(entry.name)
            }
            zis.closeEntry()
            entry = zis.nextEntry
          }
        }
      } ?: throw IllegalStateException("Unable to open archive URI")

      imagePaths.sortWith { a, b -> naturalCompare(a, b) }
      var coverExtracted = false
      if (imagePaths.isNotEmpty() && coverOutPath.isNotEmpty()) {
        val coverName = imagePaths[0]
        val outFile = File(Uri.parse(coverOutPath).path ?: coverOutPath)
        context.contentResolver.openInputStream(uri)?.use { raw ->
          ZipInputStream(BufferedInputStream(raw, 32 * 1024), charset).use { zis ->
            var entry: ZipEntry? = zis.nextEntry
            while (entry != null) {
              if (!entry.isDirectory && entry.name == coverName) {
                writeStreamToFile(zis, outFile)
                coverExtracted = true
                break
              }
              zis.closeEntry()
              entry = zis.nextEntry
            }
          }
        }
      }

      mapOf(
        "entries" to imagePaths,
        "coverExtracted" to coverExtracted,
        "charset" to charset.name()
      )
    }
  }

  private fun extractEntriesInternal(
    uriString: String,
    targets: List<Map<String, String>>
  ): Map<String, String> {
    if (targets.isEmpty()) return emptyMap()
    val targetMap = HashMap<String, File>(targets.size)
    for (t in targets) {
      val name = t["archivePath"] ?: continue
      val outPath = t["outPath"] ?: continue
      targetMap[name] = File(Uri.parse(outPath).path ?: outPath)
    }

    val directFile = resolveFilePath(uriString)

    if (directFile != null) {
      return withCharsetFallback { charset ->
        val extracted = HashMap<String, String>(targets.size)
        ZipFile(directFile, charset).use { zip ->
          // Touch the full entry table first so a malformed name fails here
          // (triggering the fallback) rather than silently missing lookups.
          val enumEntries = zip.entries()
          while (enumEntries.hasMoreElements()) enumEntries.nextElement()
          for ((archivePath, outFile) in targetMap) {
            val entry = zip.getEntry(archivePath) ?: continue
            zip.getInputStream(entry).use { input ->
              writeStreamToFile(input, outFile)
            }
            extracted[archivePath] = Uri.fromFile(outFile).toString()
          }
        }
        extracted
      }
    }

    val context = appContext.reactContext ?: throw IllegalStateException("React context unavailable")
    val uri = Uri.parse(uriString)

    return withCharsetFallback { charset ->
      val extracted = HashMap<String, String>(targets.size)
      context.contentResolver.openInputStream(uri)?.use { raw ->
        ZipInputStream(BufferedInputStream(raw, 32 * 1024), charset).use { zis ->
          var entry: ZipEntry? = zis.nextEntry
          while (entry != null && extracted.size < targetMap.size) {
            val outFile = targetMap[entry.name]
            if (!entry.isDirectory && outFile != null) {
              writeStreamToFile(zis, outFile)
              extracted[entry.name] = Uri.fromFile(outFile).toString()
            }
            zis.closeEntry()
            entry = zis.nextEntry
          }
        }
      } ?: throw IllegalStateException("Unable to open archive URI")
      extracted
    }
  }
}
