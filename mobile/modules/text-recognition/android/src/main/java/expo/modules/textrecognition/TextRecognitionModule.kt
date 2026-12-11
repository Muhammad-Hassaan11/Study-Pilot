package expo.modules.textrecognition

import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// On-device text recognition (spec 029 REQ-OCR-001), Latin script only. The photo never leaves the phone.
// Returns { text, blocks: [{ text, lines: [{ text, frame: { left, top, width, height } }] }] }.
class TextRecognitionModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TextRecognition")

    AsyncFunction("recognize") { uri: String, promise: Promise ->
      val context = appContext.reactContext
      if (context == null) { promise.reject(CodedException("No React context")); return@AsyncFunction }
      val image = try { InputImage.fromFilePath(context, Uri.parse(uri)) } catch (e: Exception) {
        promise.reject(CodedException("Could not read image", e)); return@AsyncFunction
      }
      val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
      recognizer.process(image)
        .addOnSuccessListener { result ->
          val blocks = result.textBlocks.map { block ->
            mapOf(
              "text" to block.text,
              "lines" to block.lines.map { line ->
                val box = line.boundingBox
                val frame = if (box == null) null else mapOf(
                  "left" to box.left, "top" to box.top, "width" to box.width(), "height" to box.height()
                )
                mapOf("text" to line.text, "frame" to frame)
              }
            )
          }
          recognizer.close()
          promise.resolve(mapOf("text" to result.text, "blocks" to blocks))
        }
        .addOnFailureListener { e ->
          recognizer.close()
          promise.reject(CodedException("Text recognition failed", e))
        }
    }
  }
}
