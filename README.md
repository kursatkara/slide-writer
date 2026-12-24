# Slide Writer

Write and draw on blank slides in the browser, then export them as a PDF. It is a static
page: no server, no account, no build step, and nothing you write leaves your computer.

## What it does

- Pen (pressure-sensitive with a stylus), highlighter, eraser, text and laser pointer.
- Lines, arrows, rectangles, ellipses and triangles. Or draw one with the pen and hold still
  before lifting: it turns into a clean shape.
- Select, move, resize, rotate, recolor, copy, undo and redo.
- As many slides as you need, on blank, ruled or grid paper.
- Export all slides, or one, as a vector PDF.
- The board is saved in the browser as you write. **Save copy** downloads it as a file that
  **Open** can read on any computer.

## Shortcuts

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| P | Pen | L | Line |
| H | Highlighter | A | Arrow |
| E | Eraser | R | Rectangle |
| T | Text | O | Ellipse |
| V | Select | G | Triangle |
| K | Laser pointer | N | New slide |
| F | Full screen | Page Up / Page Down | Previous / next slide |

Ctrl (or Cmd) with Z, Shift+Z, C, X, V, D, A and S also work. Hold Shift while drawing for
squares, circles and 45° lines.

## On an iPad

Open the page in Safari, then **Share > Add to Home Screen**. It opens without the browser's bars,
and Safari does not clear its saved board after a week without visits, as it may for a page
opened in a tab. Write with the Apple Pencil: once it touches the slide, fingers and palms no longer
draw. **Export PDF** and **Save copy** open the share sheet, where you can pick Files or AirDrop.

## Publish

In the repository's **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
For a private repository this needs a paid GitHub plan, and the published page is public either way.

## Credits

The idea and the shape recognition (`js/ink-shapes.js`, MIT License) come from Sabit Ekin's
[ml-to-genai](https://github.com/sabit-ekin/ml-to-genai) course site. See `THIRD-PARTY.md`.
