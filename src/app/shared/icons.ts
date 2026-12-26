/**
 * Every icon of the interface, drawn for this game on a 24 by 24 grid as lines in the colour of the text. One place for all of them:
 * a new page takes what it needs from here through `app-icon` and adds a path if something is missing.
 */
export const ICONS = {
  // Areas of the menu
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  pitch: 'M3 6h18v12H3zM12 6v12M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM3 10h3v4H3M21 10h-3v4h3',
  shirt: 'M8 4L3 7l2 4 2-1v10h10V10l2 1 2-4-5-3c-1 2-7 2-8 0z',
  transfer: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  shield: 'M12 3l8 3v6c0 4.5-3.5 7.5-8 9-4.5-1.5-8-4.5-8-9V6z',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  sliders: 'M4 7h9M17 7h3M15 4.5v5M4 17h3M11 17h9M9 14.5v5',
  // Doing something
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  pause: 'M8 5v14M16 5v14',
  play: 'M8 5l11 7-11 7z',
  menu: 'M5 7h14M5 12h14M5 17h14',
  fullscreen: 'M5 10V5h5M14 5h5v5M19 14v5h-5M10 19H5v-5',
  repeat: 'M19 12a7 7 0 1 1-2.2-5.1M19.5 3.5v4.5H15',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  // What can be learned on the pitch
  run: 'M4 18l5-5M4 12l3-3M10 19l9-9M12.5 9.5H19V16',
  pass: 'M5 15.5a2.5 2.5 0 1 0 5 0 2.5 2.5 0 0 0-5 0zM11 13l8-7M14 5.5l5.5 0-.5 5.5M13 19h7',
  shot: 'M3 14V4h18v10M12 20a2.5 2.5 0 1 0 0-.01M12 14V8m-2.5 2.5L12 8l2.5 2.5',
  dribble: 'M4 19c0-6 8-3 8-8s8-1 8-7M7 7l2.5 4.5h-5zM17.5 13l2.5 4.5h-5z',
  tackle: 'M4 19h16M5 14l6 2 8-9M16 6.5l3.5.5-.5 3.5M7.5 6.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  corner: 'M5 21V3l9 3.5L5 10M5 21h15M13 21a8 8 0 0 0-8-8',
  // Situations of free training
  duel: 'M7 5.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM17 5.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM3.5 19c0-4.5 1.5-6.5 3.5-6.5s3.5 2 3.5 6.5M13.5 19c0-4.5 1.5-6.5 3.5-6.5s3.5 2 3.5 6.5',
  cross: 'M14 4h7v16h-7M4 20c0-7 4-11 11-10M12 6.5l3.5 3.5-3 3.5',
  wall: 'M5 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM19 6a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM2.5 20v-5.5h5V20M9.5 20v-5.5h5V20M16.5 20v-5.5h5V20',
  penalty: 'M2 4h20M5 4v11h14V4M9 15a4 4 0 0 0 6 0M12 10.5v.01',
} as const;

export type IconName = keyof typeof ICONS;
