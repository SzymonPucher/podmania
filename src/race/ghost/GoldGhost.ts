import * as THREE from 'three';
import { PlayerPodModel } from '../../pod/PlayerPodModel';
import type { MapDefinition } from '../../types';
import { GhostTape, newGhostPose } from './GhostTape';
import { HoloPodModel } from './HoloPodModel';

/** The hologram dissolves this close to the player's pod or camera, so it never blocks the view (m). */
const HIDE_M = 3;
const SHOW_M = 11;
/** It fades out over the last stretch of the tape, past the finish line. */
const END_FADE_MS = 700;

/**
 * The gold time ghost of time trials: a hologram that drives the track in exactly the gold time.
 * It follows the race clock (so penalties count): whoever finishes ahead of it has earned gold.
 * Tapes are recorded from the real pod physics by scripts/ghosts/build.mjs.
 */
export class GoldGhost {
  private tape: GhostTape | null = null;
  private tapeMapId: string | null = null;
  private model: HoloPodModel | null = null;
  private modelLoad: Promise<void> | null = null;
  private wantedMapId: string | null = null;
  private readonly pose = newGhostPose();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly loadPod: () => Promise<PlayerPodModel>
  ) {}

  /** Chooses the map to show the ghost on (null = none). Resolves once it is ready to be drawn. */
  public async setMap(map: MapDefinition | null): Promise<void> {
    this.wantedMapId = map?.id ?? null;
    this.refresh();
    if (!map?.medalsMs) return;
    const gold = map.medalsMs.gold;
    await Promise.all([this.loadTape(map.id, gold), this.loadModel()]);
    this.refresh();
  }

  private refresh(): void {
    if (this.model) this.model.root.visible = this.current !== null;
  }

  private get current(): GhostTape | null {
    return this.wantedMapId !== null && this.tapeMapId === this.wantedMapId ? this.tape : null;
  }

  private async loadTape(mapId: string, goldMs: number): Promise<void> {
    if (this.tapeMapId === mapId) return;
    try {
      const resp = await fetch(`./ghosts/${mapId}.bin`);
      const tape = resp.ok ? GhostTape.decode(await resp.arrayBuffer()) : null;
      if (this.wantedMapId !== mapId) return;
      this.tape = tape && tape.goldMs === goldMs ? tape : null;
      this.tapeMapId = mapId;
      if (!this.tape) console.warn(`No gold ghost for ${mapId}: run "npm run ghosts:build"`);
    } catch (err) {
      console.warn('Gold ghost unavailable', err);
    }
  }

  private loadModel(): Promise<void> {
    this.modelLoad ??= this.loadPod()
      .then((pod) => {
        this.model = new HoloPodModel(pod);
        this.scene.add(this.model.root);
      })
      .catch((err) => {
        this.modelLoad = null;
        console.warn('Gold ghost model unavailable', err);
      });
    return this.modelLoad;
  }

  public update(raceTimeMs: number, elapsed: number, player: THREE.Vector3, camera: THREE.Vector3): void {
    const tape = this.current;
    if (!this.model || !tape) return;
    tape.poseAt(raceTimeMs, this.pose);
    const cameraDist = this.pose.pos.distanceTo(camera);
    const near = Math.min(this.pose.pos.distanceTo(player), cameraDist);
    const ending = THREE.MathUtils.clamp((tape.endMs - raceTimeMs) / END_FADE_MS, 0, 1);
    this.model.update(this.pose, THREE.MathUtils.smoothstep(near, HIDE_M, SHOW_M) * ending, cameraDist, elapsed);
  }
}
