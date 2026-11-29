# B6 style measurement

Labelled: 200 of 200; "cannot tell" 18; counted 182. Pictures failed: 0, not decoded: 0.
A hit: the model's two best styles contain one of the owner's styles. "lower" is the Wilson lower bound at 80 %; the tier follows it (≥ 75 % style ⅓; 50-75 % style 0.15; < 50 % style 0). The label threshold is checked by two-fold cross-validation.
The hit rate also rewards matching the owner's own leaning (minimal and Scandinavian lead the labels), so it is read against the baselines below. AUC says how well a style's score tells the products of that style from the rest (0.5: no signal; 1: perfect); it is what a sort by taste needs, whatever the leaning.

## Baselines

- Two styles at random: 36.5 % expected.
- The same two styles for every product (scandinavian + minimal, the labels' own leaning): 72 % (lower 67.5 %; 131/182).
- The same, the pair chosen on one half and checked on the other: 70.9 % (lower 66.4 %; 129/182).

## clip-fp32, no per-style normalisation (each product centred only)

- Model: Xenova/clip-vit-base-patch32 @ 6b7c523, fp32; 26 ms per picture.
- **Owner's style among the two best: 76.9 % (lower 72.7 %; 140/182)** → tier: style 0.15, palette 0.425, materials 0.425.
- **Mean AUC 0.713** over the styles with 10 or more answers: scandinavian 0.60 (56); japandi 0.64 (29); minimal 0.72 (105); mid-century 0.74 (30); industrial 0.78 (32); boho 0.77 (11); classic 0.74 (14).
- By photo type: packshot 78 % (lower 73.7 %; 138/177); interior 33.3 % (lower 10.6 %; 1/3); stain swatch 50 % (lower 16.4 %; 1/2).
- By kind group: rugs 57.9 % (lower 43.3 %; 11/19); storage 87.5 % (lower 76.4 %; 21/24); chairs 78.3 % (lower 65.6 %; 18/23); tables 87.5 % (lower 76.4 %; 21/24); sofas 66.7 % (lower 53.6 %; 16/24); other 87 % (lower 75.5 %; 20/23); lighting 64 % (lower 51.2 %; 16/25); beds 85 % (lower 72.2 %; 17/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## clip-fp32, statistics per catalogue

- Model: Xenova/clip-vit-base-patch32 @ 6b7c523, fp32; 26 ms per picture.
- **Owner's style among the two best: 59.3 % (lower 54.6 %; 108/182)** → tier: style 0.15, palette 0.425, materials 0.425.
- **Mean AUC 0.713** over the styles with 10 or more answers: scandinavian 0.60 (56); japandi 0.63 (29); minimal 0.72 (105); mid-century 0.74 (30); industrial 0.78 (32); boho 0.78 (11); classic 0.74 (14).
- By photo type: packshot 61 % (lower 56.2 %; 108/177); interior 0 % (lower 0 %; 0/3); stain swatch 0 % (lower 0 %; 0/2).
- By kind group: rugs 63.2 % (lower 48.5 %; 12/19); storage 70.8 % (lower 57.9 %; 17/24); chairs 56.5 % (lower 43.3 %; 13/23); tables 79.2 % (lower 66.9 %; 19/24); sofas 29.2 % (lower 18.9 %; 7/24); other 60.9 % (lower 47.5 %; 14/23); lighting 76 % (lower 63.7 %; 19/25); beds 35 % (lower 22.9 %; 7/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## clip-fp32, statistics per kind group

- Model: Xenova/clip-vit-base-patch32 @ 6b7c523, fp32; 26 ms per picture.
- **Owner's style among the two best: 58.2 % (lower 53.5 %; 106/182)** → tier: style 0.15, palette 0.425, materials 0.425.
- **Mean AUC 0.706** over the styles with 10 or more answers: scandinavian 0.60 (56); japandi 0.70 (29); minimal 0.69 (105); mid-century 0.74 (30); industrial 0.86 (32); boho 0.70 (11); classic 0.66 (14).
- By photo type: packshot 59.9 % (lower 55.1 %; 106/177); interior 0 % (lower 0 %; 0/3); stain swatch 0 % (lower 0 %; 0/2).
- By kind group: rugs 42.1 % (lower 28.8 %; 8/19); storage 66.7 % (lower 53.6 %; 16/24); chairs 56.5 % (lower 43.3 %; 13/23); tables 83.3 % (lower 71.5 %; 20/24); sofas 33.3 % (lower 22.4 %; 8/24); other 56.5 % (lower 43.3 %; 13/23); lighting 72 % (lower 59.4 %; 18/25); beds 50 % (lower 36.2 %; 10/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## clip-q8, no per-style normalisation (each product centred only)

- Model: Xenova/clip-vit-base-patch32 @ 6b7c523, q8; 13 ms per picture.
- **Owner's style among the two best: 67.6 % (lower 63 %; 123/182)** → tier: style 0.15, palette 0.425, materials 0.425.
- **Mean AUC 0.613** over the styles with 10 or more answers: scandinavian 0.59 (56); japandi 0.57 (29); minimal 0.64 (105); mid-century 0.63 (30); industrial 0.65 (32); boho 0.59 (11); classic 0.62 (14).
- By photo type: packshot 68.4 % (lower 63.7 %; 121/177); interior 0 % (lower 0 %; 0/3); stain swatch 100 % (lower 54.9 %; 2/2).
- By kind group: rugs 47.4 % (lower 33.5 %; 9/19); storage 83.3 % (lower 71.5 %; 20/24); chairs 69.6 % (lower 56.3 %; 16/23); tables 79.2 % (lower 66.9 %; 19/24); sofas 33.3 % (lower 22.4 %; 8/24); other 82.6 % (lower 70.4 %; 19/23); lighting 68 % (lower 55.3 %; 17/25); beds 75 % (lower 61 %; 15/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## clip-q8, statistics per catalogue

- Model: Xenova/clip-vit-base-patch32 @ 6b7c523, q8; 13 ms per picture.
- **Owner's style among the two best: 49.5 % (lower 44.7 %; 90/182)** → tier: style 0.00, palette 0.500, materials 0.500.
- **Mean AUC 0.611** over the styles with 10 or more answers: scandinavian 0.59 (56); japandi 0.57 (29); minimal 0.64 (105); mid-century 0.63 (30); industrial 0.65 (32); boho 0.59 (11); classic 0.61 (14).
- By photo type: packshot 49.7 % (lower 44.9 %; 88/177); interior 33.3 % (lower 10.6 %; 1/3); stain swatch 50 % (lower 16.4 %; 1/2).
- By kind group: rugs 47.4 % (lower 33.5 %; 9/19); storage 75 % (lower 62.3 %; 18/24); chairs 26.1 % (lower 16.2 %; 6/23); tables 41.7 % (lower 29.7 %; 10/24); sofas 25 % (lower 15.5 %; 6/24); other 73.9 % (lower 60.9 %; 17/23); lighting 48 % (lower 35.7 %; 12/25); beds 60 % (lower 45.7 %; 12/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## clip-q8, statistics per kind group

- Model: Xenova/clip-vit-base-patch32 @ 6b7c523, q8; 13 ms per picture.
- **Owner's style among the two best: 54.9 % (lower 50.2 %; 100/182)** → tier: style 0.15, palette 0.425, materials 0.425.
- **Mean AUC 0.623** over the styles with 10 or more answers: scandinavian 0.57 (56); japandi 0.51 (29); minimal 0.64 (105); mid-century 0.67 (30); industrial 0.79 (32); boho 0.61 (11); classic 0.57 (14).
- By photo type: packshot 55.4 % (lower 50.6 %; 98/177); interior 0 % (lower 0 %; 0/3); stain swatch 100 % (lower 54.9 %; 2/2).
- By kind group: rugs 47.4 % (lower 33.5 %; 9/19); storage 75 % (lower 62.3 %; 18/24); chairs 43.5 % (lower 31.1 %; 10/23); tables 70.8 % (lower 57.9 %; 17/24); sofas 25 % (lower 15.5 %; 6/24); other 52.2 % (lower 39.1 %; 12/23); lighting 64 % (lower 51.2 %; 16/25); beds 60 % (lower 45.7 %; 12/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## siglip-fp32, no per-style normalisation (each product centred only)

- Model: Xenova/siglip-base-patch16-224 @ 4649052, fp32; 91 ms per picture.
- **Owner's style among the two best: 56 % (lower 51.3 %; 102/182)** → tier: style 0.15, palette 0.425, materials 0.425.
- **Mean AUC 0.629** over the styles with 10 or more answers: scandinavian 0.49 (56); japandi 0.40 (29); minimal 0.67 (105); mid-century 0.71 (30); industrial 0.79 (32); boho 0.71 (11); classic 0.63 (14).
- By photo type: packshot 55.9 % (lower 51.1 %; 99/177); interior 66.7 % (lower 32.1 %; 2/3); stain swatch 50 % (lower 16.4 %; 1/2).
- By kind group: rugs 68.4 % (lower 53.8 %; 13/19); storage 83.3 % (lower 71.5 %; 20/24); chairs 56.5 % (lower 43.3 %; 13/23); tables 58.3 % (lower 45.3 %; 14/24); sofas 25 % (lower 15.5 %; 6/24); other 60.9 % (lower 47.5 %; 14/23); lighting 60 % (lower 47.2 %; 15/25); beds 35 % (lower 22.9 %; 7/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## siglip-fp32, statistics per catalogue

- Model: Xenova/siglip-base-patch16-224 @ 4649052, fp32; 91 ms per picture.
- **Owner's style among the two best: 51.6 % (lower 46.9 %; 94/182)** → tier: style 0.00, palette 0.500, materials 0.500.
- **Mean AUC 0.631** over the styles with 10 or more answers: scandinavian 0.48 (56); japandi 0.40 (29); minimal 0.66 (105); mid-century 0.73 (30); industrial 0.78 (32); boho 0.72 (11); classic 0.65 (14).
- By photo type: packshot 51.4 % (lower 46.6 %; 91/177); interior 66.7 % (lower 32.1 %; 2/3); stain swatch 50 % (lower 16.4 %; 1/2).
- By kind group: rugs 63.2 % (lower 48.5 %; 12/19); storage 62.5 % (lower 49.4 %; 15/24); chairs 56.5 % (lower 43.3 %; 13/23); tables 58.3 % (lower 45.3 %; 14/24); sofas 37.5 % (lower 26 %; 9/24); other 47.8 % (lower 35.1 %; 11/23); lighting 64 % (lower 51.2 %; 16/25); beds 20 % (lower 11 %; 4/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## siglip-fp32, statistics per kind group

- Model: Xenova/siglip-base-patch16-224 @ 4649052, fp32; 91 ms per picture.
- **Owner's style among the two best: 50.5 % (lower 45.8 %; 92/182)** → tier: style 0.00, palette 0.500, materials 0.500.
- **Mean AUC 0.638** over the styles with 10 or more answers: scandinavian 0.46 (56); japandi 0.39 (29); minimal 0.68 (105); mid-century 0.73 (30); industrial 0.81 (32); boho 0.74 (11); classic 0.66 (14).
- By photo type: packshot 50.3 % (lower 45.5 %; 89/177); interior 66.7 % (lower 32.1 %; 2/3); stain swatch 50 % (lower 16.4 %; 1/2).
- By kind group: rugs 63.2 % (lower 48.5 %; 12/19); storage 50 % (lower 37.3 %; 12/24); chairs 56.5 % (lower 43.3 %; 13/23); tables 62.5 % (lower 49.4 %; 15/24); sofas 41.7 % (lower 29.7 %; 10/24); other 34.8 % (lower 23.5 %; 8/23); lighting 64 % (lower 51.2 %; 16/25); beds 30 % (lower 18.8 %; 6/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## siglip-q8, no per-style normalisation (each product centred only)

- Model: Xenova/siglip-base-patch16-224 @ 4649052, q8; 40 ms per picture.
- **Owner's style among the two best: 60.4 % (lower 55.7 %; 110/182)** → tier: style 0.15, palette 0.425, materials 0.425.
- **Mean AUC 0.623** over the styles with 10 or more answers: scandinavian 0.48 (56); japandi 0.45 (29); minimal 0.70 (105); mid-century 0.62 (30); industrial 0.77 (32); boho 0.70 (11); classic 0.63 (14).
- By photo type: packshot 60.5 % (lower 55.7 %; 107/177); interior 66.7 % (lower 32.1 %; 2/3); stain swatch 50 % (lower 16.4 %; 1/2).
- By kind group: rugs 73.7 % (lower 59.2 %; 14/19); storage 83.3 % (lower 71.5 %; 20/24); chairs 69.6 % (lower 56.3 %; 16/23); tables 50 % (lower 37.3 %; 12/24); sofas 50 % (lower 37.3 %; 12/24); other 65.2 % (lower 51.9 %; 15/23); lighting 40 % (lower 28.4 %; 10/25); beds 55 % (lower 40.9 %; 11/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## siglip-q8, statistics per catalogue

- Model: Xenova/siglip-base-patch16-224 @ 4649052, q8; 40 ms per picture.
- **Owner's style among the two best: 48.4 % (lower 43.6 %; 88/182)** → tier: style 0.00, palette 0.500, materials 0.500.
- **Mean AUC 0.622** over the styles with 10 or more answers: scandinavian 0.48 (56); japandi 0.45 (29); minimal 0.69 (105); mid-century 0.63 (30); industrial 0.76 (32); boho 0.71 (11); classic 0.64 (14).
- By photo type: packshot 48.6 % (lower 43.8 %; 86/177); interior 66.7 % (lower 32.1 %; 2/3); stain swatch 0 % (lower 0 %; 0/2).
- By kind group: rugs 73.7 % (lower 59.2 %; 14/19); storage 66.7 % (lower 53.6 %; 16/24); chairs 43.5 % (lower 31.1 %; 10/23); tables 50 % (lower 37.3 %; 12/24); sofas 37.5 % (lower 26 %; 9/24); other 47.8 % (lower 35.1 %; 11/23); lighting 48 % (lower 35.7 %; 12/25); beds 20 % (lower 11 %; 4/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## siglip-q8, statistics per kind group

- Model: Xenova/siglip-base-patch16-224 @ 4649052, q8; 40 ms per picture.
- **Owner's style among the two best: 51.1 % (lower 46.4 %; 93/182)** → tier: style 0.00, palette 0.500, materials 0.500.
- **Mean AUC 0.640** over the styles with 10 or more answers: scandinavian 0.48 (56); japandi 0.44 (29); minimal 0.68 (105); mid-century 0.65 (30); industrial 0.81 (32); boho 0.76 (11); classic 0.64 (14).
- By photo type: packshot 50.8 % (lower 46 %; 90/177); interior 100 % (lower 64.6 %; 3/3); stain swatch 0 % (lower 0 %; 0/2).
- By kind group: rugs 73.7 % (lower 59.2 %; 14/19); storage 58.3 % (lower 45.3 %; 14/24); chairs 52.2 % (lower 39.1 %; 12/23); tables 62.5 % (lower 49.4 %; 15/24); sofas 33.3 % (lower 22.4 %; 8/24); other 47.8 % (lower 35.1 %; 11/23); lighting 48 % (lower 35.7 %; 12/25); beds 35 % (lower 22.9 %; 7/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## The quiz-photo experiment (product picture against the quiz photos of each style)

- clip-fp32: 56 % (lower 51.3 %; 102/182)
- clip-q8: 40.7 % (lower 36.1 %; 74/182)
- siglip-fp32: 52.2 % (lower 47.5 %; 95/182)
- siglip-q8: 53.8 % (lower 49.1 %; 98/182)

## The word baseline (style from words in the name and materials)

- Gives a style to 4 of 182 labelled products; among them 50 % (lower 23 %; 2/4).

## Palette and materials rules

- The rule gives a palette for 185 of 199 products the owner gave one (no colour in the feed: a neutral part, not an error).
- Where it gives one, it agrees with the owner: 44.3 % (lower 39.7 %; 82/185).

| owner \ rule | light | neutral | warm | dark | colourful |
|---|---|---|---|---|---|
| light | 29 | 23 | 24 | 2 | 4 |
| neutral | 5 | 17 | 7 | 2 | 4 |
| warm | 3 | 3 | 12 | 2 | 1 |
| dark | 0 | 6 | 4 | 15 | 4 |
| colourful | 1 | 4 | 3 | 1 | 9 |

- Materials found for 130 of 200 sampled products.

## Recommendation

- The highest lower bound: **clip-fp32, no per-style normalisation (each product centred only)**, 72.7 % → style weight 0.15; read it against the baselines above.
- The highest mean AUC (the best taste signal): **clip-fp32, statistics per catalogue**, 0.713.
- Both are the best of 12 configurations measured on the same labels, which flatters the winner a little. The owner decides the model and the tier.
