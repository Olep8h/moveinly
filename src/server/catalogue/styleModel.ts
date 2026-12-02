// The version of the style scores (B6, step 3): the model, its revision, the precision, the
// library's version and the prompts' version. The scores and the statistics are kept per this
// string, so changing any part scores the catalogue again instead of mixing two models' numbers.
// The embedder is `loadVariant` of scripts/catalogue/style/models.ts with variant `clip-fp32`.
export const STYLE_MODEL =
  'clip-vit-base-patch32@6b7c523/fp32/transformers-4.3.2/prompts-1'

/** The exact library version the scores were measured with (`@huggingface/transformers`). */
export const STYLE_LIBRARY_VERSION = '4.3.2'
