/**
 * Neon Sushi Strike - Main Game Logic
 * Sprint 2: UI & Game Loop (Game Over, Next Sushi, Score)
 */

// Constants
const GAME_WIDTH = 480;
const GAME_HEIGHT = 800;
const GRAVITY = 0.5;
const FRICTION = 0.98;
const BOUNCE = 0.6;
const WALL_BOUNCE = 0.7;
const DEAD_LINE_Y = 150; // Sushi above this line triggers Game Over

// Sushi Types (Radius, Color, Score)
const SUSHI_TYPES = [
    { radius: 20, color: '#FFFFFF', name: 'Shari', score: 0 },         // 0: Base
    { radius: 30, color: '#90EE90', name: 'Kappa', score: 10 },        // 1: Kappa Maki
    { radius: 40, color: '#FFFF00', name: 'Tamago', score: 20 },       // 2: Tamago
    { radius: 50, color: '#FF4500', name: 'Maguro', score: 40 },       // 3: Maguro
    { radius: 60, color: '#FA8072', name: 'Salmon', score: 80 },       // 4: Salmon
    { radius: 70, color: '#FF69B4', name: 'Ebi', score: 160 },         // 5: Ebi
    { radius: 80, color: '#FFD700', name: 'Uni', score: 320 },         // 6: Uni
    { radius: 90, color: '#FF00FF', name: 'Otoro', score: 640 },       // 7: Otoro
    { radius: 100, color: '#00FFFF', name: 'Legend', score: 1280 }     // 8: Legend
];

class Sushi {
    constructor(x, y, typeIndex, isStatic = false) {
        this.x = x;
        this.y = y;
        this.typeIndex = typeIndex;
        this.radius = SUSHI_TYPES[typeIndex].radius;
        this.color = SUSHI_TYPES[typeIndex].color;
        this.vx = 0;
        this.vy = 0;
        this.isStatic = isStatic; // True if waiting to be shot
        this.isMerged = false;    // Flag to remove after merge
    }

    update() {
        if (this.isStatic) return;

        this.vy += GRAVITY;
        this.vx *= FRICTION;
        this.vy *= FRICTION;

        this.x += this.vx;
        this.y += this.vy;

        // Wall collisions
        if (this.x - this.radius < 0) {
            this.x = this.radius;
            this.vx *= -WALL_BOUNCE;
        } else if (this.x + this.radius > GAME_WIDTH) {
            this.x = GAME_WIDTH - this.radius;
            this.vx *= -WALL_BOUNCE;
        }

        // Floor collision
        if (this.y + this.radius > GAME_HEIGHT) {
            this.y = GAME_HEIGHT - this.radius;
            this.vy *= -BOUNCE;
            // Stop micro-bouncing
            if (Math.abs(this.vy) < 1) this.vy = 0;
        }
    }

    draw(ctx) {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = this.color;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();

        // Draw text (Debug/Placeholder)
        ctx.fillStyle = '#000';
        ctx.font = '12px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(SUSHI_TYPES[this.typeIndex].name, this.x, this.y);
    }
}

class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.scoreElement = document.getElementById('score');
        this.nextDisplayElement = document.getElementById('next-display');
        this.gameOverOverlay = document.getElementById('game-over-overlay');
        this.retryBtn = document.getElementById('retry-btn');

        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.retryBtn.addEventListener('click', () => this.resetGame());

        this.initInput();
        this.resetGame();

        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    resetGame() {
        this.sushis = [];
        this.currentSushi = null;
        this.nextSushiType = Math.floor(Math.random() * 3); // Initial next
        this.score = 0;
        this.isAiming = false;
        this.isGameOver = false;
        this.gameOverTimer = 0;

        this.updateUI();
        this.gameOverOverlay.classList.add('hidden');
        this.spawnNextSushi();
    }

    resize() {
        // Maintain aspect ratio or fit window
        const container = document.getElementById('game-container');
        this.canvas.width = GAME_WIDTH;
        this.canvas.height = GAME_HEIGHT;
    }

    initInput() {
        const onInputStart = (e) => {
            if (this.isGameOver || !this.currentSushi) return;
            this.isAiming = true;
            this.updateAim(e);
        };

        const onInputMove = (e) => {
            if (!this.isAiming) return;
            this.updateAim(e);
        };

        const onInputEnd = (e) => {
            if (!this.isAiming) return;
            this.isAiming = false;
            this.shoot();
        };

        this.canvas.addEventListener('mousedown', onInputStart);
        this.canvas.addEventListener('mousemove', onInputMove);
        this.canvas.addEventListener('mouseup', onInputEnd);

        this.canvas.addEventListener('touchstart', (e) => onInputStart(e.touches[0]));
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault();
            onInputMove(e.touches[0]);
        });
        this.canvas.addEventListener('touchend', onInputEnd);
    }

    updateAim(e) {
        if (!this.currentSushi) return;

        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const clientX = e.clientX || e.pageX;

        let x = (clientX - rect.left) * scaleX;

        // Clamp x
        x = Math.max(this.currentSushi.radius, Math.min(GAME_WIDTH - this.currentSushi.radius, x));

        this.currentSushi.x = x;
    }

    spawnNextSushi() {
        if (this.isGameOver) return;

        // Use the pre-determined next type
        const type = this.nextSushiType;
        this.currentSushi = new Sushi(GAME_WIDTH / 2, 100, type, true);

        // Determine the NEXT next type
        this.nextSushiType = Math.floor(Math.random() * 3);
        this.updateUI();
    }

    updateUI() {
        this.scoreElement.innerText = this.score;
        this.nextDisplayElement.innerText = SUSHI_TYPES[this.nextSushiType].name;
        this.nextDisplayElement.style.color = SUSHI_TYPES[this.nextSushiType].color;
    }

    shoot() {
        if (!this.currentSushi) return;
        this.currentSushi.isStatic = false;
        this.currentSushi.vy = 5;
        this.sushis.push(this.currentSushi);
        this.currentSushi = null;

        // Delay next spawn
        setTimeout(() => this.spawnNextSushi(), 1000);
    }

    checkCollisions() {
        for (let i = 0; i < this.sushis.length; i++) {
            for (let j = i + 1; j < this.sushis.length; j++) {
                const s1 = this.sushis[i];
                const s2 = this.sushis[j];

                const dx = s2.x - s1.x;
                const dy = s2.y - s1.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                const minDist = s1.radius + s2.radius;

                if (distance < minDist) {
                    // Collision detected

                    // Merge Logic
                    if (s1.typeIndex === s2.typeIndex && s1.typeIndex < SUSHI_TYPES.length - 1) {
                        // Merge!
                        const newX = (s1.x + s2.x) / 2;
                        const newY = (s1.y + s2.y) / 2;
                        const newType = s1.typeIndex + 1;

                        s1.isMerged = true;
                        s2.isMerged = true;

                        // Add score
                        this.score += SUSHI_TYPES[newType].score;
                        this.updateUI();

                        // Create new sushi
                        const newSushi = new Sushi(newX, newY, newType, false);
                        newSushi.vy = -2;
                        this.sushis.push(newSushi);

                        return;
                    } else {
                        // Physics Response
                        const angle = Math.atan2(dy, dx);
                        const sin = Math.sin(angle);
                        const cos = Math.cos(angle);

                        const overlap = minDist - distance;
                        const correction = overlap / 2;
                        s1.x -= cos * correction;
                        s1.y -= sin * correction;
                        s2.x += cos * correction;
                        s2.y += sin * correction;

                        const tempVx = s1.vx;
                        const tempVy = s1.vy;
                        s1.vx = s2.vx * 0.8;
                        s1.vy = s2.vy * 0.8;
                        s2.vx = tempVx * 0.8;
                        s2.vy = tempVy * 0.8;

                        const force = 0.5;
                        s1.vx -= cos * force;
                        s1.vy -= sin * force;
                        s2.vx += cos * force;
                        s2.vy += sin * force;
                    }
                }
            }
        }

        this.sushis = this.sushis.filter(s => !s.isMerged);
    }

    checkGameOver() {
        if (this.isGameOver) return;

        // Check if any sushi is above DEAD_LINE_Y and is relatively stable
        let isOverflowing = false;

        for (const sushi of this.sushis) {
            // Ignore just spawned or falling sushis (simple check)
            // A better check would be velocity
            const speed = Math.sqrt(sushi.vx * sushi.vx + sushi.vy * sushi.vy);

            if (sushi.y - sushi.radius < DEAD_LINE_Y && speed < 1.0) {
                isOverflowing = true;
                break;
            }
        }

        if (isOverflowing) {
            this.gameOverTimer++;
            if (this.gameOverTimer > 120) { // 2 seconds (60fps)
                this.triggerGameOver();
            }
        } else {
            this.gameOverTimer = 0;
        }
    }

    triggerGameOver() {
        this.isGameOver = true;
        this.gameOverOverlay.classList.remove('hidden');
    }

    loop() {
        if (this.isGameOver) {
            // Still draw but don't update physics? Or maybe slow motion?
            // For now, just stop updating physics
            // return; 
        }

        // Clear
        this.ctx.fillStyle = '#050510';
        this.ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

        // Draw Dead Line
        this.ctx.beginPath();
        this.ctx.moveTo(0, DEAD_LINE_Y);
        this.ctx.lineTo(GAME_WIDTH, DEAD_LINE_Y);
        this.ctx.strokeStyle = 'rgba(255, 0, 0, 0.5)';
        this.ctx.setLineDash([10, 10]);
        this.ctx.stroke();
        this.ctx.setLineDash([]);

        // Update & Draw Active Sushis
        this.sushis.forEach(sushi => {
            if (!this.isGameOver) sushi.update();
            sushi.draw(this.ctx);
        });

        // Draw Current Sushi (Aiming)
        if (this.currentSushi) {
            this.currentSushi.draw(this.ctx);
            // Draw aiming line
            this.ctx.beginPath();
            this.ctx.moveTo(this.currentSushi.x, this.currentSushi.y);
            this.ctx.lineTo(this.currentSushi.x, GAME_HEIGHT);
            this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
            this.ctx.setLineDash([5, 5]);
            this.ctx.stroke();
            this.ctx.setLineDash([]);
        }

        if (!this.isGameOver) {
            this.checkCollisions();
            this.checkGameOver();
        }

        requestAnimationFrame(this.loop);
    }
}

// Start Game
window.onload = () => {
    new Game();
};
