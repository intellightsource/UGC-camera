
import React, { useEffect, useRef } from 'react';

interface ConfettiProps {
  trigger?: number;
}

const Confetti: React.FC<ConfettiProps> = ({ trigger = 0 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<any[]>([]);
  const animationFrameId = useRef<number | null>(null);

  // Handle Resize
  useEffect(() => {
    const handleResize = () => {
        if (canvasRef.current) {
            canvasRef.current.width = window.innerWidth;
            canvasRef.current.height = window.innerHeight;
        }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Animation Loop
  const animate = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const gravity = 0.15;

      // Update and Draw Particles
      particlesRef.current.forEach(p => {
        p.vy += gravity * 0.1;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6); 
        ctx.restore();
      });

      // Remove particles that have fallen far below the screen
      particlesRef.current = particlesRef.current.filter(p => p.y < canvas.height + 50);

      // Continue animation if particles exist
      if (particlesRef.current.length > 0) {
        animationFrameId.current = requestAnimationFrame(animate);
      } else {
        animationFrameId.current = null;
        ctx.clearRect(0, 0, canvas.width, canvas.height); // Ensure clean slate
      }
  };

  // Trigger Burst
  useEffect(() => {
    if (trigger === 0) return; // Skip on initial mount if 0

    const canvas = canvasRef.current;
    if (!canvas) return;

    const particleCount = 150;
    // Brand Colors: Magenta (#CE3BF9), Purple, White
    const colors = ['#CE3BF9', '#A855F7', '#FFFFFF']; 
    
    // Add new batch of particles to existing array (supports overlapping bursts)
    for (let i = 0; i < particleCount; i++) {
      particlesRef.current.push({
        x: Math.random() * canvas.width,
        y: Math.random() * -canvas.height * 0.5 - 50, // Start above screen
        vx: (Math.random() - 0.5) * 3, 
        vy: Math.random() * 3 + 2, 
        size: Math.random() * 8 + 4,
        color: colors[Math.floor(Math.random() * colors.length)],
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 5
      });
    }

    // Start animation loop if not already running
    if (!animationFrameId.current) {
      animate();
    }
  }, [trigger]);

  // Cleanup
  useEffect(() => {
      return () => {
          if (animationFrameId.current) {
              cancelAnimationFrame(animationFrameId.current);
          }
      };
  }, []);

  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-[100]" />;
};

export default Confetti;
