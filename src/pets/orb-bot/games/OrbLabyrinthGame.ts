import { DISPLAY_HEIGHT, DISPLAY_WIDTH, type HardwareHAL } from "../../../core/contracts/HardwareHAL";
import type { GameEntity, GameRenderState, MiniGame } from "../../../core/contracts/MiniGame";
import { Trigger } from "../../../core/contracts/Trigger";

interface WallRect {
    x: number;
    y: number;
    w: number;
    h: number;
}

export class OrbLabyrinthGame implements MiniGame {
    readonly id = "orb-labyrinth";
    readonly label = "Orb Labyrinth";
    active = false;

    private ballX = 64;
    private ballY = 64;
    private velX = 0;
    private velY = 0;
    private readonly ballRadius = 20;

    private goalX = DISPLAY_WIDTH - 64;
    private goalY = DISPLAY_HEIGHT - 64;
    private readonly goalRadius = 24;

    private walls: WallRect[] = [];
    private pits: Array<{ x: number; y: number; r: number }> = [];
    private level = 1;
    private timeLeft = 25;

    start(): void {
        this.active = true;
        this.level = 1;
        this.timeLeft = 25;
        this.loadLevel(this.level);
    }

    stop(): void {
        this.active = false;
    }

    tick(dtSec: number, hal: HardwareHAL): Trigger | null {
        if (!this.active) return null;

        this.timeLeft -= dtSec;
        if (this.timeLeft <= 0) {
            this.stop();
            return Trigger.LOSE_GAME;
        }

        // Drive acceleration via IMU tilt OR touch drag relative to ball
        const imu = hal.pollImu();
        const touch = hal.pollTouch();
        let ax = imu.tiltX;
        let ay = imu.tiltY;

        if (touch.down) {
            ax = Math.max(-1, Math.min(1, (touch.x - this.ballX) / 90));
            ay = Math.max(-1, Math.min(1, (touch.y - this.ballY) / 90));
        }

        const accel = 620;
        const friction = Math.pow(0.18, dtSec);
        this.velX = (this.velX + ax * accel * dtSec) * friction;
        this.velY = (this.velY + ay * accel * dtSec) * friction;

        // Sub-step movement & wall collision resolution
        this.ballX += this.velX * dtSec;
        this.resolveWallCollisions("x");

        this.ballY += this.velY * dtSec;
        this.resolveWallCollisions("y");

        // Keep inside screen border
        const pad = 22 + this.ballRadius;
        if (this.ballX < pad) { this.ballX = pad; this.velX *= -0.45; }
        if (this.ballX > DISPLAY_WIDTH - pad) { this.ballX = DISPLAY_WIDTH - pad; this.velX *= -0.45; }
        if (this.ballY < 56 + this.ballRadius) { this.ballY = 56 + this.ballRadius; this.velY *= -0.45; }
        if (this.ballY > DISPLAY_HEIGHT - pad) { this.ballY = DISPLAY_HEIGHT - pad; this.velY *= -0.45; }

        // Check hazard pits
        for (const pit of this.pits) {
            if (Math.hypot(this.ballX - pit.x, this.ballY - pit.y) < pit.r * 0.85) {
                this.stop();
                return Trigger.LOSE_GAME;
            }
        }

        // Check goal portal
        if (Math.hypot(this.ballX - this.goalX, this.ballY - this.goalY) < this.goalRadius) {
            if (this.level < 3) {
                this.level++;
                this.timeLeft = Math.min(30, this.timeLeft + 10);
                this.loadLevel(this.level);
                return null;
            }
            this.stop();
            return Trigger.WIN_GAME;
        }

        return null;
    }

    getState(): GameRenderState {
        const entities: GameEntity[] = [
            { x: this.ballX, y: this.ballY, radius: this.ballRadius, kind: "ball" },
            { x: this.goalX, y: this.goalY, radius: this.goalRadius, kind: "goal" },
            ...this.walls.map((w) => ({ x: w.x, y: w.y, radius: w.w, kind: `wall:${w.h}` })),
            ...this.pits.map((p) => ({ x: p.x, y: p.y, radius: p.r, kind: "pit" })),
        ];

        return {
            id: this.id,
            label: `Stage ${this.level}/3 · ${Math.ceil(this.timeLeft)}s`,
            score: this.level,
            entities,
        };
    }

    private loadLevel(lvl: number): void {
        this.velX = 0;
        this.velY = 0;
        this.ballX = 64;
        this.ballY = 92;
        this.goalX = DISPLAY_WIDTH - 64;
        this.goalY = DISPLAY_HEIGHT - 64;

        if (lvl === 1) {
            this.walls = [
                { x: 20, y: 155, w: 230, h: 16 },
                { x: 118, y: 285, w: 230, h: 16 },
            ];
            this.pits = [{ x: 295, y: 215, r: 18 }];
        } else if (lvl === 2) {
            this.walls = [
                { x: 110, y: 56, w: 16, h: 240 },
                { x: 235, y: 170, w: 16, h: 256 },
            ];
            this.pits = [
                { x: 65, y: 340, r: 18 },
                { x: 175, y: 120, r: 18 },
            ];
        } else {
            this.walls = [
                { x: 20, y: 140, w: 210, h: 14 },
                { x: 138, y: 225, w: 210, h: 14 },
                { x: 20, y: 310, w: 210, h: 14 },
            ];
            this.pits = [
                { x: 295, y: 147, r: 17 },
                { x: 68, y: 232, r: 17 },
                { x: 295, y: 317, r: 17 },
            ];
        }
    }

    private resolveWallCollisions(axis: "x" | "y"): void {
        for (const w of this.walls) {
            const closestX = Math.max(w.x, Math.min(this.ballX, w.x + w.w));
            const closestY = Math.max(w.y, Math.min(this.ballY, w.y + w.h));
            const dx = this.ballX - closestX;
            const dy = this.ballY - closestY;
            const distSq = dx * dx + dy * dy;

            if (distSq < this.ballRadius * this.ballRadius) {
                const dist = Math.sqrt(distSq) || 0.001;
                const overlap = this.ballRadius - dist;
                if (axis === "x") {
                    this.ballX += (dx / dist) * overlap;
                    this.velX *= -0.45;
                } else {
                    this.ballY += (dy / dist) * overlap;
                    this.velY *= -0.45;
                }
            }
        }
    }
}
