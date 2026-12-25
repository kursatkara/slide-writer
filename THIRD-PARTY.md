# Third-party code

`js/ink-shapes.js` recognizes and makes shapes, and `ribbon()` in `js/app.js` outlines pencil lines.
Both come from
[sabit-ekin/ml-to-genai](https://github.com/sabit-ekin/ml-to-genai), whose code
is under the MIT License:

Copyright (c) Sabit Ekin

Permission is hereby granted, free of charge, to any person obtaining a
copy of this software and associated documentation files (the "Software"),
to deal in the Software without restriction, including without limitation
the rights to use, copy, modify, merge, publish, distribute, sublicense,
and/or sell copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
DEALINGS IN THE SOFTWARE.

## In `vendor/`, unchanged except for the file names

- [pdf.js](https://github.com/mozilla/pdf.js) 4.10.38, legacy build (`pdf.min.js`, `pdf.worker.min.js`), Apache License 2.0:
  see `vendor/pdfjs-LICENSE.txt`. Its fonts in `vendor/standard_fonts` have their own licenses there.
- [pdf-lib](https://github.com/Hopding/pdf-lib) 1.17.1 (`pdf-lib.min.js`), MIT License: see `vendor/pdf-lib-LICENSE.txt`.
- [MathJax](https://github.com/mathjax/MathJax) 3.2.2, `tex-svg-full` (`mathjax.js`), Apache License 2.0: see `vendor/mathjax-LICENSE.txt`.
