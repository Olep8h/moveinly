# B6 style measurement

Labelled: 200 of 200; "cannot tell" 18; counted 182. Pictures failed: 0, not decoded: 0.
A hit: the model's two best styles contain one of the owner's styles. "lower" is the Wilson lower bound at 80 %; the tier follows it (≥ 75 % style ⅓; 50-75 % style 0.15; < 50 % style 0). The label threshold is checked by two-fold cross-validation.

## clip-fp32, statistics per catalogue

- Model: Xenova/clip-vit-base-patch32 @ 6b7c523, fp32; 26 ms per picture.
- **Owner's style among the two best: 59.3 % (lower 54.6 %; 108/182)** → tier: style 0.15, palette 0.425, materials 0.425.
- By photo type: packshot 61 % (lower 56.2 %; 108/177); interior 0 % (lower 0 %; 0/5).
- By kind group: rugs 63.2 % (lower 48.5 %; 12/19); storage 70.8 % (lower 57.9 %; 17/24); chairs 56.5 % (lower 43.3 %; 13/23); tables 79.2 % (lower 66.9 %; 19/24); sofas 29.2 % (lower 18.9 %; 7/24); other 60.9 % (lower 47.5 %; 14/23); lighting 76 % (lower 63.7 %; 19/25); beds 35 % (lower 22.9 %; 7/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## clip-fp32, statistics per kind

- Model: Xenova/clip-vit-base-patch32 @ 6b7c523, fp32; 26 ms per picture.
- **Owner's style among the two best: 58.2 % (lower 53.5 %; 106/182)** → tier: style 0.15, palette 0.425, materials 0.425.
- By photo type: packshot 59.9 % (lower 55.1 %; 106/177); interior 0 % (lower 0 %; 0/5).
- By kind group: rugs 42.1 % (lower 28.8 %; 8/19); storage 66.7 % (lower 53.6 %; 16/24); chairs 56.5 % (lower 43.3 %; 13/23); tables 83.3 % (lower 71.5 %; 20/24); sofas 33.3 % (lower 22.4 %; 8/24); other 56.5 % (lower 43.3 %; 13/23); lighting 72 % (lower 59.4 %; 18/25); beds 50 % (lower 36.2 %; 10/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## clip-q8, statistics per catalogue

- Model: Xenova/clip-vit-base-patch32 @ 6b7c523, q8; 13 ms per picture.
- **Owner's style among the two best: 49.5 % (lower 44.7 %; 90/182)** → tier: style 0.00, palette 0.500, materials 0.500.
- By photo type: packshot 49.7 % (lower 44.9 %; 88/177); interior 40 % (lower 18 %; 2/5).
- By kind group: rugs 47.4 % (lower 33.5 %; 9/19); storage 75 % (lower 62.3 %; 18/24); chairs 26.1 % (lower 16.2 %; 6/23); tables 41.7 % (lower 29.7 %; 10/24); sofas 25 % (lower 15.5 %; 6/24); other 73.9 % (lower 60.9 %; 17/23); lighting 48 % (lower 35.7 %; 12/25); beds 60 % (lower 45.7 %; 12/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## clip-q8, statistics per kind

- Model: Xenova/clip-vit-base-patch32 @ 6b7c523, q8; 13 ms per picture.
- **Owner's style among the two best: 54.9 % (lower 50.2 %; 100/182)** → tier: style 0.15, palette 0.425, materials 0.425.
- By photo type: packshot 55.4 % (lower 50.6 %; 98/177); interior 40 % (lower 18 %; 2/5).
- By kind group: rugs 47.4 % (lower 33.5 %; 9/19); storage 75 % (lower 62.3 %; 18/24); chairs 43.5 % (lower 31.1 %; 10/23); tables 70.8 % (lower 57.9 %; 17/24); sofas 25 % (lower 15.5 %; 6/24); other 52.2 % (lower 39.1 %; 12/23); lighting 64 % (lower 51.2 %; 16/25); beds 60 % (lower 45.7 %; 12/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## siglip-fp32, statistics per catalogue

- Model: Xenova/siglip-base-patch16-224 @ 4649052, fp32; 91 ms per picture.
- **Owner's style among the two best: 51.6 % (lower 46.9 %; 94/182)** → tier: style 0.00, palette 0.500, materials 0.500.
- By photo type: packshot 51.4 % (lower 46.6 %; 91/177); interior 60 % (lower 33 %; 3/5).
- By kind group: rugs 63.2 % (lower 48.5 %; 12/19); storage 62.5 % (lower 49.4 %; 15/24); chairs 56.5 % (lower 43.3 %; 13/23); tables 58.3 % (lower 45.3 %; 14/24); sofas 37.5 % (lower 26 %; 9/24); other 47.8 % (lower 35.1 %; 11/23); lighting 64 % (lower 51.2 %; 16/25); beds 20 % (lower 11 %; 4/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## siglip-fp32, statistics per kind

- Model: Xenova/siglip-base-patch16-224 @ 4649052, fp32; 91 ms per picture.
- **Owner's style among the two best: 50.5 % (lower 45.8 %; 92/182)** → tier: style 0.00, palette 0.500, materials 0.500.
- By photo type: packshot 50.3 % (lower 45.5 %; 89/177); interior 60 % (lower 33 %; 3/5).
- By kind group: rugs 63.2 % (lower 48.5 %; 12/19); storage 50 % (lower 37.3 %; 12/24); chairs 56.5 % (lower 43.3 %; 13/23); tables 62.5 % (lower 49.4 %; 15/24); sofas 41.7 % (lower 29.7 %; 10/24); other 34.8 % (lower 23.5 %; 8/23); lighting 64 % (lower 51.2 %; 16/25); beds 30 % (lower 18.8 %; 6/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## siglip-q8, statistics per catalogue

- Model: Xenova/siglip-base-patch16-224 @ 4649052, q8; 40 ms per picture.
- **Owner's style among the two best: 48.4 % (lower 43.6 %; 88/182)** → tier: style 0.00, palette 0.500, materials 0.500.
- By photo type: packshot 48.6 % (lower 43.8 %; 86/177); interior 40 % (lower 18 %; 2/5).
- By kind group: rugs 73.7 % (lower 59.2 %; 14/19); storage 66.7 % (lower 53.6 %; 16/24); chairs 43.5 % (lower 31.1 %; 10/23); tables 50 % (lower 37.3 %; 12/24); sofas 37.5 % (lower 26 %; 9/24); other 47.8 % (lower 35.1 %; 11/23); lighting 48 % (lower 35.7 %; 12/25); beds 20 % (lower 11 %; 4/20).
- Label threshold: none (fewer than 30 confident products right with a lower bound of 90 %): no labels shown.
- Label threshold, cross-validated: 0 shown on the other half, 0 right, lower 0 % (folds: no threshold, no threshold).

## siglip-q8, statistics per kind

- Model: Xenova/siglip-base-patch16-224 @ 4649052, q8; 40 ms per picture.
- **Owner's style among the two best: 51.1 % (lower 46.4 %; 93/182)** → tier: style 0.00, palette 0.500, materials 0.500.
- By photo type: packshot 50.8 % (lower 46 %; 90/177); interior 60 % (lower 33 %; 3/5).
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

- Palette rule agrees with the owner: 41.2 % (lower 36.8 %; 82/199).
- Materials found for 130 of 200 sampled products.

## Recommendation

The highest lower bound: **clip-fp32, statistics per catalogue**, 54.6 % → style weight 0.15. The owner decides the model and the tier.
