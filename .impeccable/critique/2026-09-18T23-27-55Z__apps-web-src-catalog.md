---
target: generated output catalog
total_score: 15
max_score: 32
na_heuristics: 3,5
p0_count: 2
p1_count: 3
timestamp: 2026-09-18T23-27-55Z
slug: apps-web-src-catalog
---
# Critique: generated output (apps/web/src/catalog)

Method: dual-agent (A: design review · B: detector). Screenshots captured via Playwright at 1440 and 390px for the sample dashboard and a Stripe-style invoice.

## Design Health Score

| # | Heuristic | Score | Key Issue |
|---|---|---|---|
| 1 | Visibility of System Status | 3 | Skeletons and hidden counts honest; component tags leak into the reading surface. |
| 2 | Match System / Real World | 1 | Raw keys, 128000 for $1,280.00, Item 1 labels. |
| 3 | User Control and Freedom | n/a | Read-only surface. |
| 4 | Consistency and Standards | 2 | Same field badge in one card, text in the next; roles decided but invisible. |
| 5 | Error Prevention | n/a | No input on this surface. |
| 6 | Recognition Rather Than Recall | 2 | Good severity groups; quantity groups and Item N labels are not. |
| 7 | Flexibility and Efficiency | 1 | No column alignment, no tabular numerals, no collapse. |
| 8 | Aesthetic and Minimalist Design | 1 | Component tag on every heading; identical chrome at every depth; 460px avatar. |
| 9 | Error Recovery | 3 | Plain, visible messages. |
| 10 | Help and Documentation | 2 | ISO original hover-only; nothing explains 128000. |
| Total | | 15/32 | Poor (47%) |

## Design Specificity Verdict

Generic key/value dump wearing shadcn cards. The pipeline (title, roles, groups, dates) is authored; the rendering discards it. Detector: 0 markup findings; CSS cross-check found 9 classes used with no rule (leaf-field base, leaf-label, leaf-value, avatar, avatar-fallback, details-list, details-row, hidden-note, link-button). Root cause: block deleted in 38ead15; step-2 insertion anchored on a selector inside the deleted block.

## Priority Issues

- [P0] Leaf, avatar, and details CSS missing: labels fuse to values, avatar 460px, dl browser defaults, secondary roles invisible. Restore block; dl-friendly grid; 40px avatar; mobile collapse; add computed-style regression test.
- [P0] Roles decided and discarded: style secondary; render secondaries after primaries as a wrapping meta footer.
- [P1] Component tags pollute every heading; every container is h3. Move tag to data-component, drop from aria-label, heading level from depth, distinct type per depth.
- [P1] Uniform arrays never become tables; groups offers nonsense partitions (quantity). Rank/trim partition candidates; make table.describe sell itself; right-align numeric columns.
- [P1] Avatar not used as an avatar: leading slot in card header.
- [P2] Numbers/money/percent undifferentiated; badge accepts every number. Restrict badge; tabular numerals; step 5 formatting.
- [P2] Nested cards inherit full chrome; arrays of primitives get Item N labels. Tinted sub-panel; ul without labels.

## Persona Red Flags

Alex: no column alignment, proportional digits, full URLs as text, nothing collapses, mobile link clipped by card overflow.
Sam: span+span has no label/value semantics (use dl); aria-label announces component; all h3; Badge "card" read aloud; alt is JSON key; ISO original hover-only.
Riley: 40-key object = 40 fused rows; long token blows grid (no min-width 0); empty key unlabeled; 3-col grid with one child; hash fields as pills.

## Minor Observations

Root heading artifact; group label repeats key; arrive animates transform per child; grid collapses on viewport not container; hidden-note reads as an error.

## Questions Jev could be asked

1 Label form (raw / sentence case / suffix dropped). 2 Hero value. 3 Number meaning (plain/count/money minor/major/percent/epoch; step 5). 4 Child order. 5 Secondary layout (rows/footer/collapsed). 6 Collapsed by default. 7 Primitive list style. 8 Sibling consistency (ask once per uniform array). 9 Link text.
