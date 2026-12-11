# 0020: Grading printed tests from OMR sheets

Status: accepted, December 2026

## Context

The old app graded paper tests from OMR sheets three ways: a CSV upload
(`omr_upload_batches`, `omr_scan_results`), an in-browser OpenCV.js scanner
that found four corner squares, warped the sheet and sampled bubbles, and a
proxy to a Python OMRChecker service. Results belonged to the teacher's test
and were matched to the roster by roll number. Decision 0007 left "reading
filled OMR sheets" for later; paper sets A to D (`class_test_variants`)
already print their own OMR sheet and answer key.

## Decision

- **One order, shared.** `printOrder` and `answerKey` in
  `packages/shared/src/paper-grading.ts` give a set's questions in printed
  order (the set's order, then gathered by section as the layout asks). The
  print and the API both use them, so question 7 on a set B sheet is graded
  against set B's question 7, with shuffled options mapped through.
- **The sheet is geometry.** `omr-geometry.ts` places everything in
  millimetres in a 184 x 252 mm frame (fits A4 and Letter within the OMR
  page's own 10/12 mm margins, whatever the paper's): four solid 6 mm corner
  squares, a 3 mm orientation square beside the top-left one, 8 roll number
  digit columns, set bubbles A to D, 6 x 34 = 204 questions a sheet (longer
  tests print further sheets with a pre-filled sheet-number bubble). The
  print draws from those numbers; the reader samples the same ones. No QR
  code: the test is known from the page the teacher scans on.
- **Sheets for a roster.** The print page can fill in sheets for a class:
  name, roll number (boxes and bubbles, when it is all digits) and set; with
  all sets shown, sets go round A, B, C... in roll number order.
- **Reading in the browser, no library, no service.** Photos, scans and the
  pictures inside scanned PDFs (JPEG, or Flate pixels with PNG predictors;
  CCITT/JBIG2 PDFs are refused with a message) become a grey image. Solid
  compact blobs (moment spread about 1/6 whatever the rotation) are found
  with Otsu's threshold, the four corner ones picked by position and size,
  and a homography maps the frame onto the photo. Each bubble's centre is
  measured against the corner squares (black) and blank paper spots
  (white); the filled threshold comes from the sheet itself, so pencil and
  pen both read. Double marks read as `*`; faint marks, unclear roll numbers
  and sets are flagged for the teacher, who fixes them on the review screen
  before anything is saved. Only the answers leave the browser. The reader is
  tested on sheets drawn in the test (tilted, in perspective, upside down,
  smudged, two sheets).
- **Spreadsheets.** CSV, TSV or XLSX with a roll number column, an optional
  set column, and an answers string or one column per question (letters or
  1 to 4, blanks, several marks). A template is offered.
- **Storage.** `paper_results` holds one row per sheet: the roll number and
  set as read, answers as one character per printed question (A to D, `-`,
  `*`, checked in the table), the grade and a per-subject breakdown like
  `exam_attempts.breakdown`. `student_id` is null until matched.
  `paper_result_settings` holds the class to match in and the marking
  (default: the layout's marks per question, -1 wrong or double, 0 blank).
  Changing either regrades and re-matches every sheet. A matched student has
  one sheet per test; a new one replaces it.
- **Matching.** Roll numbers match exactly, then loosely (case, spaces and
  leading zeros ignored), within the chosen class or the whole school. The
  rest are listed for the teacher to match by hand.
- **Reports.** The class and student reports read `paper_results` beside
  online attempts; a printed test is tagged "Paper", dated by its scheduled
  day (else when it was graded) and always counts (one sheet per student).

## Not done

The old Python OMRChecker bridge (an external service), per-bubble overlays
on the scan, keeping the scan images, and sheets for more than 8-digit or
non-numeric roll numbers (they print with blank bubbles and are matched by
hand). A sheet without a set is graded as set A. Changing the layout's
sections after sheets were printed changes question numbering; regrade only
after printing is settled.
