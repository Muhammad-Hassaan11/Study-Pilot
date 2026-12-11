package expo.modules.cutout

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Rect
import android.net.Uri
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream

// Wardrobe background removal (spec mobile/025, background.md). Runs on the phone with ML Kit Subject Segmentation.
// Returns { ok, uri, coverage }. ok=false means "use the crop fallback"; it never throws for a bad photo.
class CutoutModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("Cutout")

    AsyncFunction("removeBackground") { uri: String, background: String, size: Int, promise: Promise ->
      val fail = { reason: String -> promise.resolve(mapOf("ok" to false, "uri" to uri, "coverage" to 0.0, "reason" to reason)) }
      val source = try { decode(uri) } catch (e: Exception) { null }
      if (source == null) { fail("decode"); return@AsyncFunction }
      val options = SubjectSegmenterOptions.Builder().enableForegroundBitmap().build()
      val segmenter = SubjectSegmentation.getClient(options)
      segmenter.process(InputImage.fromBitmap(source, 0))
        .addOnSuccessListener { result ->
          try {
            val fg = result.foregroundBitmap
            if (fg == null) { fail("empty"); return@addOnSuccessListener }
            val box = opaqueBounds(fg)
            val coverage = if (box == null) 0.0 else countOpaque(fg).toDouble() / (fg.width.toDouble() * fg.height)
            // Mask check: too small or too big means the cut-out is not trustworthy.
            if (box == null || coverage < 0.04 || coverage > 0.92) { fail("coverage"); return@addOnSuccessListener }
            val out = compose(fg, box, parseColor(background), size.coerceIn(256, 2048))
            val file = File(appContext.reactContext!!.cacheDir, "cutout-${System.currentTimeMillis()}.jpg")
            FileOutputStream(file).use { out.compress(Bitmap.CompressFormat.JPEG, 88, it) }
            promise.resolve(mapOf("ok" to true, "uri" to Uri.fromFile(file).toString(), "coverage" to coverage, "reason" to ""))
          } catch (e: Exception) { fail("compose") } finally { segmenter.close() }
        }
        .addOnFailureListener { segmenter.close(); fail("model") }
    }
  }

  private fun decode(uri: String): Bitmap? {
    val path = Uri.parse(uri).path ?: return null
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, bounds)
    var sample = 1
    while (bounds.outWidth / sample > 1600 || bounds.outHeight / sample > 1600) sample *= 2
    return BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = sample })
  }

  private fun opaqueBounds(b: Bitmap): Rect? {
    var l = b.width; var t = b.height; var r = -1; var btm = -1
    val row = IntArray(b.width)
    for (y in 0 until b.height) {
      b.getPixels(row, 0, b.width, 0, y, b.width, 1)
      for (x in 0 until b.width) if (Color.alpha(row[x]) > 40) { if (x < l) l = x; if (x > r) r = x; if (y < t) t = y; if (y > btm) btm = y }
    }
    return if (r < 0) null else Rect(l, t, r + 1, btm + 1)
  }

  private fun countOpaque(b: Bitmap): Int {
    var n = 0
    val row = IntArray(b.width)
    for (y in 0 until b.height) { b.getPixels(row, 0, b.width, 0, y, b.width, 1); for (p in row) if (Color.alpha(p) > 40) n++ }
    return n
  }

  // The garment fills about 82% of a square card in the neutral colour.
  private fun compose(fg: Bitmap, box: Rect, bg: Int, size: Int): Bitmap {
    val out = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(out)
    canvas.drawColor(bg)
    val scale = 0.82f * size / maxOf(box.width(), box.height())
    val w = (box.width() * scale).toInt(); val h = (box.height() * scale).toInt()
    val dst = Rect((size - w) / 2, (size - h) / 2, (size - w) / 2 + w, (size - h) / 2 + h)
    canvas.drawBitmap(fg, box, dst, Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG))
    return out
  }

  private fun parseColor(hex: String): Int = try { Color.parseColor(hex) } catch (e: Exception) { Color.rgb(244, 244, 246) }
}
