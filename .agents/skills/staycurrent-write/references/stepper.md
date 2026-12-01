# Stepped figures

Some figures need the reader to step through states and count what changes, rather than
watch a flowing animation. These use the shared stepper,
[stepper.mjs](../../../../src/components/figures/stepper.mjs), so every stepped figure
on the site has the same controls and behaves the same way. You build the scene; the
stepper supplies playback and controls. Call it with the figure root, `steps()` and
`draw(step)`, and call the `render` it returns when the figure's options change.

It finds its parts by data attribute:

| Attribute | Element |
| --- | --- |
| `data-play`, `data-back`, `data-next`, `data-reset` | The four buttons |
| `data-step` | Step counter, such as "2 / 5" |
| `data-hold` | Hold bar containing one `span` |
| `data-live` | Every part whose text changes between steps |
| `data-explanation` | The step's explanation, with `aria-live="polite"` |

Playback holds each step long enough for the reader to read the text that changed, so
mark every changing part `data-live`, because the stepper times the hold from that text.
Pause and manual stepping are always available. Back and Next use `aria-disabled` at the
ends, so keyboard focus isn't lost, and the hold bar doesn't animate for readers who
prefer reduced motion.
