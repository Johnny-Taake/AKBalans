declare module '*animations/top.js' {
  export function createTop(canvas: HTMLCanvasElement): import('./types').AnimationScene;
}
declare module '*animations/water.js' {
  export function createWater(canvas: HTMLCanvasElement, button: HTMLButtonElement): import('./types').AnimationScene;
}
