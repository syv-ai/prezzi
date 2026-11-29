# prezzi demo

A tour of what a prezzi deck can do, in 45 slides taken from real talks: big statements,
animated drawings, a video, a spreadsheet that types itself, click-by-click builds, an
eighteen-slide product walkthrough that is one scene, and an audience poll. It runs on the
example theme (`examples/theme-syv`) and is published at
[syv-ai.github.io/prezzi](https://syv-ai.github.io/prezzi/).

```bash
pnpm demo
```

- `slides.md` holds every slide. Unlock the editor in the nav bar and change any line;
  `git diff` shows the edit.
- `components/` draws the graphics. Most take their words from the slide; a few draw labels
  of their own, which the editor shows as locked.
- `global-top.vue` hosts the walkthrough (`components/AipStage.vue`): one drawing above the
  slides, where each walkthrough slide sets `stage` in its frontmatter and the camera flies
  there.
- `style.css` holds the deck's own layouts: the cover, statements, splits and the end slide.
