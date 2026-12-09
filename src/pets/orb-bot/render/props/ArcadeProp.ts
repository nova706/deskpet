import { PROP_PALETTE, type HabitatProp, type PropRenderContext } from "./HabitatProp";

export class ArcadeProp implements HabitatProp {
    constructor(
        public readonly id: string,
        public readonly poiId: string,
        public readonly x: number,
        public readonly y: number,
        public readonly z: number,
    ) {}

    draw(
        ctx: CanvasRenderingContext2D,
        timeSec: number,
        isFocused: boolean,
        _renderCtx: PropRenderContext,
    ): void {
        const h = 186;

        // Grounding floor shadow (y = 0 is floor)
        ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
        ctx.beginPath();
        ctx.ellipse(-6, 0, 58, 15, 0, 0, Math.PI * 2);
        ctx.fill();

        // 1. Angled front face (facing left toward room center)
        ctx.fillStyle = PROP_PALETTE.BODY_DARK;
        ctx.strokeStyle = isFocused ? PROP_PALETTE.PINK : PROP_PALETTE.STROKE;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-22, -h);          // Marquee top-left
        ctx.lineTo(12, -h);           // Marquee top-right
        ctx.lineTo(12, -h + 24);      // Marquee bottom
        ctx.lineTo(-14, -h + 30);     // Screen top
        ctx.lineTo(-28, -h + 82);     // Screen bottom / control deck back
        ctx.lineTo(-48, -h + 92);     // Control deck front lip
        ctx.lineTo(-48, -h + 106);    // Control deck underside
        ctx.lineTo(-34, -h + 112);    // Lower front panel top
        ctx.lineTo(-34, 0);           // Lower front panel bottom (on floor)
        ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 2. Right side panel (seen in 3/4 profile against right wall)
        ctx.fillStyle = PROP_PALETTE.BODY_MID;
        ctx.beginPath();
        ctx.moveTo(12, -h);
        ctx.lineTo(44, -h + 6);
        ctx.lineTo(48, 0);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-6, -h + 112);
        ctx.lineTo(-18, -h + 106);
        ctx.lineTo(-18, -h + 92);
        ctx.lineTo(2, -h + 82);
        ctx.lineTo(12, -h + 30);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Side neon trim stripe
        ctx.strokeStyle = isFocused ? PROP_PALETTE.PINK : PROP_PALETTE.CYAN;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(28, -h + 18);
        ctx.lineTo(32, -16);
        ctx.stroke();

        // 3. Glowing angled marquee (facing left)
        ctx.fillStyle = PROP_PALETTE.PINK;
        ctx.beginPath();
        ctx.moveTo(-20, -h + 4);
        ctx.lineTo(8, -h + 4);
        ctx.lineTo(8, -h + 22);
        ctx.lineTo(-14, -h + 27);
        ctx.closePath();
        ctx.fill();

        // 4. Angled CRT screen (facing left)
        ctx.fillStyle = "#071021";
        ctx.beginPath();
        ctx.moveTo(-12, -h + 34);
        ctx.lineTo(6, -h + 34);
        ctx.lineTo(-6, -h + 78);
        ctx.lineTo(-24, -h + 78);
        ctx.closePath();
        ctx.fill();

        // Bouncing pixel dot on screen
        const px = Math.sin(timeSec * 3.2) * 5;
        const py = Math.cos(timeSec * 4.7) * 10;
        ctx.fillStyle = PROP_PALETTE.CYAN;
        ctx.fillRect(-10 + px, -h + 54 + py, 4, 4);

        // 5. Joystick protruding from left-facing control deck
        ctx.strokeStyle = PROP_PALETTE.CYAN;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-34, -h + 90);
        ctx.lineTo(-39, -h + 78);
        ctx.stroke();
        ctx.fillStyle = PROP_PALETTE.PINK;
        ctx.beginPath();
        ctx.arc(-39, -h + 76, 3.5, 0, Math.PI * 2);
        ctx.fill();
    }
}
