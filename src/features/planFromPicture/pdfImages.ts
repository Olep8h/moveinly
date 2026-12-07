// Whether every picture of a PDF page was drawn. pdf.js leaves out a picture it cannot decode (an
// unknown or broken JPEG 2000, a JBIG2 scan...) without a word: the page comes out with a hole,
// often exactly where the plan is. The picture's object is then held with null data, under an id
// pdf.js gives every picture: `img_…`, or `<document>_img_…` for one kept for the whole document.
// After the page is drawn, its objects tell which pictures were lost. Pure.

const PICTURE_ID = /(^|_)img_/

/** The ids of pictures pdf.js holds without data, from a page's objects (`page.objs`, `page.commonObjs`). */
export function undecodedImages(
  ...objects: Array<Iterable<readonly unknown[]>>
): string[] {
  const missing: string[] = []
  for (const entries of objects)
    for (const [objId, data] of entries)
      if (typeof objId === 'string' && data == null && PICTURE_ID.test(objId))
        missing.push(objId)
  return missing
}
