package expo.modules.pdfrender

import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.util.UUID

// Renders PDF pages to PNG files in the app cache so on-device OCR can read them (spec 034). Android only.
// Error codes: PDF_PASSWORD (encrypted), PDF_INVALID (not a readable PDF), PDF_PAGE (page out of range).
// Every ParcelFileDescriptor, renderer and page is closed in finally blocks.
class PdfRenderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("PdfRender")

    AsyncFunction("pageCount") { uri: String ->
      open(uri) { renderer -> renderer.pageCount }
    }

    // Renders one page (0-based) at about 2x, longest side capped at maxSide. Returns { uri, width, height }.
    AsyncFunction("renderPage") { uri: String, index: Int, maxSide: Int ->
      val context = appContext.reactContext ?: throw CodedException("No React context")
      open(uri) { renderer ->
        if (index < 0 || index >= renderer.pageCount) throw CodedException("PDF_PAGE", "This page does not exist.", null)
        val page = renderer.openPage(index)
        try {
          val scale = minOf(2f, maxSide.toFloat() / maxOf(page.width, page.height).coerceAtLeast(1))
          val width = (page.width * scale).toInt().coerceAtLeast(1)
          val height = (page.height * scale).toInt().coerceAtLeast(1)
          val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
          try {
            bitmap.eraseColor(Color.WHITE) // PDF pages are transparent; OCR needs dark text on white.
            page.render(bitmap, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
            val dir = File(context.cacheDir, "pdf-render").apply { mkdirs() }
            val out = File(dir, "page-${UUID.randomUUID()}.png")
            FileOutputStream(out).use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
            mapOf("uri" to Uri.fromFile(out).toString(), "width" to width, "height" to height)
          } finally { bitmap.recycle() }
        } finally { page.close() }
      }
    }
  }

  private fun <T> open(uri: String, block: (PdfRenderer) -> T): T {
    val context = appContext.reactContext ?: throw CodedException("No React context")
    val descriptor: ParcelFileDescriptor = try {
      val parsed = Uri.parse(uri)
      if (parsed.scheme == "file" || parsed.scheme == null) ParcelFileDescriptor.open(File(parsed.path ?: uri), ParcelFileDescriptor.MODE_READ_ONLY)
      else context.contentResolver.openFileDescriptor(parsed, "r") ?: throw CodedException("PDF_INVALID", "This file could not be opened.", null)
    } catch (e: CodedException) { throw e } catch (e: Exception) {
      throw CodedException("PDF_INVALID", "This file could not be opened.", e)
    }
    try {
      val renderer = try { PdfRenderer(descriptor) } catch (e: SecurityException) {
        throw CodedException("PDF_PASSWORD", "This PDF is password protected.", e)
      } catch (e: Exception) {
        throw CodedException("PDF_INVALID", "This file is not a readable PDF.", e)
      }
      try { return block(renderer) } finally { renderer.close() }
    } finally {
      try { descriptor.close() } catch (_: Exception) {}
    }
  }
}
