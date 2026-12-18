import type { PropMount, Vec3 } from "../contracts/Grid3D";

export const GRID_DIM = 12;
/** Front cutaway plane in 12x12 grid blocks (equivalent to 14.2 on the old 8x8 grid: 14.2 * 1.5 = 21.3) */
export const GRID_FRONT_GLASS_SUM = 21;

export type SpotZone = "ANY" | "FRONT" | "CORNER" | "CENTER";

export interface GridPropEntry {
    readonly key: string;
    readonly origin: Vec3;
    readonly size: Vec3;
    readonly mount: PropMount;
    readonly solid: boolean;
    readonly frontDir: { readonly dx: number; readonly dy: number };
    readonly entryDir?: { readonly dx: number; readonly dy: number };
    readonly dockInside?: boolean;
}

export interface DerivedPropStances {
    readonly reachable: boolean;
    readonly inspectPos: Vec3;
    readonly entryPos: Vec3;
    readonly usePos: Vec3;
}

export interface PlacementValidation {
    readonly valid: boolean;
    readonly snappedOrigin: Vec3;
    readonly reason?: "OUT_OF_BOUNDS" | "FRONT_GLASS" | "OCCUPIED" | "NO_SUPPORT";
}

export class HabitatGrid {
    /** 12x12 surface stack height in blocks (0 = bare floor, 1..12 = top of solid stack) */
    private readonly surfaceZ = new Uint8Array(GRID_DIM * GRID_DIM);
    /** 12x12 solid blocker mask (1 = blocked for floor movement) */
    private readonly blocked = new Uint8Array(GRID_DIM * GRID_DIM);

    clear(): void {
        this.surfaceZ.fill(0);
        this.blocked.fill(0);
    }

    /**
     * Validates whether a prop with `origin`, `size`, and `mount` can be placed
     * against the current occupancy state without mutating the grid.
     */
    validatePlacement(origin: Vec3, size: Vec3, mount: PropMount, solid = true): PlacementValidation {
        const rx = Math.round(origin.x);
        const ry = Math.round(origin.y);
        const rz = Math.round(origin.z);
        const sx = Math.max(1, Math.round(size.x));
        const sy = Math.max(1, Math.round(size.y));
        const sz = Math.max(0, Math.round(size.z));

        if (mount === "WALL_LEFT") {
            const snapped: Vec3 = {
                x: Math.max(0, Math.min(GRID_DIM - sx, rx)),
                y: 0,
                z: Math.max(0, Math.min(GRID_DIM - sz, rz)),
            };
            if (rx < 0 || rx + sx > GRID_DIM || rz < 0 || rz + sz > GRID_DIM) {
                return { valid: false, snappedOrigin: snapped, reason: "OUT_OF_BOUNDS" };
            }
            return { valid: true, snappedOrigin: snapped };
        }

        if (mount === "WALL_RIGHT") {
            const snapped: Vec3 = {
                x: 0,
                y: Math.max(0, Math.min(GRID_DIM - sy, ry)),
                z: Math.max(0, Math.min(GRID_DIM - sz, rz)),
            };
            if (ry < 0 || ry + sy > GRID_DIM || rz < 0 || rz + sz > GRID_DIM) {
                return { valid: false, snappedOrigin: snapped, reason: "OUT_OF_BOUNDS" };
            }
            return { valid: true, snappedOrigin: snapped };
        }

        if (mount === "CEILING") {
            const snapped: Vec3 = {
                x: Math.max(0, Math.min(GRID_DIM - sx, rx)),
                y: Math.max(0, Math.min(GRID_DIM - sy, ry)),
                z: Math.max(0, GRID_DIM - sz),
            };
            if (rx < 0 || rx + sx > GRID_DIM || ry < 0 || ry + sy > GRID_DIM) {
                return { valid: false, snappedOrigin: snapped, reason: "OUT_OF_BOUNDS" };
            }
            return { valid: true, snappedOrigin: snapped };
        }

        const clampedX = Math.max(0, Math.min(GRID_DIM - sx, rx));
        const clampedY = Math.max(0, Math.min(GRID_DIM - sy, ry));
        const baseZ = mount === "SURFACE" ? this.getMaxSurfaceZ(clampedX, clampedY, sx, sy) : Math.max(0, rz);
        const snapped: Vec3 = { x: clampedX, y: clampedY, z: baseZ };

        if (rx < 0 || rx + sx > GRID_DIM || ry < 0 || ry + sy > GRID_DIM || baseZ + sz > GRID_DIM) {
            return { valid: false, snappedOrigin: snapped, reason: "OUT_OF_BOUNDS" };
        }

        if (mount === "SURFACE" && baseZ === 0) {
            return { valid: false, snappedOrigin: snapped, reason: "NO_SUPPORT" };
        }

        for (let dx = 0; dx < sx; dx++) {
            for (let dy = 0; dy < sy; dy++) {
                const ix = clampedX + dx;
                const iy = clampedY + dy;
                if (ix + iy >= GRID_FRONT_GLASS_SUM) {
                    return { valid: false, snappedOrigin: snapped, reason: "FRONT_GLASS" };
                }
                const idx = iy * GRID_DIM + ix;
                if (solid && mount === "FLOOR" && this.blocked[idx] === 1) {
                    return { valid: false, snappedOrigin: snapped, reason: "OCCUPIED" };
                }
            }
        }

        return { valid: true, snappedOrigin: snapped };
    }

    /**
     * Pure placement check on the 12x12x12 grid without mutating state.
     * Validates bounds, front-glass cutaway, wall anchors, and non-overlapping solid footprints.
     */
    canPlace(origin: Vec3, size: Vec3, mount: PropMount, solid = true): boolean {
        const cx = Math.round(origin.x);
        const cy = Math.round(origin.y);
        const cz = Math.round(origin.z);
        const sx = Math.max(1, Math.round(size.x));
        const sy = Math.max(1, Math.round(size.y));
        const sz = Math.max(0, Math.round(size.z));

        if (mount === "WALL_LEFT") {
            return cx >= 0 && cx + sx <= GRID_DIM && cz >= 0 && cz + sz <= GRID_DIM;
        }
        if (mount === "WALL_RIGHT") {
            return cy >= 0 && cy + sy <= GRID_DIM && cz >= 0 && cz + sz <= GRID_DIM;
        }
        if (mount === "CEILING") {
            return cx >= 0 && cx + sx <= GRID_DIM && cy >= 0 && cy + sy <= GRID_DIM;
        }

        if (cx < 0 || cy < 0 || cx + sx > GRID_DIM || cy + sy > GRID_DIM) {
            return false;
        }

        if ((cx + sx - 1) + (cy + sy - 1) >= GRID_FRONT_GLASS_SUM) {
            return false;
        }

        if (mount === "SURFACE") {
            const supportZ = this.getMaxSurfaceZ(cx, cy, sx, sy);
            return supportZ > 0 && supportZ + sz <= GRID_DIM;
        }

        if (solid && sz > 0) {
            for (let dx = 0; dx < sx; dx++) {
                for (let dy = 0; dy < sy; dy++) {
                    const idx = (cy + dy) * GRID_DIM + (cx + dx);
                    if (this.blocked[idx] !== 0) return false;
                }
            }
        }

        return true;
    }

    /**
     * Registers a prop into the 12x12x12 grid and returns its snapped world-block origin.
     * - FLOOR: occupies [x..x+sx), [y..y+sy) from z=0 to z=sz.
     * - SURFACE: snaps z onto the highest supporting surface under its footprint.
     * - WALL_LEFT / WALL_RIGHT / CEILING: mounts on boundary without blocking floor cells.
     */
    place(origin: Vec3, size: Vec3, mount: PropMount, solid = true): Vec3 {
        const cx = this.clampCell(Math.round(origin.x));
        const cy = this.clampCell(Math.round(origin.y));
        const sx = Math.max(1, Math.round(size.x));
        const sy = Math.max(1, Math.round(size.y));
        const sz = Math.max(0, Math.round(size.z));

        if (mount === "WALL_LEFT") {
            return { x: cx, y: 0, z: this.clampCell(Math.round(origin.z)) };
        }
        if (mount === "WALL_RIGHT") {
            return { x: 0, y: cy, z: this.clampCell(Math.round(origin.z)) };
        }
        if (mount === "CEILING") {
            return { x: cx, y: cy, z: Math.max(0, GRID_DIM - sz) };
        }

        let baseZ = Math.max(0, Math.round(origin.z));
        if (mount === "SURFACE") {
            baseZ = this.getMaxSurfaceZ(cx, cy, sx, sy);
        }

        const topZ = Math.min(GRID_DIM, baseZ + sz);
        if (solid && sz > 0) {
            for (let dx = 0; dx < sx; dx++) {
                for (let dy = 0; dy < sy; dy++) {
                    const ix = cx + dx;
                    const iy = cy + dy;
                    if (!this.inBounds(ix, iy)) continue;
                    const idx = iy * GRID_DIM + ix;
                    if (topZ > this.surfaceZ[idx]) {
                        this.surfaceZ[idx] = topZ;
                    }
                    this.blocked[idx] = 1;
                }
            }
        }

        return { x: cx, y: cy, z: baseZ };
    }

    isWalkable(cx: number, cy: number): boolean {
        if (!this.inBounds(cx, cy)) return false;
        if (cx + cy >= GRID_FRONT_GLASS_SUM) return false;
        return this.blocked[cy * GRID_DIM + cx] === 0;
    }

    getSurfaceHeightAt(cx: number, cy: number): number {
        if (!this.inBounds(cx, cy)) return 0;
        return this.surfaceZ[cy * GRID_DIM + cx];
    }

    /** Picks a random walkable cell in the requested room zone. */
    pickWalkableCell(zone: SpotZone = "ANY", exclude?: Vec3): Vec3 {
        const pool: Vec3[] = [];
        for (let x = 1; x < GRID_DIM - 1; x++) {
            for (let y = 1; y < GRID_DIM - 1; y++) {
                if (!this.isWalkable(x, y)) continue;
                if (zone === "FRONT" && x + y < GRID_FRONT_GLASS_SUM - 4) continue;
                if (zone === "CORNER" && x > 2 && y > 2) continue;
                if (zone === "CENTER" && (x < 3 || x > 8 || y < 3 || y > 8)) continue;
                pool.push({ x: x + 0.5, y: y + 0.5, z: 1.0 + (x % 3) * 0.4 });
            }
        }
        if (pool.length === 0) return { x: 5.5, y: 5.5, z: 1.2 };
        const filtered =
            exclude && pool.length > 1
                ? pool.filter((p) => Math.hypot(p.x - exclude.x, p.y - exclude.y) > 1.2)
                : pool;
        return filtered[Math.floor(Math.random() * filtered.length)];
    }

    /**
     * Shortest walkable path from `from` to `to` on the 12x12 grid via BFS.
     * Returns an array of cell-center waypoints (excluding `from`, including `to`).
     */
    findPath(from: Vec3, to: Vec3): Vec3[] {
        const sx = this.clampCell(Math.floor(from.x));
        const sy = this.clampCell(Math.floor(from.y));
        const gx = this.clampCell(Math.floor(to.x));
        const gy = this.clampCell(Math.floor(to.y));

        if (sx === gx && sy === gy) return [to];

        const visited = new Uint8Array(GRID_DIM * GRID_DIM);
        const parent = new Int16Array(GRID_DIM * GRID_DIM).fill(-1);
        const queue: number[] = [sy * GRID_DIM + sx];
        visited[sy * GRID_DIM + sx] = 1;

        const dirs = [
            [0, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
            [1, 1],
            [1, -1],
            [-1, 1],
            [-1, -1],
        ] as const;

        let head = 0;
        let foundIdx = -1;

        const dockingIntoSolid = !this.isWalkable(gx, gy);

        while (head < queue.length) {
            const curr = queue[head++];
            const cx = curr % GRID_DIM;
            const cy = (curr / GRID_DIM) | 0;

            if (cx === gx && cy === gy) {
                foundIdx = curr;
                break;
            }

            for (const [dx, dy] of dirs) {
                const nx = cx + dx;
                const ny = cy + dy;
                if (!this.inBounds(nx, ny)) continue;

                const isGoalVicinity =
                    dockingIntoSolid && Math.abs(nx - gx) <= 1 && Math.abs(ny - gy) <= 1;

                // Prevent corner-cutting around obstacles unless entering the target dock footprint
                if (
                    !isGoalVicinity &&
                    dx !== 0 &&
                    dy !== 0 &&
                    (!this.isWalkable(cx + dx, cy) || !this.isWalkable(cx, cy + dy))
                ) {
                    continue;
                }

                const nIdx = ny * GRID_DIM + nx;
                if (visited[nIdx]) continue;
                if (!isGoalVicinity && !this.isWalkable(nx, ny)) continue;

                visited[nIdx] = 1;
                parent[nIdx] = curr;
                queue.push(nIdx);
            }
        }

        if (foundIdx === -1) return [to];

        const waypoints: Vec3[] = [];
        let trace = foundIdx;

        while (trace !== -1 && trace !== sy * GRID_DIM + sx) {
            const tx = trace % GRID_DIM;
            const ty = (trace / GRID_DIM) | 0;
            waypoints.push(trace === foundIdx ? to : { x: tx + 0.5, y: ty + 0.5, z: to.z });
            trace = parent[trace];
        }
        waypoints.reverse();

        return waypoints;
    }

    /**
    * Automatically finds the best walkable floor cell adjacent to a prop's footprint
    * and computes both inspect and use stances.
    */
    deriveStances(entry: GridPropEntry): DerivedPropStances {
        const cx = Math.round(entry.origin.x);
        const cy = Math.round(entry.origin.y);
        const sx = Math.max(1, Math.round(entry.size.x));
        const sy = Math.max(1, Math.round(entry.size.y));

        const centerX = cx + sx * 0.5;
        const centerY = cy + sy * 0.5;
        const approachDir = entry.dockInside && entry.entryDir ? entry.entryDir : entry.frontDir;
        const { dx: appDx, dy: appDy } = approachDir;

        const idealX = appDx > 0 ? cx + sx : appDx < 0 ? cx - 1 : Math.floor(centerX);
        const idealY = appDy > 0 ? cy + sy : appDy < 0 ? cy - 1 : Math.floor(centerY);

        const openAnchor = this.pickWalkableCell("CENTER");
        const isCellReachable = (tx: number, ty: number): boolean => {
            if (!this.isWalkable(tx, ty)) return false;
            const path = this.findPath(openAnchor, { x: tx + 0.5, y: ty + 0.5, z: 1 });
            const last = path[path.length - 1];
            return Boolean(last && Math.floor(last.x) === tx && Math.floor(last.y) === ty);
        };

        let best: { x: number; y: number } | null = null;
        const idealReachable = isCellReachable(idealX, idealY);

        if (idealReachable) {
            best = { x: idealX, y: idealY };
        } else {
            let bestDist = Infinity;
            for (let x = cx - 1; x <= cx + sx; x++) {
                for (let y = cy - 1; y <= cy + sy; y++) {
                    const insideX = x >= cx && x < cx + sx;
                    const insideY = y >= cy && y < cy + sy;
                    if (insideX && insideY) continue;
                    if (!isCellReachable(x, y)) continue;
                    const d = Math.hypot(x - idealX, y - idealY);
                    if (d < bestDist) {
                        bestDist = d;
                        best = { x, y };
                    }
                }
            }
        }

        if (!best) {
            let nearest = { x: Math.floor(openAnchor.x), y: Math.floor(openAnchor.y) };
            let minD = Infinity;

            for (let x = 1; x < GRID_DIM - 1; x++) {
                for (let y = 1; y < GRID_DIM - 1; y++) {
                    if (!isCellReachable(x, y)) continue;
                    const d = Math.hypot(x + 0.5 - centerX, y + 0.5 - centerY);
                    if (d < minD) {
                        minD = d;
                        nearest = { x, y };
                    }
                }
            }

            const vantage: Vec3 = { x: nearest.x + 0.5, y: nearest.y + 0.5, z: 1.4 };

            return {
                reachable: false,
                inspectPos: vantage,
                entryPos: vantage,
                usePos: vantage,
            };
        }

        const standX =
            idealReachable && appDx === 0 && appDy !== 0
                ? centerX
                : best.x + (appDx > 0 ? 0.65 : 0.5);

        const standY =
            idealReachable && appDy === 0 && appDx !== 0
                ? centerY
                : best.y + (appDy > 0 ? 0.65 : 0.5);

        const standZ = entry.dockInside
            ? entry.size.z >= 4
                ? 2.25
                : 1.55
            : entry.mount === "WALL_LEFT" || entry.mount === "WALL_RIGHT"
                ? Math.max(1.4, Math.min(4.2, entry.origin.z + entry.size.z * 0.4))
                : entry.size.z >= 5
                    ? 2.45
                    : 1.55;

        const entryPos: Vec3 = { x: standX, y: standY, z: standZ };
        const usePos: Vec3 = entry.dockInside
            ? { x: centerX, y: centerY, z: standZ }
            : entryPos;

        const dirX = standX - centerX;
        const dirY = standY - centerY;
        const len = Math.hypot(dirX, dirY) || 1;
        const candInspX = this.clampCoord(standX + (dirX / len) * 0.8);
        const candInspY = this.clampCoord(standY + (dirY / len) * 0.8);
        const inspectPos: Vec3 = isCellReachable(Math.floor(candInspX), Math.floor(candInspY))
            ? { x: candInspX, y: candInspY, z: standZ }
            : entryPos;

        return {
            reachable: true,
            inspectPos,
            entryPos,
            usePos,
        };
    }

    private getMaxSurfaceZ(cx: number, cy: number, sx: number, sy: number): number {
        let maxZ = 0;

        for (let dx = 0; dx < sx; dx++) {
            for (let dy = 0; dy < sy; dy++) {
                const ix = cx + dx;
                const iy = cy + dy;
                if (this.inBounds(ix, iy)) {
                    maxZ = Math.max(maxZ, this.surfaceZ[iy * GRID_DIM + ix]);
                }
            }
        }

        return maxZ;
    }

    private inBounds(x: number, y: number): boolean {
        return x >= 0 && x < GRID_DIM && y >= 0 && y < GRID_DIM;
    }

    private clampCell(v: number): number {
        return Math.max(0, Math.min(GRID_DIM - 1, v));
    }

    private clampCoord(v: number): number {
        return Math.max(0.6, Math.min(GRID_DIM - 0.6, v));
    }
}
