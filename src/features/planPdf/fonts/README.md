# Fonts of the printed plan

`Inter-Regular.ttf` (400) and `Inter-SemiBold.ttf` (600), cut from `@fontsource-variable/inter` (Inter, SIL Open
Font License 1.1, https://github.com/rsms/inter): Latin with Latin Extended-A, Cyrillic and common signs, without
hinting and layout tables. A PDF needs a TrueType file; the web fonts of the app are variable WOFF2.

Made again with `python3 scripts/plan-pdf/make-fonts.py` (needs `fonttools` and `brotli`). What the app lets
through to them is `DRAWABLE` in `../printable.ts`, and `printable.test.ts` checks it against these files.
