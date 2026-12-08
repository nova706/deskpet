import type { GameRenderState } from "../../../core/contracts/MiniGame";

export class LabyrinthPainter {
    draw(
        ctx: CanvasRenderingContext2D,
        width: number,
        height: number,
        game: GameRenderState,
        transitionAlpha: number,
    ): void {
        ctx.save();
        ctx.globalAlpha = transitionAlpha;

        // Subtle isometric-style grid floor
        ctx.strokeStyle = "rgba(76, 230, 255, 0.06)";
        ctx.lineWidth = 1;
        for (let gx = 20; gx < width; gx += 32) {
            ctx.beginPath();
            ctx.moveTo(gx, 54);
            ctx.lineTo(gx, height - 20);
            ctx.stroke();
        }
        for (let gy = 54; gy < height; gy += 32) {
            ctx.beginPath();
            ctx.moveTo(20, gy);
            ctx.lineTo(width - 20, gy);
            ctx.stroke();
        }

        // Outer arena border
        ctx.strokeStyle = "#2b3b52";
        ctx.lineWidth = 3;
        ctx.strokeRect(20, 54, width - 40, height - 74);

        // Draw walls, pits, and goal
        for (const ent of game.entities) {
            if (ent.kind.startsWith("wall:")) {
                const h = Number(ent.kind.split(":")[1]);
                ctx.fillStyle = "#1b283a";
                ctx.strokeStyle = "#4ce6ff";
                ctx.lineWidth = 1.5;
                ctx.beginPath();
                ctx.roundRect(ent.x, ent.y, ent.radius, h, 6);
                ctx.fill();
                ctx.stroke();
            } else if (ent.kind === "pit") {
                const grad = ctx.createRadialGradient(ent.x, ent.y, 2, ent.x, ent.y, ent.radius);
                grad.addColorStop(0, "#000000");
                grad.addColorStop(0.75, "#3a0d16");
                grad.addColorStop(1, "#ff3b4e");
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(ent.x, ent.y, ent.radius, 0, Math.PI * 2);
                ctx.fill();
            } else if (ent.kind === "goal") {
                const pulse = 1 + Math.sin(performance.now() * 0.008) * 0.1;
                ctx.strokeStyle = "#52f7b8";
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.arc(ent.x, ent.y, ent.radius * pulse, 0, Math.PI * 2);
                ctx.stroke();

                ctx.fillStyle = "rgba(82, 247, 184, 0.2)";
                ctx.fill();
            }
        }

        // Header HUD
        ctx.fillStyle = "#88c4ff";
        ctx.font = "bold 13px monospace";
        ctx.textAlign = "center";
        ctx.fillText(game.label, width / 2, 34);

        ctx.restore();
    }
}
