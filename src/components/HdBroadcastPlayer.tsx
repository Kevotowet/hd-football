import React, { useEffect, useRef, useState, useCallback } from 'react';
import Hls from 'hls.js';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  RotateCcw,
  RotateCw,
  Video,
  Link2,
  LayoutGrid,
  Settings2,
  X,
  Check,
  Tv,
} from 'lucide-react';
import { CameraAngle, FootballMatch, MatchEvent, StreamQuality } from '../types/football';
import { stadiumAudio } from '../utils/stadiumAudio';

interface HdBroadcastPlayerProps {
  match: FootballMatch;
  onOpenMultiView: () => void;
  compact?: boolean;
  externalMuted?: boolean;
}

interface SimPlayer {
  id: number;
  team: 'home' | 'away';
  number: number;
  name: string;
  baseX: number; // 0..100 pitch length
  baseY: number; // 0..100 pitch width
  x: number;
  y: number;
  vx: number;
  vy: number;
  role: 'gk' | 'def' | 'mid' | 'fwd';
}

const CAMERA_LABELS: { id: CameraAngle; label: string }[] = [
  { id: 'broadcast', label: 'Main TV' },
  { id: 'tactical', label: 'Tactical' },
  { id: 'spidercam', label: 'Spidercam' },
  { id: 'goalline', label: 'Goal-Line' },
];

const QUALITY_OPTIONS: { id: StreamQuality; label: string; bitrate: string }[] = [
  { id: '2160p', label: '4K UHD', bitrate: '24.5 Mbps' },
  { id: '1080p60', label: '1080p60 HDR', bitrate: '12.8 Mbps' },
  { id: '720p', label: '720p HD', bitrate: '5.4 Mbps' },
  { id: 'auto', label: 'Auto (1080p60)', bitrate: 'Adaptive' },
];

function createInitialPlayers(match: FootballMatch): SimPlayer[] {
  const homeSlots: [number, number, SimPlayer['role']][] = [
    [4, 50, 'gk'],
    [18, 16, 'def'], [16, 38, 'def'], [16, 62, 'def'], [18, 84, 'def'],
    [35, 25, 'mid'], [33, 50, 'mid'], [35, 75, 'mid'],
    [52, 18, 'fwd'], [56, 50, 'fwd'], [52, 82, 'fwd'],
  ];
  const awaySlots: [number, number, SimPlayer['role']][] = [
    [96, 50, 'gk'],
    [82, 16, 'def'], [84, 38, 'def'], [84, 62, 'def'], [82, 84, 'def'],
    [65, 25, 'mid'], [67, 50, 'mid'], [65, 75, 'mid'],
    [48, 18, 'fwd'], [44, 50, 'fwd'], [48, 82, 'fwd'],
  ];

  const players: SimPlayer[] = [];
  match.home.lineup.slice(0, 11).forEach((p, idx) => {
    const [bx, by, role] = homeSlots[idx] || [40, 50, 'mid'];
    players.push({
      id: idx,
      team: 'home',
      number: p.number,
      name: p.name,
      baseX: bx,
      baseY: by,
      x: bx,
      y: by,
      vx: 0,
      vy: 0,
      role,
    });
  });
  match.away.lineup.slice(0, 11).forEach((p, idx) => {
    const [bx, by, role] = awaySlots[idx] || [60, 50, 'mid'];
    players.push({
      id: 11 + idx,
      team: 'away',
      number: p.number,
      name: p.name,
      baseX: bx,
      baseY: by,
      x: bx,
      y: by,
      vx: 0,
      vy: 0,
      role,
    });
  });
  return players;
}

export const HdBroadcastPlayer: React.FC<HdBroadcastPlayerProps> = ({
  match,
  onOpenMultiView,
  compact = false,
  externalMuted = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [volume, setVolume] = useState(0.55);
  const [camera, setCamera] = useState<CameraAngle>('broadcast');
  const [quality, setQuality] = useState<StreamQuality>('1080p60');
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showQualityMenu, setShowQualityMenu] = useState(false);
  const [showSourceModal, setShowSourceModal] = useState(false);

  // External stream support (.m3u8 / .mp4 / .webm)
  const [customStreamUrl, setCustomStreamUrl] = useState('');
  const [activeStreamUrl, setActiveStreamUrl] = useState<string | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);

  // DVR timeline state in match seconds (0 to 5400)
  const liveMaxSeconds = Math.max(match.minute * 60 + 18, 60);
  const [currentSec, setCurrentSec] = useState<number>(
    match.status === 'replay' ? 1120 : liveMaxSeconds
  );
  const [goalBanner, setGoalBanner] = useState<{
    teamName: string;
    player: string;
    color: string;
  } | null>(null);
  const [hoveredEvent, setHoveredEvent] = useState<MatchEvent | null>(null);

  // Simulation mutable state ref for smooth 60fps canvas rendering
  const simRef = useRef({
    players: createInitialPlayers(match),
    ballX: 50,
    ballY: 50,
    ballZ: 0,
    ballVx: 0.45,
    ballVy: 0.18,
    ballVz: 0,
    camX: 50,
    camY: 50,
    trail: [] as { x: number; y: number; z: number }[],
    possession: 'home' as 'home' | 'away',
    lastKickTime: 0,
    netRipple: 0,
    netSide: 'right' as 'left' | 'right',
    choreoMode: 'open' as 'open' | 'attack_home' | 'attack_away' | 'goal_celebration',
    choreoTimer: 0,
  });

  // Reset simulation when match changes
  useEffect(() => {
    simRef.current.players = createInitialPlayers(match);
    simRef.current.ballX = 50;
    simRef.current.ballY = 50;
    simRef.current.trail = [];
    simRef.current.choreoMode = 'open';
    const startSec = match.status === 'replay' ? 60 : Math.max(match.minute * 60 + 18, 60);
    setCurrentSec(startSec);
    setGoalBanner(null);
    setActiveStreamUrl(null);
    setStreamError(null);
  }, [match]);

  // Handle Stadium Audio
  useEffect(() => {
    if (audioEnabled && !externalMuted && isPlaying && !activeStreamUrl) {
      stadiumAudio.start();
      stadiumAudio.setVolume(volume);
    } else {
      stadiumAudio.stop();
    }
    return () => {
      stadiumAudio.stop();
    };
  }, [audioEnabled, externalMuted, isPlaying, volume, activeStreamUrl]);

  // Handle HLS / MP4 external video stream
  useEffect(() => {
    const video = videoRef.current;
    if (!activeStreamUrl || !video) return;

    setStreamError(null);
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (activeStreamUrl.includes('.m3u8') && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hls.loadSource(activeStreamUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        video.play().catch(() => {});
      });
      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (data.fatal) {
          setStreamError('Unable to load external HLS stream. Check CORS or stream availability.');
        }
      });
      hlsRef.current = hls;
    } else {
      video.src = activeStreamUrl;
      video.play().catch(() => {});
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [activeStreamUrl]);

  // Match clock ticker
  useEffect(() => {
    if (!isPlaying || activeStreamUrl || match.status === 'upcoming') return;
    const interval = setInterval(() => {
      setCurrentSec((prev) => {
        const next = prev + playbackSpeed;
        return next > 5400 ? 5400 : next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, playbackSpeed, activeStreamUrl, match.status]);

  // Trigger choreographed highlight when seeking to a match event
  const jumpToEvent = useCallback(
    (evt: MatchEvent) => {
      setCurrentSec(evt.minute * 60);
      setIsPlaying(true);
      const sim = simRef.current;
      sim.trail = [];
      if (evt.type === 'goal') {
        sim.choreoMode = evt.team === 'home' ? 'attack_home' : 'attack_away';
        sim.choreoTimer = 180;
        sim.ballX = evt.team === 'home' ? 76 : 24;
        sim.ballY = 46;
        sim.ballVx = evt.team === 'home' ? 1.45 : -1.45;
        sim.ballVy = 0.15;
        sim.ballVz = 0.8;
        stadiumAudio.triggerRoar('goal');
        setGoalBanner({
          teamName: evt.team === 'home' ? match.home.name : match.away.name,
          player: evt.player,
          color: evt.team === 'home' ? match.home.primaryColor : match.away.primaryColor,
        });
        setTimeout(() => setGoalBanner(null), 4200);
      } else if (evt.type === 'save' || evt.type === 'chance') {
        sim.choreoMode = evt.team === 'home' ? 'attack_home' : 'attack_away';
        sim.choreoTimer = 120;
        sim.ballX = evt.team === 'home' ? 78 : 22;
        sim.ballY = 52;
        stadiumAudio.triggerRoar('chance');
      }
    },
    [match]
  );

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  // Main 60fps Broadcast Engine Canvas Render Loop
  useEffect(() => {
    if (activeStreamUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let tick = 0;

    const qualityScale =
      quality === '2160p' ? 2 : quality === '1080p60' ? 1.5 : quality === '720p' ? 1 : 1.5;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2) * (qualityScale / 1.5);
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const project = (
      px: number,
      py: number,
      pz: number,
      w: number,
      h: number,
      camX: number,
      camY: number
    ) => {
      if (camera === 'tactical') {
        const padX = w * 0.06;
        const padY = h * 0.1;
        const sx = padX + (px / 100) * (w - padX * 2);
        const sy = padY + (py / 100) * (h - padY * 2) - pz * 4;
        return { x: sx, y: sy, scale: 1 };
      }

      if (camera === 'goalline') {
        // Focus closely on whichever goal the ball is closer to
        const targetGoalX = camX > 50 ? 94 : 6;
        const relX = px - targetGoalX;
        const relY = py - 50;
        const depth = 0.55 + (py / 100) * 0.75;
        const sx = w * 0.5 + relX * (w * 0.018) * depth;
        const sy = h * 0.42 + relY * (h * 0.0085) - pz * 11 * depth;
        return { x: sx, y: sy, scale: depth * 1.25 };
      }

      if (camera === 'spidercam') {
        // Dynamic diagonal trailing aerial camera
        const nx = (px - camX) / 50;
        const ny = (py - camY) / 50;
        const depth = 0.72 + ny * 0.35;
        const sx = w * 0.5 + nx * w * 0.52 * depth - ny * w * 0.08;
        const sy = h * 0.52 + ny * h * 0.36 * depth - pz * 10 * depth;
        return { x: sx, y: sy, scale: depth * 1.08 };
      }

      // Default: Main Broadcast TV Cam (authentic elevated sideline trapezoid)
      const followX = camX * 0.65 + 50 * 0.35;
      const dx = (px - followX) / 50;
      const ny = py / 100; // 0 = far touchline, 1 = near touchline
      const perspective = 0.74 + ny * 0.44;
      const sx = w * 0.5 + dx * (w * 0.56) * perspective;
      const sy = h * 0.24 + ny * (h * 0.63) - pz * 10 * perspective;
      return { x: sx, y: sy, scale: perspective };
    };

    const stepSimulation = () => {
      const sim = simRef.current;
      const speedMult = playbackSpeed;

      if (match.status === 'upcoming') {
        // Gentle pre-match warm-up motion
        sim.camX = 50 + Math.sin(tick * 0.008) * 12;
        sim.camY = 50;
        return;
      }

      if (sim.netRipple > 0) {
        sim.netRipple = Math.max(0, sim.netRipple - 0.025 * speedMult);
      }

      // Update ball physics
      sim.ballX += sim.ballVx * speedMult;
      sim.ballY += sim.ballVy * speedMult;
      sim.ballZ += sim.ballVz * speedMult;

      if (sim.ballZ > 0) {
        sim.ballVz -= 0.055 * speedMult;
        if (sim.ballZ <= 0) {
          sim.ballZ = 0;
          sim.ballVz = Math.abs(sim.ballVz) > 0.25 ? Math.abs(sim.ballVz) * 0.45 : 0;
        }
      }

      // Friction
      sim.ballVx *= Math.pow(0.985, speedMult);
      sim.ballVy *= Math.pow(0.985, speedMult);

      // Trail
      sim.trail.push({ x: sim.ballX, y: sim.ballY, z: sim.ballZ });
      if (sim.trail.length > 14) sim.trail.shift();

      // Goal & boundary checks
      const inGoalMouthY = sim.ballY > 42 && sim.ballY < 58;
      if (sim.ballX >= 99.5 && inGoalMouthY) {
        sim.netRipple = 1;
        sim.netSide = 'right';
        sim.ballX = 99;
        sim.ballVx = -0.1;
        sim.ballVy *= 0.2;
        if (sim.choreoMode !== 'goal_celebration') {
          sim.choreoMode = 'goal_celebration';
          sim.choreoTimer = 95;
          stadiumAudio.triggerRoar('goal');
        }
      } else if (sim.ballX <= 0.5 && inGoalMouthY) {
        sim.netRipple = 1;
        sim.netSide = 'left';
        sim.ballX = 1;
        sim.ballVx = 0.1;
        sim.ballVy *= 0.2;
        if (sim.choreoMode !== 'goal_celebration') {
          sim.choreoMode = 'goal_celebration';
          sim.choreoTimer = 95;
          stadiumAudio.triggerRoar('goal');
        }
      } else {
        if (sim.ballX < 2 || sim.ballX > 98) {
          sim.ballX = Math.max(2, Math.min(98, sim.ballX));
          sim.ballVx = -sim.ballVx * 0.7;
        }
        if (sim.ballY < 3 || sim.ballY > 97) {
          sim.ballY = Math.max(3, Math.min(97, sim.ballY));
          sim.ballVy = -sim.ballVy * 0.7;
        }
      }

      if (sim.choreoTimer > 0) {
        sim.choreoTimer -= speedMult;
        if (sim.choreoTimer <= 0 && sim.choreoMode === 'goal_celebration') {
          sim.ballX = 50;
          sim.ballY = 50;
          sim.ballZ = 0;
          sim.ballVx = (Math.random() - 0.5) * 0.7;
          sim.ballVy = (Math.random() - 0.5) * 0.5;
          sim.choreoMode = 'open';
        }
      }

      // Smooth broadcast camera tracking
      sim.camX += (sim.ballX - sim.camX) * 0.06 * speedMult;
      sim.camY += (sim.ballY - sim.camY) * 0.06 * speedMult;

      // Update players
      const shiftX = (sim.ballX - 50) * 0.42;
      let nearestPlayer: SimPlayer | null = null;
      let minDist = 999;

      for (const p of sim.players) {
        let targetX = p.baseX;
        let targetY = p.baseY;

        if (p.role === 'gk') {
          targetX = p.team === 'home' ? 3.2 : 96.8;
          targetY = 50 + (sim.ballY - 50) * 0.24;
        } else {
          const teamBias = p.team === 'home' ? 1 : -1;
          const phaseShift = sim.possession === p.team ? 8 * teamBias : -6 * teamBias;
          targetX = Math.max(8, Math.min(92, p.baseX + shiftX + phaseShift));
          targetY = Math.max(
            6,
            Math.min(94, p.baseY + (sim.ballY - 50) * 0.28 + Math.sin(tick * 0.025 + p.id) * 4)
          );
        }

        const dx = targetX - p.x;
        const dy = targetY - p.y;
        p.vx = dx * 0.055;
        p.vy = dy * 0.055;

        const distToBall = Math.hypot(sim.ballX - p.x, sim.ballY - p.y);
        if (distToBall < minDist) {
          minDist = distToBall;
          nearestPlayer = p;
        }

        // Nearest non-GK player presses the ball
        if (distToBall < 14 && p.role !== 'gk' && sim.choreoMode !== 'goal_celebration') {
          p.vx += (sim.ballX - p.x) * 0.045;
          p.vy += (sim.ballY - p.y) * 0.045;
        }

        p.x += p.vx * speedMult;
        p.y += p.vy * speedMult;
      }

      // Pass or shoot when player reaches the ball
      if (
        nearestPlayer &&
        minDist < 2.8 &&
        tick - sim.lastKickTime > 22 &&
        sim.choreoMode !== 'goal_celebration'
      ) {
        sim.lastKickTime = tick;
        sim.possession = nearestPlayer.team;
        stadiumAudio.triggerKick();

        const attackingGoalX = nearestPlayer.team === 'home' ? 99 : 1;
        const distToGoal = Math.abs(attackingGoalX - sim.ballX);

        if (distToGoal < 28 && Math.random() < 0.65) {
          // Strike toward goal!
          const goalTargetY = 44 + Math.random() * 12;
          const angle = Math.atan2(goalTargetY - sim.ballY, attackingGoalX - sim.ballX);
          const power = 1.15 + Math.random() * 0.55;
          sim.ballVx = Math.cos(angle) * power;
          sim.ballVy = Math.sin(angle) * power;
          sim.ballVz = 0.35 + Math.random() * 0.45;
          stadiumAudio.triggerRoar('chance');
        } else {
          // Pass to an open teammate further upfield or across
          const teammates = sim.players.filter(
            (t) => t.team === nearestPlayer!.team && t.id !== nearestPlayer!.id && t.role !== 'gk'
          );
          const forwardCandidates = teammates.filter((t) =>
            nearestPlayer!.team === 'home' ? t.x > nearestPlayer!.x - 6 : t.x < nearestPlayer!.x + 6
          );
          const pool = forwardCandidates.length > 0 ? forwardCandidates : teammates;
          const receiver = pool[Math.floor(Math.random() * pool.length)];
          if (receiver) {
            const leadX = receiver.x + receiver.vx * 8;
            const leadY = receiver.y + receiver.vy * 8;
            const angle = Math.atan2(leadY - sim.ballY, leadX - sim.ballX);
            const dist = Math.hypot(leadX - sim.ballX, leadY - sim.ballY);
            const passSpeed = Math.min(1.25, Math.max(0.55, dist * 0.032));
            sim.ballVx = Math.cos(angle) * passSpeed;
            sim.ballVy = Math.sin(angle) * passSpeed;
            sim.ballVz = dist > 26 ? 0.45 : 0.06;
          }
        }
      }
    };

    const drawPitch = (w: number, h: number, camX: number, camY: number) => {
      // Stadium dark nocturnal sky + floodlight gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, '#05080F');
      bgGrad.addColorStop(0.28, '#0D1422');
      bgGrad.addColorStop(1, '#08120B');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // Stadium crowd stands behind far touchline (in broadcast / spidercam)
      if (camera !== 'tactical') {
        const standTop = project(0, -14, 0, w, h, camX, camY);
        const standRight = project(100, -14, 0, w, h, camX, camY);
        const pitchTopLeft = project(-5, 0, 0, w, h, camX, camY);
        const pitchTopRight = project(105, 0, 0, w, h, camX, camY);

        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, pitchTopRight.y);
        ctx.lineTo(0, pitchTopLeft.y);
        ctx.closePath();
        ctx.fill();

        // Subtle floodlight beams
        for (let i = 0; i < 4; i++) {
          const lx = w * (0.15 + i * 0.23);
          const beam = ctx.createRadialGradient(lx, h * 0.05, 4, lx, h * 0.12, w * 0.26);
          beam.addColorStop(0, 'rgba(226, 232, 240, 0.26)');
          beam.addColorStop(1, 'rgba(226, 232, 240, 0)');
          ctx.fillStyle = beam;
          ctx.fillRect(0, 0, w, h * 0.45);
        }

        // Animated crowd dots in upper stands
        const crowdRows = 4;
        for (let r = 0; r < crowdRows; r++) {
          const ry = pitchTopLeft.y - 12 - r * (h * 0.032);
          if (ry < 10) continue;
          for (let c = 0; c < 48; c++) {
            const cx = (c / 47) * w + (r % 2) * 8;
            const shimmer = Math.sin(tick * 0.05 + c * 1.7 + r * 3.1);
            ctx.fillStyle =
              shimmer > 0.94
                ? 'rgba(255,255,255,0.65)'
                : c % 3 === 0
                ? match.home.primaryColor + '55'
                : 'rgba(148, 163, 184, 0.22)';
            ctx.fillRect(cx, ry, 3, 3);
          }
        }

        // Digital LED perimeter boards
        const ledLeft = project(0, -1.8, 0, w, h, camX, camY);
        const ledRight = project(100, -1.8, 0, w, h, camX, camY);
        ctx.fillStyle = '#090D16';
        ctx.beginPath();
        ctx.moveTo(ledLeft.x, ledLeft.y);
        ctx.lineTo(ledRight.x, ledRight.y);
        ctx.lineTo(pitchTopRight.x, pitchTopRight.y);
        ctx.lineTo(pitchTopLeft.x, pitchTopLeft.y);
        ctx.closePath();
        ctx.fill();

        // Subtle emerald LED pulse along boards
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(standTop.x * 0 + ledLeft.x, (ledLeft.y + pitchTopLeft.y) / 2);
        ctx.lineTo(standRight.x * 0 + ledRight.x, (ledRight.y + pitchTopRight.y) / 2);
        ctx.stroke();
      }

      // Turf outer apron
      const tl = project(-4, -3, 0, w, h, camX, camY);
      const tr = project(104, -3, 0, w, h, camX, camY);
      const br = project(104, 103, 0, w, h, camX, camY);
      const bl = project(-4, 103, 0, w, h, camX, camY);

      ctx.fillStyle = '#144928';
      ctx.beginPath();
      ctx.moveTo(tl.x, tl.y);
      ctx.lineTo(tr.x, tr.y);
      ctx.lineTo(br.x, br.y);
      ctx.lineTo(bl.x, bl.y);
      ctx.closePath();
      ctx.fill();

      // Alternating mowed turf stripes (12 bands)
      const bands = 12;
      for (let i = 0; i < bands; i++) {
        const x1 = (i / bands) * 100;
        const x2 = ((i + 1) / bands) * 100;
        const p1 = project(x1, 0, 0, w, h, camX, camY);
        const p2 = project(x2, 0, 0, w, h, camX, camY);
        const p3 = project(x2, 100, 0, w, h, camX, camY);
        const p4 = project(x1, 100, 0, w, h, camX, camY);
        ctx.fillStyle = i % 2 === 0 ? '#196235' : '#1E6E3C';
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.lineTo(p4.x, p4.y);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp white pitch lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = Math.max(1.4, w * 0.0016);

      const drawPoly = (pts: [number, number][]) => {
        ctx.beginPath();
        pts.forEach(([px, py], idx) => {
          const p = project(px, py, 0, w, h, camX, camY);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.stroke();
      };

      // Touchlines & goal lines
      drawPoly([[0, 0], [100, 0], [100, 100], [0, 100], [0, 0]]);
      // Halfway line
      drawPoly([[50, 0], [50, 100]]);
      // Left penalty box & 6-yard box
      drawPoly([[0, 21], [16.5, 21], [16.5, 79], [0, 79]]);
      drawPoly([[0, 36.8], [5.5, 36.8], [5.5, 63.2], [0, 63.2]]);
      // Right penalty box & 6-yard box
      drawPoly([[100, 21], [83.5, 21], [83.5, 79], [100, 79]]);
      drawPoly([[100, 36.8], [94.5, 36.8], [94.5, 63.2], [100, 63.2]]);

      // Center circle
      ctx.beginPath();
      for (let a = 0; a <= 40; a++) {
        const rad = (a / 40) * Math.PI * 2;
        const cx = 50 + Math.cos(rad) * 9.15;
        const cy = 50 + Math.sin(rad) * 14.2;
        const p = project(cx, cy, 0, w, h, camX, camY);
        if (a === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();

      // 3D Goalposts & nets
      const drawGoal = (goalX: number, depthDir: number, ripple: number) => {
        const gBackX = goalX + depthDir * 2.4 + (ripple > 0 ? Math.sin(tick * 0.7) * ripple * 0.8 : 0);
        const pFLB = project(goalX, 42.5, 0, w, h, camX, camY);
        const pFRB = project(goalX, 57.5, 0, w, h, camX, camY);
        const pFLT = project(goalX, 42.5, 2.7, w, h, camX, camY);
        const pFRT = project(goalX, 57.5, 2.7, w, h, camX, camY);
        const pBLB = project(gBackX, 42.5, 0, w, h, camX, camY);
        const pBRB = project(gBackX, 57.5, 0, w, h, camX, camY);
        const pBLT = project(gBackX, 42.5, 2.5, w, h, camX, camY);
        const pBRT = project(gBackX, 57.5, 2.5, w, h, camX, camY);

        // Net fill
        ctx.fillStyle = ripple > 0 ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255, 255, 255, 0.12)';
        ctx.beginPath();
        ctx.moveTo(pFLT.x, pFLT.y);
        ctx.lineTo(pFRT.x, pFRT.y);
        ctx.lineTo(pBRT.x, pBRT.y);
        ctx.lineTo(pBRB.x, pBRB.y);
        ctx.lineTo(pBLB.x, pBLB.y);
        ctx.lineTo(pBLT.x, pBLT.y);
        ctx.closePath();
        ctx.fill();

        // Goal frame
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(2, w * 0.0024);
        ctx.beginPath();
        ctx.moveTo(pFLB.x, pFLB.y);
        ctx.lineTo(pFLT.x, pFLT.y);
        ctx.lineTo(pFRT.x, pFRT.y);
        ctx.lineTo(pFRB.x, pFRB.y);
        ctx.stroke();
      };

      const sim = simRef.current;
      drawGoal(0, -1, sim.netSide === 'left' ? sim.netRipple : 0);
      drawGoal(100, 1, sim.netSide === 'right' ? sim.netRipple : 0);
    };

    const drawEntities = (w: number, h: number) => {
      const sim = simRef.current;

      // Tactical passing lines when in tactical view
      if (camera === 'tactical') {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
        ctx.lineWidth = 1;
        const activeTeam = sim.possession;
        const teamPlayers = sim.players.filter((p) => p.team === activeTeam && p.role !== 'gk');
        for (let i = 0; i < teamPlayers.length - 1; i++) {
          const a = project(teamPlayers[i].x, teamPlayers[i].y, 0, w, h, sim.camX, sim.camY);
          const b = project(teamPlayers[i + 1].x, teamPlayers[i + 1].y, 0, w, h, sim.camX, sim.camY);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Sort players by Y for proper 3D painter overlap
      const sorted = [...sim.players].sort((a, b) => a.y - b.y);
      for (const p of sorted) {
        const club = p.team === 'home' ? match.home : match.away;
        const proj = project(p.x, p.y, 0, w, h, sim.camX, sim.camY);
        const radius = Math.max(6, w * 0.0082 * proj.scale);

        // Ground shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
        ctx.beginPath();
        ctx.ellipse(proj.x, proj.y + radius * 0.65, radius * 0.9, radius * 0.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Player body / kit disc
        ctx.fillStyle = p.role === 'gk' ? '#F59E0B' : club.primaryColor;
        ctx.strokeStyle = club.secondaryColor;
        ctx.lineWidth = Math.max(1.5, radius * 0.22);
        ctx.beginPath();
        ctx.arc(proj.x, proj.y - radius * 0.35, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Jersey number
        ctx.fillStyle = p.role === 'gk' ? '#0F172A' : club.textColor;
        ctx.font = `700 ${Math.max(8, Math.round(radius * 0.95))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(p.number), proj.x, proj.y - radius * 0.32);

        // Nameplate for closest players or tactical view
        const distBall = Math.hypot(sim.ballX - p.x, sim.ballY - p.y);
        if (distBall < 10 || camera === 'tactical') {
          ctx.fillStyle = 'rgba(7, 9, 13, 0.72)';
          ctx.font = `500 ${Math.max(8, Math.round(w * 0.0082))}px "Plus Jakarta Sans", sans-serif`;
          const labelW = ctx.measureText(p.name).width + 8;
          ctx.fillRect(proj.x - labelW / 2, proj.y + radius * 0.95, labelW, 13);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillText(p.name, proj.x, proj.y + radius * 0.95 + 7);
        }
      }

      // Ball trail
      if (sim.trail.length > 1) {
        for (let i = 1; i < sim.trail.length; i++) {
          const prev = project(sim.trail[i - 1].x, sim.trail[i - 1].y, sim.trail[i - 1].z, w, h, sim.camX, sim.camY);
          const curr = project(sim.trail[i].x, sim.trail[i].y, sim.trail[i].z, w, h, sim.camX, sim.camY);
          ctx.strokeStyle = `rgba(255, 255, 255, ${(i / sim.trail.length) * 0.42})`;
          ctx.lineWidth = Math.max(1.5, (i / sim.trail.length) * 4);
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
      }

      // Ball shadow & ball sphere
      const ballGround = project(sim.ballX, sim.ballY, 0, w, h, sim.camX, sim.camY);
      const ballPos = project(sim.ballX, sim.ballY, sim.ballZ, w, h, sim.camX, sim.camY);
      const ballR = Math.max(4, w * 0.0048 * ballPos.scale);

      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.ellipse(ballGround.x, ballGround.y, ballR * 1.1, ballR * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ballPos.x, ballPos.y, ballR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    const renderFrame = () => {
      if (isPlaying) {
        tick++;
        stepSimulation();
      }
      const w = canvas.width;
      const h = canvas.height;
      if (w > 0 && h > 0) {
        drawPitch(w, h, simRef.current.camX, simRef.current.camY);
        drawEntities(w, h);
      }
      animId = requestAnimationFrame(renderFrame);
    };

    animId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, [match, camera, quality, isPlaying, playbackSpeed, activeStreamUrl]);

  const formatMatchClock = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = Math.floor(secs % 60);
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const activeQualityMeta = QUALITY_OPTIONS.find((q) => q.id === quality) || QUALITY_OPTIONS[1];
  const isBehindLive = match.status === 'live' && liveMaxSeconds - currentSec > 15;

  const handleLoadExternalStream = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customStreamUrl.trim()) return;
    setActiveStreamUrl(customStreamUrl.trim());
    setShowSourceModal(false);
    setIsPlaying(true);
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full bg-[#05070B] overflow-hidden border border-slate-800/80 select-none ${
        isFullscreen ? 'rounded-none h-screen' : 'rounded-xl aspect-video'
      }`}
    >
      {/* Video Element for External HLS/MP4 Stream OR Built-in 60fps HD Broadcast Engine */}
      {activeStreamUrl ? (
        <video
          ref={videoRef}
          className="w-full h-full object-contain bg-black"
          controls={false}
          playsInline
          muted={!audioEnabled || externalMuted}
        />
      ) : (
        <canvas
          ref={canvasRef}
          className="w-full h-full block"
          aria-label={`Live HD broadcast of ${match.home.name} vs ${match.away.name}`}
        />
      )}

      {/* Pre-Match Studio Overlay for Upcoming Fixtures */}
      {match.status === 'upcoming' && !activeStreamUrl && (
        <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px] flex flex-col items-center justify-center p-6 text-center">
          <p className="text-xs font-medium text-emerald-400 tracking-wide mb-2">
            {match.leagueName} · {match.stage}
          </p>
          <h3 className="font-display text-3xl md:text-5xl font-bold text-white tracking-tight">
            {match.home.name} vs {match.away.name}
          </h3>
          <p className="text-sm text-slate-300 mt-2">
            {match.kickoffLabel} · {match.stadium}
          </p>
          <p className="text-xs text-slate-400 mt-4 max-w-md">
            Live stadium feed opens 30 minutes before kickoff. You can inspect confirmed lineups or load a custom stream source below.
          </p>
        </div>
      )}

      {/* External Stream Error State */}
      {streamError && (
        <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center p-6 text-center z-20">
          <p className="text-sm font-medium text-rose-400 mb-3">{streamError}</p>
          <button
            onClick={() => {
              setActiveStreamUrl(null);
              setStreamError(null);
            }}
            className="px-4 py-2 text-xs font-medium bg-emerald-500 text-slate-950 rounded-lg hover:bg-emerald-400 transition-colors"
          >
            Return to Broadcast Feed
          </button>
        </div>
      )}

      {/* Top Contrast Scrim */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/80 via-black/35 to-transparent" />

      {/* Top Broadcast HUD: Scorebug (Left) & Camera Angle Switcher (Right) */}
      <div className="absolute top-3 left-3 right-3 flex items-start justify-between gap-3 z-10">
        {/* Authentic TV Scorebug */}
        <div className="flex items-center bg-[#0B0F17]/90 backdrop-blur-md border border-white/10 rounded-lg overflow-hidden shadow-lg">
          <div className="flex items-center gap-2 px-2.5 py-1.5">
            <span
              className="w-1.5 h-4 rounded-xs shrink-0"
              style={{ backgroundColor: match.home.primaryColor }}
            />
            <span className="font-display font-bold text-sm tracking-wide text-white whitespace-nowrap">
              {match.home.shortName}
            </span>
          </div>
          <div className="px-2.5 py-1.5 bg-white/10 font-mono-tabular text-sm font-semibold text-white">
            {match.homeScore} - {match.awayScore}
          </div>
          <div className="flex items-center gap-2 px-2.5 py-1.5">
            <span className="font-display font-bold text-sm tracking-wide text-white whitespace-nowrap">
              {match.away.shortName}
            </span>
            <span
              className="w-1.5 h-4 rounded-xs shrink-0"
              style={{ backgroundColor: match.away.primaryColor }}
            />
          </div>
          <div className="px-2.5 py-1.5 bg-emerald-500 text-slate-950 font-mono-tabular text-xs font-bold whitespace-nowrap">
            {match.status === 'upcoming' ? 'PRE' : formatMatchClock(currentSec)}
          </div>
        </div>

        {/* Camera Angle Controls + Resolution Text */}
        {!compact && (
          <div className="hidden md:flex items-center gap-3">
            <span className="text-xs text-slate-300/90 font-mono-tabular whitespace-nowrap">
              {activeQualityMeta.label} · {activeQualityMeta.bitrate}
            </span>
            {!activeStreamUrl && (
              <div className="flex items-center gap-1 p-1 bg-[#0B0F17]/85 backdrop-blur-md border border-white/10 rounded-lg">
                {CAMERA_LABELS.map((cam) => (
                  <button
                    key={cam.id}
                    onClick={() => setCamera(cam.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      camera === cam.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Goal Celebration Broadcast Banner */}
      {goalBanner && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-5 py-2.5 rounded-lg bg-[#090D14]/95 border border-emerald-500/60 shadow-2xl">
          <span
            className="w-2.5 h-6 rounded-xs"
            style={{ backgroundColor: goalBanner.color }}
          />
          <div>
            <p className="font-display text-xl font-bold tracking-wide text-emerald-400 leading-none">
              GOAL · {goalBanner.teamName.toUpperCase()}
            </p>
            <p className="text-xs text-slate-200 mt-0.5">{goalBanner.player}</p>
          </div>
        </div>
      )}

      {/* Bottom Contrast Scrim & Transport Controls */}
      {!compact && (
        <div className="absolute inset-x-0 bottom-0 pt-10 pb-3 px-4 bg-gradient-to-t from-black/95 via-black/70 to-transparent z-10">
          {/* DVR Timeline Scrubber with Event Markers */}
          {!activeStreamUrl && match.status !== 'upcoming' && (
            <div className="relative mb-3 group">
              {hoveredEvent && (
                <div className="absolute -top-9 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded bg-[#0B0F17] border border-slate-700 text-xs text-slate-100 whitespace-nowrap shadow-lg pointer-events-none">
                  <span className="font-mono-tabular text-emerald-400 mr-1.5">
                    {hoveredEvent.minute}&apos;
                  </span>
                  {hoveredEvent.type.toUpperCase()} · {hoveredEvent.player}
                </div>
              )}

              <div className="relative h-5 flex items-center">
                <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-150"
                    style={{ width: `${Math.min(100, (currentSec / 5400) * 100)}%` }}
                  />
                </div>
                <input
                  type="range"
                  min={0}
                  max={5400}
                  value={currentSec}
                  onChange={(e) => setCurrentSec(Number(e.target.value))}
                  aria-label="Match DVR timeline"
                  className="broadcast-scrubber absolute inset-0 w-full h-5 opacity-90"
                />
                {/* Clickable Key Match Events */}
                {match.events
                  .filter((e) => e.minute > 0)
                  .map((evt) => {
                    const leftPct = Math.min(99, (evt.minute / 90) * 100);
                    const markerColor =
                      evt.type === 'goal'
                        ? 'bg-emerald-400 border-slate-950'
                        : evt.type === 'save'
                        ? 'bg-sky-400 border-slate-950'
                        : evt.type === 'card'
                        ? 'bg-amber-400 border-slate-950'
                        : 'bg-slate-200 border-slate-950';
                    return (
                      <button
                        key={evt.id}
                        type="button"
                        onClick={() => jumpToEvent(evt)}
                        onMouseEnter={() => setHoveredEvent(evt)}
                        onMouseLeave={() => setHoveredEvent(null)}
                        style={{ left: `${leftPct}%` }}
                        aria-label={`Jump to ${evt.minute} minute: ${evt.player}`}
                        className={`absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3 h-3 rounded-full border-2 hover:scale-125 transition-transform ${markerColor}`}
                      />
                    );
                  })}
              </div>
            </div>
          )}

          {/* Control Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Left Playback Group */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (activeStreamUrl && videoRef.current) {
                    if (videoRef.current.paused) {
                      videoRef.current.play();
                      setIsPlaying(true);
                    } else {
                      videoRef.current.pause();
                      setIsPlaying(false);
                    }
                  } else {
                    setIsPlaying((p) => !p);
                  }
                }}
                aria-label={isPlaying ? 'Pause broadcast' : 'Play broadcast'}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setCurrentSec((s) => Math.max(0, s - 15))}
                aria-label="Rewind 15 seconds"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-200 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setCurrentSec((s) => Math.min(5400, s + 15))}
                aria-label="Forward 15 seconds"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-200 transition-colors"
              >
                <RotateCw className="w-4 h-4" />
              </button>

              {/* Volume */}
              <div className="flex items-center gap-1.5 ml-1">
                <button
                  type="button"
                  onClick={() => setAudioEnabled((a) => !a)}
                  aria-label={audioEnabled ? 'Mute stadium audio' : 'Unmute stadium audio'}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-200 transition-colors"
                >
                  {audioEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={audioEnabled ? volume : 0}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setVolume(v);
                    if (v > 0 && !audioEnabled) setAudioEnabled(true);
                  }}
                  aria-label="Audio volume"
                  className="hidden sm:block w-16 accent-emerald-500 cursor-pointer"
                />
              </div>

              {/* Live Sync Button */}
              {match.status === 'live' && (
                <button
                  type="button"
                  onClick={() => {
                    setCurrentSec(liveMaxSeconds);
                    setIsPlaying(true);
                  }}
                  className={`ml-2 px-2.5 py-1 rounded text-xs font-semibold tracking-wide transition-colors whitespace-nowrap shrink-0 ${
                    isBehindLive
                      ? 'bg-white/15 text-slate-200 hover:bg-white/25'
                      : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
                  }`}
                >
                  {isBehindLive ? 'Go Live' : 'LIVE'}
                </button>
              )}
            </div>

            {/* Right Quality, Speed, Stream URL, Multi-View & Fullscreen */}
            <div className="flex items-center gap-1.5 relative">
              {/* Mobile Camera Switcher */}
              <select
                value={camera}
                onChange={(e) => setCamera(e.target.value as CameraAngle)}
                aria-label="Camera angle"
                className="md:hidden bg-white/10 text-xs text-white rounded-lg px-2 py-1.5 border border-white/10"
              >
                {CAMERA_LABELS.map((c) => (
                  <option key={c.id} value={c.id} className="bg-slate-900">
                    {c.label}
                  </option>
                ))}
              </select>

              {/* Playback Speed */}
              <button
                type="button"
                onClick={() =>
                  setPlaybackSpeed((s) => (s === 1 ? 1.5 : s === 1.5 ? 2 : s === 2 ? 0.5 : 1))
                }
                className="px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-xs font-mono-tabular text-slate-200 transition-colors whitespace-nowrap shrink-0"
                title="Playback speed"
              >
                {playbackSpeed}x
              </button>

              {/* Quality Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowQualityMenu((q) => !q)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
                >
                  <Settings2 className="w-3.5 h-3.5" />
                  <span>{quality === '2160p' ? '4K' : quality === 'auto' ? 'Auto' : 'HD'}</span>
                </button>

                {showQualityMenu && (
                  <div className="absolute right-0 bottom-11 w-52 bg-[#0E131C] border border-slate-700/80 rounded-lg shadow-2xl p-1.5 z-30">
                    <p className="px-2.5 py-1 text-[11px] font-medium text-slate-400">
                      Broadcast Resolution
                    </p>
                    {QUALITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setQuality(opt.id);
                          setShowQualityMenu(false);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs text-left hover:bg-white/10 transition-colors"
                      >
                        <span className="text-slate-100">{opt.label}</span>
                        <span className="flex items-center gap-1.5 text-slate-400 font-mono-tabular text-[11px]">
                          {opt.bitrate}
                          {quality === opt.id && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Stream Source URL */}
              <button
                type="button"
                onClick={() => setShowSourceModal(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeStreamUrl
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'hover:bg-white/10 text-slate-200'
                }`}
                title="Load external HLS or MP4 stream"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Stream URL</span>
              </button>

              {/* Multi-View */}
              <button
                type="button"
                onClick={onOpenMultiView}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-white/10 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap shrink-0"
                title="Open 4-screen Multi-View"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Multi-View</span>
              </button>

              {/* Fullscreen */}
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-200 transition-colors"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Stream URL Modal */}
      {showSourceModal && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-40">
          <div className="w-full max-w-md bg-[#0E131C] border border-slate-700 rounded-xl p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Tv className="w-4 h-4 text-emerald-400" />
                <h4 className="font-display text-xl font-bold text-white">
                  Load External HD Stream
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowSourceModal(false)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              Paste a direct HLS (.m3u8), MP4, or WebM broadcast feed URL to play inside the Matchday HD theater, or switch back to the multi-angle live engine anytime.
            </p>
            <form onSubmit={handleLoadExternalStream} className="space-y-3">
              <input
                type="url"
                value={customStreamUrl}
                onChange={(e) => setCustomStreamUrl(e.target.value)}
                placeholder="https://example.com/live/match.m3u8"
                required
                className="w-full px-3 py-2.5 text-sm bg-[#07090D] border border-slate-700 rounded-lg text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <div className="flex items-center justify-between gap-2 pt-1">
                {activeStreamUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveStreamUrl(null);
                      setShowSourceModal(false);
                    }}
                    className="px-3 py-2 text-xs font-medium text-slate-300 hover:text-white transition-colors"
                  >
                    Use Built-in Broadcast
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                    <Video className="w-3.5 h-3.5" /> HLS.js &amp; HTML5 Video ready
                  </span>
                )}
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-emerald-500 text-slate-950 rounded-lg hover:bg-emerald-400 transition-colors whitespace-nowrap"
                >
                  Load Stream
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
