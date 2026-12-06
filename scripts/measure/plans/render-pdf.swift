// S0 measurement helper (macOS, PDFKit): renders one page of a PDF to PNG with the page's rotation
// applied, or copies that page alone into a new PDF.
//   swift render-pdf.swift png <in.pdf> <page, 1-based> <long edge px> <out.png>   prints WIDTHxHEIGHT
//   swift render-pdf.swift page <in.pdf> <page, 1-based> <out.pdf>
import AppKit
import PDFKit

func fail(_ message: String) -> Never {
  FileHandle.standardError.write((message + "\n").data(using: .utf8)!)
  exit(1)
}

let args = CommandLine.arguments
guard args.count >= 5, let doc = PDFDocument(url: URL(fileURLWithPath: args[2])),
      let index = Int(args[3]), let page = doc.page(at: index - 1) else { fail("bad arguments") }

if args[1] == "page" {
  let single = PDFDocument()
  single.insert(page, at: 0)
  guard single.write(to: URL(fileURLWithPath: args[4])) else { fail("cannot write \(args[4])") }
  exit(0)
}

guard args[1] == "png", args.count == 6, let longEdge = Double(args[4]) else { fail("bad arguments") }
let box = page.bounds(for: .mediaBox)
let size = page.rotation % 180 != 0 ? CGSize(width: box.height, height: box.width) : box.size
let scale = CGFloat(longEdge) / max(size.width, size.height)
let width = Int((size.width * scale).rounded()), height = Int((size.height * scale).rounded())
guard let ctx = CGContext(data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0,
                          space: CGColorSpace(name: CGColorSpace.sRGB)!,
                          bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { fail("no context") }
ctx.setFillColor(CGColor(red: 1, green: 1, blue: 1, alpha: 1))
ctx.fill(CGRect(x: 0, y: 0, width: width, height: height))
ctx.scaleBy(x: scale, y: scale)
page.draw(with: .mediaBox, to: ctx)
guard let png = NSBitmapImageRep(cgImage: ctx.makeImage()!).representation(using: .png, properties: [:]) else { fail("no png") }
try! png.write(to: URL(fileURLWithPath: args[5]))
print("\(width)x\(height)")
