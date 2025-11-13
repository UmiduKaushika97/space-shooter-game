class SpaceShooter3D {
    constructor() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setClearColor(0x000011);
        document.getElementById('gameContainer').appendChild(this.renderer.domElement);
        
        this.player = null;
        this.bullets = [];
        this.enemies = [];
        this.stars = [];
        this.explosions = [];
        
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.gameOver = false;
        this.keys = {};
        this.touch = { left: false, right: false, up: false, down: false, shoot: false };
        
        this.enemySpawnTimer = 0;
        this.enemySpawnRate = 120;
        this.shootCooldown = 0;
        
        this.init();
        this.setupControls();
        this.animate();
    }
    
    init() {
        this.camera.position.z = 10;
        
        // Lighting
        const ambientLight = new THREE.AmbientLight(0x404040, 0.4);
        this.scene.add(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
        directionalLight.position.set(0, 0, 1);
        this.scene.add(directionalLight);
        
        // Player ship
        const playerGeometry = new THREE.ConeGeometry(0.3, 1.2, 4);
        const playerMaterial = new THREE.MeshLambertMaterial({ color: 0x00ff00 });
        this.player = new THREE.Mesh(playerGeometry, playerMaterial);
        this.player.position.set(0, -4, 0);
        this.scene.add(this.player);
        
        // Create starfield
        this.createStars();
        
        // Mobile detection
        if (/Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
            document.getElementById('mobileControls').style.display = 'flex';
        }
    }
    
    createStars() {
        for (let i = 0; i < 300; i++) {
            const starGeometry = new THREE.SphereGeometry(0.02, 4, 4);
            const starMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
            const star = new THREE.Mesh(starGeometry, starMaterial);
            star.position.set(
                (Math.random() - 0.5) * 50,
                (Math.random() - 0.5) * 50,
                (Math.random() - 0.5) * 50
            );
            this.stars.push(star);
            this.scene.add(star);
        }
    }
    
    setupControls() {
        // Keyboard
        document.addEventListener('keydown', (e) => {
            this.keys[e.code] = true;
            if (e.code === 'Space' && this.gameOver) {
                this.restart();
            }
        });
        
        document.addEventListener('keyup', (e) => {
            this.keys[e.code] = false;
        });
        
        // Mobile controls
        ['leftBtn', 'rightBtn', 'upBtn', 'downBtn'].forEach(id => {
            const btn = document.getElementById(id);
            btn.addEventListener('touchstart', (e) => {
                e.preventDefault();
                this.touch[id.replace('Btn', '')] = true;
            });
            btn.addEventListener('touchend', (e) => {
                e.preventDefault();
                this.touch[id.replace('Btn', '')] = false;
            });
        });
        
        document.getElementById('shootBtn').addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.touch.shoot = true;
        });
        document.getElementById('shootBtn').addEventListener('touchend', (e) => {
            e.preventDefault();
            this.touch.shoot = false;
        });
        
        // Touch to restart
        this.renderer.domElement.addEventListener('touchstart', (e) => {
            if (this.gameOver) {
                e.preventDefault();
                this.restart();
            }
        });
        
        // Resize
        window.addEventListener('resize', () => {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });
    }
    
    update() {
        if (this.gameOver) return;
        
        // Player movement
        const speed = 0.15;
        if (this.keys['ArrowLeft'] || this.touch.left) {
            this.player.position.x = Math.max(this.player.position.x - speed, -8);
        }
        if (this.keys['ArrowRight'] || this.touch.right) {
            this.player.position.x = Math.min(this.player.position.x + speed, 8);
        }
        if (this.keys['ArrowUp'] || this.touch.up) {
            this.player.position.y = Math.min(this.player.position.y + speed, 4);
        }
        if (this.keys['ArrowDown'] || this.touch.down) {
            this.player.position.y = Math.max(this.player.position.y - speed, -4);
        }
        
        // Player rotation
        this.player.rotation.z = -this.player.position.x * 0.1;
        
        // Shooting
        if (this.shootCooldown > 0) this.shootCooldown--;
        if ((this.keys['Space'] || this.touch.shoot) && this.shootCooldown <= 0) {
            this.shoot();
            this.shootCooldown = 10;
        }
        
        // Update bullets
        this.bullets = this.bullets.filter(bullet => {
            bullet.position.y += 0.5;
            if (bullet.position.y > 15) {
                this.scene.remove(bullet);
                return false;
            }
            return true;
        });
        
        // Spawn enemies
        this.enemySpawnTimer++;
        if (this.enemySpawnTimer >= this.enemySpawnRate) {
            this.spawnEnemy();
            this.enemySpawnTimer = 0;
        }
        
        // Update enemies
        this.enemies = this.enemies.filter(enemy => {
            enemy.position.y -= 0.1 + this.level * 0.02;
            enemy.rotation.z += 0.05;
            if (enemy.position.y < -10) {
                this.scene.remove(enemy);
                return false;
            }
            return true;
        });
        
        // Update stars
        this.stars.forEach(star => {
            star.position.z += 0.05;
            if (star.position.z > 25) {
                star.position.z = -25;
            }
        });
        
        // Update explosions
        this.explosions = this.explosions.filter(explosion => {
            explosion.scale.multiplyScalar(1.1);
            explosion.material.opacity -= 0.05;
            if (explosion.material.opacity <= 0) {
                this.scene.remove(explosion);
                return false;
            }
            return true;
        });
        
        this.checkCollisions();
        this.updateLevel();
        this.updateUI();
    }
    
    shoot() {
        const bulletGeometry = new THREE.SphereGeometry(0.05, 6, 6);
        const bulletMaterial = new THREE.MeshBasicMaterial({ color: 0xffff00 });
        const bullet = new THREE.Mesh(bulletGeometry, bulletMaterial);
        bullet.position.copy(this.player.position);
        bullet.position.y += 0.8;
        this.bullets.push(bullet);
        this.scene.add(bullet);
    }
    
    spawnEnemy() {
        const enemyGeometry = new THREE.OctahedronGeometry(0.4);
        const enemyMaterial = new THREE.MeshLambertMaterial({ color: 0xff0000 });
        const enemy = new THREE.Mesh(enemyGeometry, enemyMaterial);
        enemy.position.set(
            (Math.random() - 0.5) * 16,
            10,
            0
        );
        this.enemies.push(enemy);
        this.scene.add(enemy);
    }
    
    createExplosion(position) {
        const explosionGeometry = new THREE.SphereGeometry(0.5, 8, 8);
        const explosionMaterial = new THREE.MeshBasicMaterial({ 
            color: 0xff6600, 
            transparent: true, 
            opacity: 1 
        });
        const explosion = new THREE.Mesh(explosionGeometry, explosionMaterial);
        explosion.position.copy(position);
        this.explosions.push(explosion);
        this.scene.add(explosion);
    }
    
    checkCollisions() {
        // Bullet-Enemy collisions
        for (let i = this.bullets.length - 1; i >= 0; i--) {
            for (let j = this.enemies.length - 1; j >= 0; j--) {
                if (this.bullets[i] && this.enemies[j] && 
                    this.bullets[i].position.distanceTo(this.enemies[j].position) < 0.6) {
                    
                    this.createExplosion(this.enemies[j].position);
                    this.scene.remove(this.bullets[i]);
                    this.scene.remove(this.enemies[j]);
                    this.bullets.splice(i, 1);
                    this.enemies.splice(j, 1);
                    this.score += 10 * this.level;
                    break;
                }
            }
        }
        
        // Player-Enemy collisions
        for (let i = this.enemies.length - 1; i >= 0; i--) {
            if (this.player.position.distanceTo(this.enemies[i].position) < 0.8) {
                this.createExplosion(this.enemies[i].position);
                this.scene.remove(this.enemies[i]);
                this.enemies.splice(i, 1);
                this.lives--;
                
                if (this.lives <= 0) {
                    this.endGame();
                }
            }
        }
    }
    
    updateLevel() {
        const newLevel = Math.floor(this.score / 100) + 1;
        if (newLevel > this.level) {
            this.level = newLevel;
            this.enemySpawnRate = Math.max(60, 120 - this.level * 10);
        }
    }
    
    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('lives').textContent = this.lives;
        document.getElementById('level').textContent = this.level;
    }
    
    endGame() {
        this.gameOver = true;
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('gameOver').style.display = 'block';
    }
    
    restart() {
        this.gameOver = false;
        this.score = 0;
        this.lives = 3;
        this.level = 1;
        this.enemySpawnTimer = 0;
        this.enemySpawnRate = 120;
        this.shootCooldown = 0;
        
        // Clear objects
        this.bullets.forEach(bullet => this.scene.remove(bullet));
        this.enemies.forEach(enemy => this.scene.remove(enemy));
        this.explosions.forEach(explosion => this.scene.remove(explosion));
        this.bullets = [];
        this.enemies = [];
        this.explosions = [];
        
        // Reset player
        this.player.position.set(0, -4, 0);
        this.player.rotation.z = 0;
        
        document.getElementById('gameOver').style.display = 'none';
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        this.update();
        this.renderer.render(this.scene, this.camera);
    }
}

// Start the game
window.addEventListener('load', () => {
    new SpaceShooter3D();
});