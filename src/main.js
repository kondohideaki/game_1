/**
 * Neon Sushi Strike - Main Game Logic
 * Sprint 1: Core Mechanics (Shooting, Collision, Merge)
 */

// Constants
const GAME_WIDTH = 480;
const GAME_HEIGHT = 800;
const GRAVITY = 0.5;
const FRICTION = 0.98;
const BOUNCE = 0.6;
const WALL_BOUNCE = 0.7;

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
        
        this.resize();
        window.addEventListener('resize', () => this.resize());

        this.sushis = [];
        this.currentSushi = null;
        this.nextSushiType = 0;
        this.score = 0;
        this.isAiming = false;

        this.initInput();
        this.spawnNextSushi();
        
        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    resize() {
        // Maintain aspect ratio or fit window
        const container = document.getElementById('game-container');
        this.canvas.width = GAME_WIDTH;
        this.canvas.height = GAME_HEIGHT;
        
        // Scale canvas via CSS to fit container
        const rect = container.getBoundingClientRect();
        // We keep internal resolution at GAME_WIDTH x GAME_HEIGHT
    }

    initInput() {
        const onInputStart = (e) => {
            if (!this.currentSushi) return;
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
        // Random type 0-2 (Shari, Kappa, Tamago)
        const type = Math.floor(Math.random() * 3);
        this.currentSushi = new Sushi(GAME_WIDTH / 2, 100, type, true);
    }

    shoot() {
        if (!this.currentSushi) return;
        this.currentSushi.isStatic = false;
        // Initial drop velocity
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
                        this.scoreElement.innerText = this.score;

                        // Create new sushi
                        const newSushi = new Sushi(newX, newY, newType, false);
                        // Add some pop velocity
                        newSushi.vy = -2; 
                        this.sushis.push(newSushi);
                        
                        // Break to avoid double processing
                        return; 
                    } else {
                        // Physics Response (Simple impulse)
                        const angle = Math.atan2(dy, dx);
                        const sin = Math.sin(angle);
                        const cos = Math.cos(angle);

                        // Overlap correction
                        const overlap = minDist - distance;
                        const correction = overlap / 2;
                        s1.x -= cos * correction;
                        s1.y -= sin * correction;
                        s2.x += cos * correction;
                        s2.y += sin * correction;

                        // Velocity exchange (simplified)
                        // Ideally should use mass, but assuming equal mass for simplicity or radius based
                        // For now, just a simple bounce effect
                        const v1 = Math.sqrt(s1.vx * s1.vx + s1.vy * s1.vy);
                        const v2 = Math.sqrt(s2.vx * s2.vx + s2.vy * s2.vy);
                        
                        // Very basic elastic collision approximation
                        // Swap velocities roughly
                        const tempVx = s1.vx;
                        const tempVy = s1.vy;
                        s1.vx = s2.vx * 0.8; // Dampen
                        s1.vy = s2.vy * 0.8;
                        s2.vx = tempVx * 0.8;
                        s2.vy = tempVy * 0.8;
                        
                        // Add some separation force
                        const force = 0.5;
                        s1.vx -= cos * force;
                        s1.vy -= sin * force;
                        s2.vx += cos * force;
                        s2.vy += sin * force;
                    }
                }
            }
        }
        
        // Remove merged sushis
        this.sushis = this.sushis.filter(s => !s.isMerged);
    }

    loop() {
        // Clear
        this.ctx.fillStyle = '#050510';
        this.ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

        // Update & Draw Active Sushis
        this.sushis.forEach(sushi => {
            sushi.update();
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

        this.checkCollisions();

        requestAnimationFrame(this.loop);
    }
}

// Start Game
window.onload = () => {
    new Game();
};
