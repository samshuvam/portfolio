import { useState } from 'react';
import { ArrowLeftIcon, ArrowRightIcon, StackIcon } from '@phosphor-icons/react';
import { sound } from '../../lib/sound';
import { localDigits, useLang } from '../../i18n';

// Reel 00:07-00:08 (KNOB) & 00:11-00:12 (AquaFuturo) 3D Floating Hardware Stage:
// Cycle between 3 exploded 3D hardware assemblies with interactive 3D pointer tilt.

const ARTIFACTS = [
  {
    id: 'phone',
    code: '01',
    name: 'FLAGSHIP TEARDOWN',
    spec: '6-Layer Isometric Stack · NPU + Vapor Chamber',
    layers: [
      { id: 'glass', label: 'Ceramic Shield Glass' },
      { id: 'display', label: '120Hz LTPO OLED' },
      { id: 'frame', label: 'CNC Titanium Mid-Frame' },
      { id: 'board', label: 'SoC + On-Device NPU' },
      { id: 'battery', label: 'Silicon-Carbon Cell' },
      { id: 'back', label: 'Triple Optics Array' },
    ],
  },
  {
    id: 'knob',
    code: '02',
    name: 'CNC HAPTIC KNOB-01',
    spec: 'Magnetic Hall-Effect Detent · 256-Step Encoder',
    layers: [
      { id: 'glass', label: 'Sapphire Top Cap' },
      { id: 'display', label: 'Circular OLED Crown' },
      { id: 'frame', label: 'Knurled 6061 Aluminum' },
      { id: 'board', label: 'BLDC Haptic Stator PCB' },
      { id: 'battery', label: 'Neodymium Multipole Ring' },
      { id: 'back', label: 'Anodized Base Plate' },
    ],
  },
  {
    id: 'fcu',
    code: '03',
    name: '4D eVTOL FCU-NODE',
    spec: 'Triple-Redundant IMU · <250ms Corridor Telemetry',
    layers: [
      { id: 'glass', label: 'Carbon EMI Radome' },
      { id: 'display', label: 'L1/L5 RTK Patch Array' },
      { id: 'frame', label: 'Magnesium Heat Spreader' },
      { id: 'board', label: 'Dual Flight Computer' },
      { id: 'battery', label: 'Backup Supercap Bank' },
      { id: 'back', label: 'Vibration Isolator Mount' },
    ],
  },
];

export default function ExplodedPhone() {
  const [open, setOpen] = useState(true);
  const [idx, setIdx] = useState(0);
  const [tilt, setTilt] = useState({ rx: 56, rz: -34 });
  const lang = useLang();

  const item = ARTIFACTS[idx];

  const cycle = (dir) => {
    sound.click();
    setIdx((prev) => (prev + dir + ARTIFACTS.length) % ARTIFACTS.length);
  };

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const nx = (e.clientX - r.left) / r.width - 0.5;
    const ny = (e.clientY - r.top) / r.height - 0.5;
    setTilt({
      rx: 56 - ny * 22,
      rz: -34 + nx * 28,
    });
  };

  const onLeave = () => {
    setTilt({ rx: 56, rz: -34 });
  };

  return (
    <div className="hw-stage" onPointerMove={onMove} onPointerLeave={onLeave}>
      <div className="hw-stage-top">
        <span className="hw-counter">
          {localDigits(item.code, lang)} / {localDigits('03', lang)}
        </span>
        <div className="hw-nav">
          <button
            type="button"
            className="hw-nav-btn"
            aria-label="Previous hardware model"
            onClick={() => cycle(-1)}
          >
            <ArrowLeftIcon size={13} weight="bold" />
          </button>
          <button
            type="button"
            className="hw-nav-btn"
            aria-label="Next hardware model"
            onClick={() => cycle(1)}
          >
            <ArrowRightIcon size={13} weight="bold" />
          </button>
          <button
            type="button"
            className={`hw-nav-btn ${open ? 'is-on' : ''}`}
            aria-pressed={open}
            aria-label={open ? 'Assemble layers' : 'Explode layers'}
            title={open ? 'Collapse stack' : 'Explode stack'}
            onClick={() => {
              sound.click();
              setOpen((v) => !v);
            }}
          >
            <StackIcon size={13} weight="bold" />
          </button>
        </div>
      </div>

      <button
        type="button"
        className={`phone phone--${item.id} ${open ? 'is-open' : ''}`}
        onClick={() => {
          sound.click();
          setOpen(!open);
        }}
        aria-pressed={open}
        aria-label={open ? 'Put hardware layers back together' : 'Explode hardware into layers'}
      >
        <span
          className="phone-stack"
          aria-hidden="true"
          style={{
            transform: `rotateX(${tilt.rx.toFixed(1)}deg) rotateZ(${tilt.rz.toFixed(1)}deg) translateZ(${open ? '-18px' : '0px'})`,
          }}
        >
          {item.layers.map((l, i) => (
            <span key={l.id} className={`phone-layer layer-${l.id}`} style={{ '--i': i }}>
              {l.id === 'board' && (
                <>
                  <i className="chip chip-soc" />
                  <i className="chip chip-ram" />
                  <i className="chip chip-a" />
                  <i className="chip chip-b" />
                </>
              )}
              {l.id === 'back' && (
                <span className="cam">
                  <i />
                  <i />
                  <i />
                </span>
              )}
              <b className="phone-label">{l.label}</b>
            </span>
          ))}
        </span>
      </button>

      <div className="hw-stage-foot">
        <strong className="hw-name">{item.name}</strong>
        <span className="hw-spec">{item.spec}</span>
      </div>
    </div>
  );
}
