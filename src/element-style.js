// The look of <tally-receipt>, kept in its own module so the component file
// stays about behaviour and this file stays about how the printer looks.
//
// The one motif is the torn zigzag edge of receipt paper: the paper ends in it.
// Everything is flat colour, drawn with CSS only, and every colour is a custom
// property so a page can retheme the printer without touching this file.

export const STYLES = `
  :host {
    /* Colours, all rethemable from outside. */
    --tally-accent: #1f2de6;
    --tally-on-accent: #ffffff;
    --tally-ink: #0b0c0e;
    --tally-muted: #5d6470;
    --tally-ground: #eef0f3;
    --tally-paper: #ffffff;
    --tally-paper-ink: #16181c;
    --tally-machine: var(--tally-ink);
    --tally-machine-ink: #ffffff;
    --tally-slot: #343a66;
    --tally-slot-line: rgba(255, 255, 255, .55);
    --tally-roll: var(--tally-paper);
    --tally-roll-edge: #d5d9e2;
    --tally-light-idle: #8b90c9;
    --tally-light-printing: #ffd166;
    --tally-light-done: #7ef0a8;
    --tally-light-error: #ff8080;
    --tally-button: #ffffff;
    --tally-button-ink: var(--tally-accent);
    --tally-button-edge: #c3c7d6;
    --tally-feet: #05082e;
    --tally-sans: Jost, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;

    display: block;
    max-width: 100%;
    overflow-x: clip;
    font-family: var(--tally-sans);
    color: var(--tally-ink);
  }

  *, *::before, *::after { box-sizing: border-box; }

  .stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    max-width: 100%;
    padding-bottom: 1.5rem;
  }

  /* ---------- the printer: a chunky little machine ---------- */

  .printer {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
    width: min(100%, 26rem);
    max-width: 100%;
  }

  /* The roll of paper sitting on top, peeking over the machine's shoulders. */
  .roll {
    position: relative;
    z-index: 0;
    width: 8rem;
    height: 1.5rem;
    margin: 0 auto -.6rem;
    border-radius: .8rem .8rem .3rem .3rem;
    background: var(--tally-roll);
    border-bottom: .35rem solid var(--tally-roll-edge);
  }

  .machine {
    position: relative;
    z-index: 1;
    padding: 1rem 1.1rem .6rem;
    border-radius: 1.2rem 1.2rem .7rem .7rem;
    background: var(--tally-machine);
    color: var(--tally-machine-ink);
  }

  .head {
    display: flex;
    align-items: center;
    gap: .6rem;
  }

  .nameplate {
    display: inline-flex;
    align-items: center;
    padding: .12rem .6rem .2rem;
    border-radius: .25rem;
    background: var(--tally-machine-ink);
    color: var(--tally-machine);
    font-size: 1.15rem;
    font-weight: 700;
    letter-spacing: -.02em;
    line-height: 1.2;
    text-transform: uppercase;
  }

  .light {
    width: .95rem;
    height: .95rem;
    flex: none;
    border-radius: 50%;
    background: var(--tally-light-idle);
    transition: background .2s ease, box-shadow .2s ease;
  }
  .light[data-state="printing"] {
    background: var(--tally-light-printing);
    box-shadow: 0 0 0 .2rem rgba(255, 209, 102, .32);
    animation: blink .9s steps(2, end) infinite;
  }
  .light[data-state="done"] {
    background: var(--tally-light-done);
    box-shadow: 0 0 0 .2rem rgba(126, 240, 168, .28);
  }
  .light[data-state="error"] {
    background: var(--tally-light-error);
    box-shadow: 0 0 0 .2rem rgba(255, 128, 128, .3);
  }

  .controls {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: .9rem 0 .8rem;
  }

  /* A big round physical button: white, with a thick lower rim it sinks into. */
  .feed {
    width: 3.6rem;
    height: 3.6rem;
    padding: 0;
    border: 0;
    border-bottom: .32rem solid var(--tally-button-edge);
    border-radius: 50%;
    background: var(--tally-button);
    color: var(--tally-button-ink);
    font: inherit;
    font-size: 1rem;
    font-weight: 700;
    line-height: 1;
    cursor: pointer;
    transition: transform .08s ease, border-bottom-width .08s ease, border-bottom-color .15s ease;
  }
  /* Only a real pointer can hover. On a touch screen the hover style would
     stick to the button after a tap and stay lit, so it lives behind this
     check instead. */
  @media (hover: hover) {
    .feed:hover { border-bottom-color: var(--tally-accent); }
  }
  .feed:active {
    transform: translateY(.24rem);
    border-bottom-width: .08rem;
  }
  .feed:focus-visible { outline: .2rem solid var(--tally-machine-ink); outline-offset: .25rem; }

  .notice {
    margin: 0 0 .6rem;
    padding: 0;
    font-size: 1rem;
    line-height: 1.35;
    text-align: center;
    color: var(--tally-machine-ink);
  }
  .notice:empty { display: none; }
  .notice[data-tone="error"] {
    padding: .45rem .6rem;
    border-radius: .35rem;
    background: var(--tally-machine-ink);
    color: #a5241b;
    font-weight: 500;
  }

  /* The deep slot the paper comes out of. */
  .slot {
    position: relative;
    height: 1.05rem;
    margin: 0 auto -.55rem;
    width: 92%;
    border-radius: .3rem .3rem .5rem .5rem;
    background: var(--tally-slot);
  }
  .slot::after {
    content: "";
    position: absolute;
    left: 6%;
    right: 6%;
    bottom: .2rem;
    height: 2px;
    background: var(--tally-slot-line);
  }

  /* Little feet under the machine. */
  .feet {
    display: flex;
    justify-content: space-between;
    padding: 0 1.1rem;
  }
  .feet::before,
  .feet::after {
    content: "";
    width: 2.4rem;
    height: .5rem;
    border-radius: 0 0 .3rem .3rem;
    background: var(--tally-feet);
  }

  /* ---------- the paper ---------- */

  .out {
    display: flex;
    justify-content: center;
    width: 100%;
    margin-top: -.45rem;
  }

  .paper {
    position: relative;
    z-index: 1;
    container-type: inline-size;
    --cols: 42;
    width: min(100%, 24rem);
    padding: 1.2rem .9rem 0;
    border-radius: .2rem .2rem 0 0;
    background: var(--tally-paper);
    color: var(--tally-paper-ink);
    transform-origin: top center;
    transition: transform .45s cubic-bezier(.3, .8, .3, 1);
  }

  /* The type shrinks to fit the paper: one character of a monospace face is
     about .62em wide, so the longest line (--cols characters) always fits. */
  .lines {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace;
    font-size: min(.875rem, calc(100cqi / (var(--cols) * .62)));
    line-height: 1.5;
    padding-bottom: .2rem;
  }

  .line {
    white-space: pre;
    opacity: 0;
    transform: translateY(-.4rem) translateX(var(--j, 0px));
    will-change: transform, opacity;
  }
  .line:empty { height: 1.5em; }
  .line.in {
    opacity: 1;
    transform: translateX(var(--j, 0px));
    transition: opacity .12s linear, transform .18s cubic-bezier(.2, .9, .3, 1.35);
  }

  /* The torn edge: tall white teeth, hanging just below the paper box, so the
     background clearly shows between them. */
  .torn {
    position: absolute;
    top: 100%;
    left: 0;
    width: 100%;
    height: .7rem;
    margin: 0;
    display: block;
    color: var(--tally-paper);
  }

  /* The paper settles with a tiny bounce when the last line lands. */
  .paper.settle { animation: settle .4s cubic-bezier(.3, .8, .4, 1) both; }

  /* Tearing it off drops the paper a little, slightly rotated. */
  .paper.torn-off { transform: translateY(.9rem) rotate(-1.8deg); }

  @keyframes settle {
    0% { transform: translateY(-2px); }
    45% { transform: translateY(3px); }
    72% { transform: translateY(-1px); }
    100% { transform: translateY(0); }
  }

  @keyframes blink {
    50% { opacity: .35; }
  }

  /* With reduced motion the paper simply appears: nothing travels, nothing
     pulses, and no content is hidden. */
  @media (prefers-reduced-motion: reduce) {
    .line { opacity: 1; transform: none; transition: none; }
    .paper { animation: none !important; transition: none; }
    .paper.settle { animation: none !important; }
    .light { animation: none !important; }
    .feed, .light { transition: none; }
  }

  @media (max-width: 24rem) {
    .machine { padding: .8rem .7rem .5rem; }
    .paper { padding-left: .6rem; padding-right: .6rem; }
    .feet { padding: 0 .8rem; }
    .feed { width: 3.2rem; height: 3.2rem; }
    .nameplate { font-size: 1rem; }
  }
`;
