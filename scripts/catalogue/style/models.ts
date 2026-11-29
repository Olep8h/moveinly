// The image-and-text models of the style measurement (B6), pinned by name and revision: the same
// ones go to production. Every vector comes out with length 1, so a dot product is a cosine.
// See docs/superpowers/specs/2026-11-27-product-style-tags-design.md.
import {
  AutoProcessor,
  AutoTokenizer,
  CLIPTextModelWithProjection,
  CLIPVisionModelWithProjection,
  RawImage,
  SiglipTextModel,
  SiglipVisionModel,
  env,
} from '@huggingface/transformers'
import type { Tensor } from '@huggingface/transformers'

env.cacheDir = '.cache/b6/models'

export interface Variant {
  id: 'clip-fp32' | 'clip-q8' | 'siglip-fp32' | 'siglip-q8'
  family: 'clip' | 'siglip'
  model: string
  revision: string
  dtype: 'fp32' | 'q8'
}

const CLIP = {
  family: 'clip',
  model: 'Xenova/clip-vit-base-patch32',
  revision: '6b7c523703ae26e39be4b03774966f8571c7f523',
} as const
const SIGLIP = {
  family: 'siglip',
  model: 'Xenova/siglip-base-patch16-224',
  revision: '4649052661e53c7000355844105f8a1792088239',
} as const

export const VARIANTS: readonly Variant[] = [
  { id: 'clip-fp32', ...CLIP, dtype: 'fp32' },
  { id: 'clip-q8', ...CLIP, dtype: 'q8' },
  { id: 'siglip-fp32', ...SIGLIP, dtype: 'fp32' },
  { id: 'siglip-q8', ...SIGLIP, dtype: 'q8' },
]

export interface Embedder {
  images: (paths: string[]) => Promise<Float32Array[]>
  texts: (texts: string[]) => Promise<Float32Array[]>
}

/** Rows of a [n, d] tensor, each scaled to length 1. */
function unitRows(tensor: Tensor): Float32Array[] {
  const [rows, size] = tensor.dims
  const data = tensor.data as Float32Array
  return Array.from({ length: rows }, (_, row) => {
    const vector = data.slice(row * size, (row + 1) * size)
    const length = Math.hypot(...vector) || 1
    return vector.map((value) => value / length)
  })
}

export async function loadVariant(variant: Variant): Promise<Embedder> {
  const options = { revision: variant.revision, dtype: variant.dtype }
  const processor = await AutoProcessor.from_pretrained(variant.model, {
    revision: variant.revision,
  })
  const tokenizer = await AutoTokenizer.from_pretrained(variant.model, {
    revision: variant.revision,
  })
  const clip = variant.family === 'clip'
  const vision = clip
    ? await CLIPVisionModelWithProjection.from_pretrained(
        variant.model,
        options,
      )
    : await SiglipVisionModel.from_pretrained(variant.model, options)
  const text = clip
    ? await CLIPTextModelWithProjection.from_pretrained(variant.model, options)
    : await SiglipTextModel.from_pretrained(variant.model, options)
  return {
    async images(paths) {
      const pictures = await Promise.all(
        paths.map((path) => RawImage.read(path)),
      )
      const inputs = await processor(pictures)
      const output = (await vision(inputs)) as Record<string, Tensor>
      return unitRows(clip ? output.image_embeds : output.pooler_output)
    },
    async texts(texts) {
      // SigLIP was trained on texts padded to its full length.
      const inputs = tokenizer(texts, {
        padding: clip ? true : 'max_length',
        truncation: true,
      })
      const output = (await text(inputs)) as Record<string, Tensor>
      return unitRows(clip ? output.text_embeds : output.pooler_output)
    },
  }
}

export const cosine = (a: Float32Array, b: Float32Array): number =>
  a.reduce((sum, value, index) => sum + value * b[index], 0)
