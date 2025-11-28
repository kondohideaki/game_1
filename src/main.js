/**
 * Neon Sushi Strike - Main Game Logic
 * Sprint 4: Replayability & Polish (Title, High Score, Mobile)
 */

// Constants
const GAME_WIDTH = 480;
const GAME_HEIGHT = 800;
const GRAVITY = 0.5;
const FRICTION = 0.98;
const BOUNCE = 0.6;
const WALL_BOUNCE = 0.7;
const DEAD_LINE_Y = 150;

// Sushi Types (Radius, Color, Score)
const SUSHI_TYPES = [
    { radius: 20, color: '#FFFFFF', name: 'Shari', score: 0 },
    { radius: 30, color: '#90EE90', name: 'Kappa', score: 10 },
    { radius: 40, color: '#FFFF00', name: 'Tamago', score: 20 },
    { radius: 50, color: '#FF4500', name: 'Maguro', score: 40 },
    { radius: 60, color: '#FA8072', name: 'Salmon', score: 80 },
    { radius: 70, color: '#FF69B4', name: 'Ebi', score: 160 },
    { radius: 80, color: '#FFD700', name: 'Uni', score: 320 },
    { radius: 90, color: '#FF00FF', name: 'Otoro', score: 640 },
    { radius: 100, color: '#00FFFF', name: 'Legend', score: 1280 }
];

// Audio Controller using Web Audio API
class AudioController {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.enabled = false;
    }

    unlock() {
        if (this.enabled) return;
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        this.enabled = true;
    }

    playTone(freq, type, duration, vol = 0.1) {
        if (!this.enabled) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    playShoot() {
        this.playTone(600, 'square', 0.1, 0.05);
    }

    playMerge(level) {
        const baseFreq = 440;
        const freq = baseFreq * Math.pow(1.05946, level * 2);
        this.playTone(freq, 'sine', 0.3, 0.1);
        setTimeout(() => this.playTone(freq * 1.5, 'sine', 0.3, 0.05), 50);
    }

    playGameOver() {
        this.playTone(100, 'sawtooth', 1.0, 0.2);
        setTimeout(() => this.playTone(80, 'sawtooth', 1.0, 0.2), 200);
        setTimeout(() => this.playTone(60, 'sawtooth', 1.0, 0.2), 400);
    }
}

// Particle System
class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        this.color = color;
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 3 + 1;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.life = 1.0;
        this.decay = Math.random() * 0.03 + 0.02;
    }

    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.life -= this.decay;
    }

    draw(ctx) {
        ctx.globalAlpha = this.life;
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1.0;
    }
}

class Sushi {
    constructor(x, y, typeIndex, isStatic = false) {
        this.x = x;
        this.y = y;
        this.typeIndex = typeIndex;
        this.radius = SUSHI_TYPES[typeIndex].radius;
        this.color = SUSHI_TYPES[typeIndex].color;
        this.vx = 0;
        this.vy = 0;
        this.isStatic = isStatic;
        this.isMerged = false;
    }

    update() {
        if (this.isStatic) return;

        this.vy += GRAVITY;
        this.vx *= FRICTION;
        this.vy *= FRICTION;

        this.x += this.vx;
        this.y += this.vy;

        if (this.x - this.radius < 0) {
            this.x = this.radius;
            this.vx *= -WALL_BOUNCE;
        } else if (this.x + this.radius > GAME_WIDTH) {
            this.x = GAME_WIDTH - this.radius;
            this.vx *= -WALL_BOUNCE;
        }

        if (this.y + this.radius > GAME_HEIGHT) {
            this.y = GAME_HEIGHT - this.radius;
            this.vy *= -BOUNCE;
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

        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.arc(this.x - this.radius * 0.3, this.y - this.radius * 0.1, 2, 0, Math.PI * 2);
        ctx.arc(this.x + this.radius * 0.3, this.y - this.radius * 0.1, 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(this.x, this.y + this.radius * 0.1, this.radius * 0.3, 0, Math.PI);
        ctx.stroke();
    }
}

class Game {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.scoreElement = document.getElementById('score');
        this.bestScoreElement = document.getElementById('best-score');
        this.nextDisplayElement = document.getElementById('next-display');
        this.gameOverOverlay = document.getElementById('game-over-overlay');
        this.titleScreen = document.getElementById('title-screen');
        this.retryBtn = document.getElementById('retry-btn');

        this.audio = new AudioController();
        this.particles = [];

        this.gameState = 'TITLE'; // TITLE, PLAYING, GAMEOVER
        this.bestScore = parseInt(localStorage.getItem('neonSushiBestScore')) || 0;
        this.bestScoreElement.innerText = this.bestScore;

        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.retryBtn.addEventListener('click', () => this.resetGame());

        // Title Screen Click
        this.titleScreen.addEventListener('click', () => this.startGame());
        this.titleScreen.addEventListener('touchstart', () => this.startGame());

        this.initInput();

        this.loop = this.loop.bind(this);
        requestAnimationFrame(this.loop);
    }

    startGame() {
        if (this.gameState !== 'TITLE') return;
        this.audio.unlock();
        this.titleScreen.classList.add('hidden');
        this.resetGame();
    }

    resetGame() {
        this.gameState = 'PLAYING';
        this.sushis = [];
        this.particles = [];
        this.currentSushi = null;
        this.nextSushiType = Math.floor(Math.random() * 3);
        this.score = 0;
        this.isAiming = false;
        this.isGameOver = false;
        this.gameOverTimer = 0;

        this.updateUI();
        this.gameOverOverlay.classList.add('hidden');
        this.spawnNextSushi();
    }

    resize() {
        const container = document.getElementById('game-container');
        this.canvas.width = GAME_WIDTH;
        this.canvas.height = GAME_HEIGHT;
    }

    initInput() {
        const onInputStart = (e) => {
            if (this.gameState !== 'PLAYING' || !this.currentSushi) return;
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

        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault(); // Prevent scroll
            onInputStart(e.touches[0]);
        }, { passive: false });
        this.canvas.addEventListener('touchmove', (e) => {
            e.preventDefault(); // Prevent scroll
            onInputMove(e.touches[0]);
        }, { passive: false });
        this.canvas.addEventListener('touchend', (e) => {
            e.preventDefault();
            onInputEnd(e);
        }, { passive: false });
    }

    updateAim(e) {
        if (!this.currentSushi) return;

        const rect = this.canvas.getBoundingClientRect();
        const scaleX = this.canvas.width / rect.width;
        const clientX = e.clientX || e.pageX;

        let x = (clientX - rect.left) * scaleX;
        x = Math.max(this.currentSushi.radius, Math.min(GAME_WIDTH - this.currentSushi.radius, x));
        this.currentSushi.x = x;
    }

    spawnNextSushi() {
        if (this.gameState !== 'PLAYING') return;
        const type = this.nextSushiType;
        this.currentSushi = new Sushi(GAME_WIDTH / 2, 100, type, true);
        this.nextSushiType = Math.floor(Math.random() * 3);
        this.updateUI();
    }

    updateUI() {
        this.scoreElement.innerText = this.score;
        this.nextDisplayElement.innerText = SUSHI_TYPES[this.nextSushiType].name;
        this.nextDisplayElement.style.color = SUSHI_TYPES[this.nextSushiType].color;

        this.scoreElement.classList.remove('pulse');
        void this.scoreElement.offsetWidth;
        this.scoreElement.classList.add('pulse');
    }

    shoot() {
        if (!this.currentSushi) return;
        this.currentSushi.isStatic = false;
        this.currentSushi.vy = 5;
        this.sushis.push(this.currentSushi);
        this.currentSushi = null;

        this.audio.playShoot();

        setTimeout(() => this.spawnNextSushi(), 1000);
    }

    spawnParticles(x, y, color) {
        for (let i = 0; i < 10; i++) {
            this.particles.push(new Particle(x, y, color));
        }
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
                    if (s1.typeIndex === s2.typeIndex && s1.typeIndex < SUSHI_TYPES.length - 1) {
                        const newX = (s1.x + s2.x) / 2;
                        const newY = (s1.y + s2.y) / 2;
                        const newType = s1.typeIndex + 1;

                        s1.isMerged = true;
                        s2.isMerged = true;

                        this.score += SUSHI_TYPES[newType].score;
                        this.updateUI();
                        this.audio.playMerge(newType);
                        this.spawnParticles(newX, newY, SUSHI_TYPES[newType].color);

                        const newSushi = new Sushi(newX, newY, newType, false);
                        newSushi.vy = -2;
                        this.sushis.push(newSushi);
                        return;
                    } else {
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
        if (this.gameState !== 'PLAYING') return;
        let isOverflowing = false;

        for (const sushi of this.sushis) {
            const speed = Math.sqrt(sushi.vx * sushi.vx + sushi.vy * sushi.vy);
            if (sushi.y - sushi.radius < DEAD_LINE_Y && speed < 1.0) {
                isOverflowing = true;
                break;
            }
        }

        if (isOverflowing) {
            this.gameOverTimer++;
            if (this.gameOverTimer > 120) {
                this.triggerGameOver();
            }
        } else {
            this.gameOverTimer = 0;
        }
    }

    triggerGameOver() {
        this.gameState = 'GAMEOVER';
        this.audio.playGameOver();

        // Update High Score
        if (this.score > this.bestScore) {
            this.bestScore = this.score;
            localStorage.setItem('neonSushiBestScore', this.bestScore);
            this.bestScoreElement.innerText = this.bestScore;
        }

        this.gameOverOverlay.classList.remove('hidden');
    }

    loop() {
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

        this.particles = this.particles.filter(p => p.life > 0);
        this.particles.forEach(p => {
            p.update();
            p.draw(this.ctx);
        });

        this.sushis.forEach(sushi => {
            if (this.gameState === 'PLAYING') sushi.update();
            sushi.draw(this.ctx);
        });

        if (this.currentSushi) {
            this.currentSushi.draw(this.ctx);
            this.ctx.beginPath();
            this.ctx.moveTo(this.currentSushi.x, this.currentSushi.y);
            this.ctx.lineTo(this.currentSushi.x, GAME_HEIGHT);
            this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
            this.ctx.setLineDash([5, 5]);
            this.ctx.stroke();
            this.ctx.setLineDash([]);
        }

        if (this.gameState === 'PLAYING') {
            this.checkCollisions();
            this.checkGameOver();
        }

        requestAnimationFrame(this.loop);
    }
}

window.onload = () => {
    new Game();
};
