# LOVE RECORD · SPACE CITY Character Creator V8

This update replaces the previous resident-avatar renderer with a parametric 2D character creator rendered as inline SVG vector illustrations.

## Design and rendering

- Resident body artwork, facial features, hair, garments, shoes and accessories are generated as SVG path illustrations at runtime.
- The avatar renderer does not load character PNG sprites, does not use canvas-to-PNG conversion, and does not compose people from rectangle / polygon / circle primitives.
- Clothing is drawn with curved garment contours, material gradients, weave details, seams, hems and item-style variations; each resident uses the same body profile data for body and clothing fitting.
- Each closet item thumbnail calls the same full-character renderer used for the large preview, so the selected item is previewed on the resident wearing it.

## Character creation

- Five age stages: child, teen, young adult, adult and elder.
- Male and female base profiles for each stage.
- Face controls: face shape, eye shape, brow shape, nose style, mouth style, eye colour, eye size, eye spacing, face width, jaw width, cheek fullness, chin length and mouth width.
- Body controls: overall body width and height, shoulder, chest, waist, hip, arm and thigh width, plus leg length.
- Expressions are rendered on the resident's current face; expressions do not replace the resident with emoji art.
- Hair is split into back and front layers. Accessories can use multiple independent slots.

## Save compatibility

- Existing resident records, wardrobe IDs, saved outfit presets and day/sleep outfit data are preserved.
- The migration only adds missing defaults and a V8 marker; it does not replace existing character IDs or clear resident data.
- The old character-sprite asset folder is no longer used by the V8 renderer and is removed from this package.

## Important scope note

This is a flexible 2D character creator, not a 3D / skeletal-mesh version of The Sims. The character art uses scalable SVG Bézier-path illustrations rather than PNG sprites. Existing SPACE City environment art (buildings, rooms, furniture and map decorations) is intentionally left untouched and may still use its own image assets.

The renderer and scripts pass static syntax / SVG-structure checks. Real-world fitting across all legacy residents and outfit combinations still requires in-app acceptance testing after deployment; no software-only check can guarantee zero clipping in every possible combination.
