import { rep } from './rep.mjs';
rep('src/app/features/free-training/free-training.page.scss', [[`/* A phone on its side: the picture gives way so that the button stays in sight. */
@media (max-height: 520px) and (min-width: 761px) {
  .body { grid-template-columns: minmax(0, 1fr) 280px; }
  app-training-board { height: min(200px, 46dvh); aspect-ratio: auto; }
`, `/* A phone on its side: the button comes first, so that it is in sight at once. */
@media (max-height: 520px) and (min-width: 761px) {
  .free-training { gap: 10px; }
  h1 { font-size: 28px; }
  .body { grid-template-columns: minmax(0, 1fr) 280px; }
  .go { order: -1; gap: 6px; }
  app-training-board { height: min(200px, 46dvh); aspect-ratio: auto; }
`]]);
rep('src/app/app.ts', [[`      this.url.set(event.urlAfterRedirects);
`, `      // The frame around the pages stays: without this a page begins as far down as the one before was scrolled.
      const path = (url: string) => url.split(/[?#]/)[0], frame = this.document.querySelector('.standalone-play, .content');
      if (frame && path(this.url()) !== path(event.urlAfterRedirects)) frame.scrollTop = 0;
      this.url.set(event.urlAfterRedirects);
`]]);
