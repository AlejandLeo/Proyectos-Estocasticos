// Simulación de partículas brownianas con colisiones
class ParticleSimulation {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.particles = [];
        this.animationId = null;
        
        this.setupCanvas();
        this.createParticles();
    }
    
    setupCanvas() {
        // Usar todo el espacio disponible
        const container = this.canvas.parentElement;
        this.canvas.width = container.clientWidth - 40; // Menos padding
        this.canvas.height = 350; // Más alto para llenar el espacio
        this.ctx.fillStyle = '#1a1a1a';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    }
    
    createParticles() {
        const particleCount = 50; // Más partículas
        
        for (let i = 0; i < particleCount; i++) {
            this.particles.push({
                x: Math.random() * this.canvas.width,
                y: Math.random() * this.canvas.height,
                radius: Math.random() * 4 + 3, // Tamaños variados
                speedX: (Math.random() - 0.5) * 3,
                speedY: (Math.random() - 0.5) * 3,
                color: this.getRandomColor(),
                mass: Math.random() * 2 + 1 // Masa para colisiones realistas
            });
        }
    }
    
    getRandomColor() {
        const colors = [
            '#4CAF50', '#2196F3', '#FF9800', '#E91E63', 
            '#9C27B0', '#00BCD4', '#8BC34A', '#FF5722',
            '#795548', '#607D8B', '#F44336', '#3F51B5',
            '#009688', '#CDDC39', '#FFC107', '#9E9E9E'
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }
    
    checkCollisions() {
        for (let i = 0; i < this.particles.length; i++) {
            for (let j = i + 1; j < this.particles.length; j++) {
                const p1 = this.particles[i];
                const p2 = this.particles[j];
                
                // Calcular distancia entre partículas
                const dx = p1.x - p2.x;
                const dy = p1.y - p2.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                // Verificar colisión
                if (distance < p1.radius + p2.radius) {
                    // Colisión elástica simple
                    const angle = Math.atan2(dy, dx);
                    const sin = Math.sin(angle);
                    const cos = Math.cos(angle);
                    
                    // Rotar velocidades
                    const vx1 = p1.speedX * cos + p1.speedY * sin;
                    const vy1 = p1.speedY * cos - p1.speedX * sin;
                    const vx2 = p2.speedX * cos + p2.speedY * sin;
                    const vy2 = p2.speedY * cos - p2.speedX * sin;
                    
                    // Colisión elástica (conservación de momento)
                    const finalVx1 = ((p1.mass - p2.mass) * vx1 + 2 * p2.mass * vx2) / (p1.mass + p2.mass);
                    const finalVx2 = ((p2.mass - p1.mass) * vx2 + 2 * p1.mass * vx1) / (p1.mass + p2.mass);
                    
                    // Rotar velocidades de vuelta
                    p1.speedX = finalVx1 * cos - vy1 * sin;
                    p1.speedY = vy1 * cos + finalVx1 * sin;
                    p2.speedX = finalVx2 * cos - vy2 * sin;
                    p2.speedY = vy2 * cos + finalVx2 * sin;
                    
                    // Separar partículas para evitar solapamiento
                    const overlap = (p1.radius + p2.radius - distance) / 2;
                    p1.x += overlap * cos;
                    p1.y += overlap * sin;
                    p2.x -= overlap * cos;
                    p2.y -= overlap * sin;
                    
                    // Efecto visual de colisión
                    this.drawCollisionEffect(p1.x, p1.y);
                }
            }
        }
    }
    
    drawCollisionEffect(x, y) {
        // Efecto visual breve para colisiones
        this.ctx.beginPath();
        this.ctx.arc(x, y, 8, 0, Math.PI * 2);
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
        this.ctx.fill();
    }
    
    drawParticles() {
        // Limpiar canvas con fondo semi-transparente para efecto de estela
        this.ctx.fillStyle = 'rgba(26, 26, 26, 0.08)';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // Dibujar partículas
        this.particles.forEach(particle => {
            // Sombra/brillo
            this.ctx.beginPath();
            this.ctx.arc(particle.x, particle.y, particle.radius + 2, 0, Math.PI * 2);
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
            this.ctx.fill();
            
            // Partícula principal
            this.ctx.beginPath();
            this.ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
            this.ctx.fillStyle = particle.color;
            this.ctx.fill();
            
            // Efecto de brillo interno
            this.ctx.beginPath();
            this.ctx.arc(
                particle.x - particle.radius * 0.3, 
                particle.y - particle.radius * 0.3, 
                particle.radius * 0.5, 
                0, 
                Math.PI * 2
            );
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            this.ctx.fill();
            
            // Destello de movimiento
            if (Math.abs(particle.speedX) > 0.5 || Math.abs(particle.speedY) > 0.5) {
                this.ctx.beginPath();
                this.ctx.moveTo(particle.x, particle.y);
                this.ctx.lineTo(
                    particle.x - particle.speedX * 2,
                    particle.y - particle.speedY * 2
                );
                this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
                this.ctx.lineWidth = 1;
                this.ctx.stroke();
            }
        });
        
        // Dibujar conexiones entre partículas cercanas
        this.drawConnections();
    }
    
    drawConnections() {
        for (let i = 0; i < this.particles.length; i++) {
            for (let j = i + 1; j < this.particles.length; j++) {
                const p1 = this.particles[i];
                const p2 = this.particles[j];
                
                const dx = p1.x - p2.x;
                const dy = p1.y - p2.y;
                const distance = Math.sqrt(dx * dx + dy * dy);
                
                // Dibujar línea si las partículas están cerca
                if (distance < 100) {
                    const opacity = 1 - (distance / 100);
                    this.ctx.beginPath();
                    this.ctx.moveTo(p1.x, p1.y);
                    this.ctx.lineTo(p2.x, p2.y);
                    this.ctx.strokeStyle = `rgba(255, 255, 255, ${opacity * 0.2})`;
                    this.ctx.lineWidth = 0.5;
                    this.ctx.stroke();
                }
            }
        }
    }
    
    updateParticles() {
        // Aplicar movimiento browniano
        this.particles.forEach(particle => {
            // Movimiento browniano (aleatorio)
            particle.speedX += (Math.random() - 0.5) * 0.5;
            particle.speedY += (Math.random() - 0.5) * 0.5;
            
            // Limitar velocidad máxima
            const maxSpeed = 4;
            particle.speedX = Math.max(-maxSpeed, Math.min(maxSpeed, particle.speedX));
            particle.speedY = Math.max(-maxSpeed, Math.min(maxSpeed, particle.speedY));
            
            // Actualizar posición
            particle.x += particle.speedX;
            particle.y += particle.speedY;
            
            // Rebote en los bordes con amortiguación
            if (particle.x < particle.radius) {
                particle.x = particle.radius;
                particle.speedX *= -0.9;
            } else if (particle.x > this.canvas.width - particle.radius) {
                particle.x = this.canvas.width - particle.radius;
                particle.speedX *= -0.9;
            }
            
            if (particle.y < particle.radius) {
                particle.y = particle.radius;
                particle.speedY *= -0.9;
            } else if (particle.y > this.canvas.height - particle.radius) {
                particle.y = this.canvas.height - particle.radius;
                particle.speedY *= -0.9;
            }
            
            // Fricción suave
            particle.speedX *= 0.995;
            particle.speedY *= 0.995;
        });
        
        // Verificar colisiones entre partículas
        this.checkCollisions();
    }
    
    animate() {
        this.drawParticles();
        this.updateParticles();
        this.animationId = requestAnimationFrame(() => this.animate());
    }
    
    stop() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
        }
    }
    
    restart() {
        this.stop();
        this.particles = [];
        this.setupCanvas();
        this.createParticles();
        this.animate();
    }
}

let particleSimulation;

function initParticles() {
    particleSimulation = new ParticleSimulation('particles-canvas');
    particleSimulation.animate();
}

function restartParticles() {
    if (particleSimulation) {
        particleSimulation.restart();
    }
}

// Pausar la animación cuando la pestaña no está visible
document.addEventListener('visibilitychange', function() {
    if (document.hidden) {
        if (particleSimulation) {
            particleSimulation.stop();
        }
    } else {
        if (particleSimulation) {
            particleSimulation.animate();
        }
    }
});

// Redimensionar canvas cuando cambia el tamaño de la ventana
window.addEventListener('resize', function() {
    if (particleSimulation) {
        particleSimulation.restart();
    }
});