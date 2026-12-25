# Slide Writer

Write and draw on blank slides, or on the pages of a PDF, in the browser, then export them as a PDF. It is a static
page: no server, no account, no build step, and nothing you write leaves your computer.

## What it does

- Pen (pressure-sensitive with a stylus), pencil with paper grain (tilt the stylus to shade),
  highlighter, eraser, text and a red or green laser pointer. Tap a tool again for its thickness
  and for solid, dashed or dotted lines.
- Ten shapes: line, arrow, curved arrow, two triangles, rectangle, square, ellipse, circle and
  diamond. Or draw one with the pen and hold still before lifting: it turns into a clean shape.
- Pictures: paste one, or insert it from a file or the photo library.
- Aerodynamics figures: NACA 4- and 5-digit airfoils or your own coordinate file, pressure
  distributions, lift curves, drag polars, forces, streamlines, wings and downwash, cylinder flow,
  boundary layers, control volumes, shocks, expansion fans, nozzles and charts. Set the airfoil,
  angle or Mach number and the figure is computed from the governing relations (`js/aero.js`; the
  picker says which theory each one uses). On the slide, **Change values** opens sliders that recompute the figure in place;
  where the theory has no answer, such as a detached shock, the figure says so. A figure is a group of ordinary marks; **Ungroup** takes it apart.
- Playgrounds: experiments for class that fill a slide. A **low-speed wind tunnel** (contraction, manometer, airfoil) a
  **supersonic wind tunnel** (start-up, second throat, swallowed shock), a **shock tube** (x–t diagram,
  reflection),
  a **finite wing** (aspect ratio, taper, wake, induced drag), a
  **boundary layer** (transition, trips, separation) and a **panel method** (drag an airfoil into shape, see its Cp).
  For a graduate course in data-driven methods: **SVD and DMD** of a cylinder wake (rank, noise, aliasing, forecast; the
  wake in `js/wake.js` was computed for this app) and a **small PINN** that trains on the slide (`js/learn.js`). Move the sliders or press **Start up**.
  **Tutorial** walks through the idea step by step. **Ask the class** puts a question, takes their guess and then shows the
  answer. **Compare** keeps case A in gray while you change case B. **Tap to explain** gives the equation with its numbers
  at any point, and can keep it on the slide. Write over them, and export what you see.
  Each states its model on the slide. `#lowspeed`, `#supersonic`, `#shocktube`, `#finitewing`, `#boundarylayer`, `#panelmethod`, `#wake` or `#pinn` after the address opens one directly.
- Equations: type LaTeX, or pick from a list for aerodynamics (conservation laws, thin airfoil theory, finite wings,
  boundary layers, isentropic flow, shocks). They stay sharp at any size and in the PDF. Tap **Edit** on a selected one
  to change it. `align`, `\bm`, `\mathcal`, `\overline` and most of amsmath work; packages and `\ref` do not.
- Select marks by drawing a loop around them, then move, resize, turn, recolor, duplicate, copy,
  cut or delete them.
- Two quick taps with a stylus switch to the eraser and back.
- Write on your own slides: **Open** a PDF, such as a Beamer deck, and its pages become slides. Add empty
  slides between them for derivations. The export lays your writing over the original pages, so their text
  stays sharp and searchable. If no page was removed, moved or repeated, links and the outline stay too.
- As many slides as you need, on blank, ruled or grid paper.
- Export all slides, or one, as a vector PDF. Pages of a protected PDF go in as pictures.
- Several named boards, such as one per lecture: **Boards** opens, duplicates and deletes them. They are saved
  on the device as you write, and stay there. **Save copy** downloads the open board, with its PDF, as a file
  that **Open** can read on any computer.
- Works without a network after the first visit.

## Shortcuts

| Key | Action | Key | Action |
| --- | --- | --- | --- |
| P | Pen | U | Shapes |
| B | Pencil | L | Line |
| H | Highlighter | A | Arrow |
| E | Eraser | R | Rectangle |
| T | Text | O | Ellipse |
| V | Select | G | Triangle |
| K | Laser pointer | I | Insert a picture |
| F | Full screen | N | New slide |
| M | Aerodynamics figures | Q | Equation |
| Page Up | Previous slide | Page Down | Next slide |

Ctrl (or Cmd) with Z, Shift+Z, C, X, V, D, A and S also work. Hold Shift while drawing for
squares, circles and 45° lines.

## On an iPad

Open the page in Safari, then **Share > Add to Home Screen**. It opens without the browser's bars,
and Safari does not clear its saved board after a week without visits, as it may for a page
opened in a tab. Write with the Apple Pencil: once it touches the slide, fingers and palms no longer
draw. **Export PDF** and **Save copy** open the share sheet, where you can pick Files or AirDrop.

The home-screen app and the browser each keep their own boards. To move one, use **Save copy** and **Open**.

## New versions

After any change, raise the `?v=` numbers in `index.html` and `V` in `sw.js` together, to the same number, and list new
files in `sw.js`. Devices keep the version they have until they are online; they then fetch the new one whole and offer
to reload, or use it at the next start.

## Publish

In the repository's **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.
For a private repository this needs a paid GitHub plan, and the published page is public either way.

## Credits

The idea, that of the playgrounds, and the shape recognition (`js/ink-shapes.js`, MIT License) come from Sabit Ekin's
[ml-to-genai](https://github.com/sabit-ekin/ml-to-genai) course site. PDF pages are shown by Mozilla's pdf.js and
exported with pdf-lib; equations are set by MathJax. All three are in `vendor/` and loaded only when they are needed. See `THIRD-PARTY.md`.
