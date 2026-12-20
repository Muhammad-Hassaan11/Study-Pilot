# 034 PDF scan for timetable and datesheet import

Students can choose a PDF of a timetable or exam datesheet. It is read on the phone; nothing is saved until they review and confirm, as with photos.

## Requirements
- REQ-PDF-001: Both import screens offer "Choose PDF" next to the photo buttons. Where the `PdfRender` module is missing (web, iOS, older builds) the button is hidden; on Android one quiet line says it needs the latest app version.
- REQ-PDF-002: `modules/pdf-render` (Android, `PdfRenderer`) gives the page count and renders a page to a PNG in the cache at about 2x, longest side capped at 2500 px. Password-protected (`PDF_PASSWORD`) and broken (`PDF_INVALID`) files are refused; every descriptor, renderer and page is closed.
- REQ-PDF-003: At most 5 pages are read; a note says so when there are more. Each page goes through the existing on-device OCR, text is combined in page order (frames shifted per page) and parsed by the same parsers as photos.
- REQ-PDF-004: A PDF is always read on the phone first, even when "Offline photo scan" is off. "Scan with AI" sends page 1 as a JPEG (the server takes one JPEG image); the screen says only page 1 is sent. The server is unchanged.
- REQ-PDF-005: The picked copy is deleted right after rendering; rendered pages are deleted with the import image (cancel, error, leaving, saving).
- REQ-PDF-006: Errors: not a PDF, over 20 MB, password protected, damaged, and "This PDF may be a scan with no text we can read. Try a clearer copy or a photo." (page 1 is kept so "Scan with AI" stays available).
