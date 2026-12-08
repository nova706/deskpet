export interface OrbTransform {
    radius: number;
    yaw: number;           // Continuous horizontal rotation in radians
    pitch: number;         // Vertical tilt in radians
    roll: number;          // Z-axis roll in radians
    spinAngle?: number;    // 360° spin angle in radians
    spinAxisAngle: number; // Direction of 360° spin axis (0 = horizontal, PI/2 = vertical, etc.)
    accentColor: string;
}

export class OrbBodyPainter {
    draw(ctx: CanvasRenderingContext2D, transform: OrbTransform): void {
        const { radius, yaw, pitch, roll, spinAngle = 0, spinAxisAngle, accentColor } = transform;

        ctx.save();
        ctx.rotate(roll);

        // 1. Outer ambient aura
        const aura = ctx.createRadialGradient(0, 0, radius * 0.82, 0, 0, radius * 1.12);
        aura.addColorStop(0, "rgba(0,0,0,0)");
        aura.addColorStop(0.75, accentColor + "28");
        aura.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 1.12, 0, Math.PI * 2);
        ctx.fill();

        // 2. Main 3D sphere shading
        const lightX = -radius * 0.34;
        const lightY = -radius * 0.38;
        const shell = ctx.createRadialGradient(lightX, lightY, radius * 0.06, 0, 0, radius);
        shell.addColorStop(0, "#2b3344");
        shell.addColorStop(0.55, "#141822");
        shell.addColorStop(1, "#090b10");

        ctx.fillStyle = shell;
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();

        // 3. Rotating 3D Longitude & Latitude Seams (clipped inside orb)
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, radius - 1, 0, Math.PI * 2);
        ctx.clip();

        ctx.strokeStyle = "rgba(255, 255, 255, 0.01)";
        ctx.lineWidth = 1;

        // Rotate seam grid only during active spin; otherwise keep screen-aligned (yaw, pitch)
        ctx.save();
        if (spinAngle !== 0) {
            ctx.rotate(spinAxisAngle);
        }

        const seamYaw = yaw + spinAngle;

        // Equator latitude line shifts with pitch (front hemisphere arc only)
        const eqRy = Math.abs(Math.sin(pitch)) * radius;
        const eqFrontOnBottom = Math.sin(pitch) * Math.cos(pitch) >= 0;
        ctx.beginPath();
        ctx.ellipse(
            0,
            0,
            radius,
            eqRy,
            0,
            eqFrontOnBottom ? 0 : Math.PI,
            eqFrontOnBottom ? Math.PI : Math.PI * 2,
        );
        ctx.stroke();

        // Two orthogonal longitude meridians rotating continuously with yaw (front hemisphere arc only)
        for (const offset of [0, Math.PI / 2]) {
            const a = seamYaw + offset;
            const rx = Math.abs(Math.sin(a)) * radius;
            const frontOnRight = Math.sin(2 * a) >= 0;
            ctx.beginPath();
            ctx.ellipse(
                0,
                0,
                rx,
                radius,
                0,
                frontOnRight ? -Math.PI / 2 : Math.PI / 2,
                frontOnRight ? Math.PI / 2 : (Math.PI * 3) / 2,
            );
            ctx.stroke();
        }

        ctx.restore();

        // Crisp outer rim highlight
        const rimGrad = ctx.createLinearGradient(0, -radius, 0, radius);
        rimGrad.addColorStop(0, "rgba(255, 255, 255, 0.16)");
        rimGrad.addColorStop(0.35, "rgba(255, 255, 255, 0.02)");
        rimGrad.addColorStop(1, accentColor + "22");
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, radius - 1.5, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
        ctx.restore();
    }
}
