/** Measure complete frame intervals, ignoring background-tab and loading gaps. */
export class DustveilQuality {
  private duration = 0;
  private frames = 0;
  private streak = 0;
  level = 0;

  get scale(): number {
    return [1, 1, .82, .65][this.level];
  }

  sample(dt: number, refreshMs = 1000 / 60): boolean {
    if (dt <= 0 || dt > .3) return false;
    this.duration += dt;
    this.frames++;
    if (this.duration < 1) return false;
    const ms = this.duration * 1000 / this.frames;
    this.duration = this.frames = 0;
    // A low refresh cap even in the menu cannot be fixed by reducing resolution.
    const target = Math.min(1000 / 30, Math.max(1000 / 60, refreshMs));
    this.streak = ms > target * 1.2 ? Math.min(0, this.streak) - 1
      : ms < target * 1.05 ? Math.max(0, this.streak) + 1 : 0;
    if (this.streak <= -2 && this.level < 3) this.level++;
    else if (this.streak >= 9 && this.level > 0) this.level--;
    else return false;
    this.streak = 0;
    return true;
  }
}
