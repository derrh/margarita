# Experiment workspace

Use a restrained shadcn-style workspace with white surfaces, neutral borders, charcoal text, and a green primary action. System sans-serif is appropriate for controls; monospace is reserved for JSON, IDs, and request details.

The input editor sits beside a larger generated preview. A collapsible inspector exposes the tree and exact decisions below the preview. On small screens, input precedes output. Node arrival is the main animation and respects reduced motion. Primitive values render as label/value rows inside their container; formatted dates keep the original string in a tooltip. Pending nodes, cancellation, API failures, and an empty preview remain visible and understandable.
