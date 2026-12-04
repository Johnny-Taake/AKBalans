export interface AnimationScene {
  ready?: Promise<unknown>;
  resize(width: number, height: number): void;
  render(dt: number): void;
  pause?(): void;
  resume?(): void;
  dispose(): void;
}
