import { AnimatePresence, motion } from 'motion/react';

export type StoryStepKey = 'ingest' | 'detect' | 'correlate' | 'explain' | 'respond';

export function StoryStageVisual({ step }: { step: StoryStepKey }) {
  return (
    <div className="relative flex h-[320px] w-full items-center justify-center overflow-hidden border border-[#26262B] bg-[#0B0B0E] p-6 md:h-[380px]">
      {/* Subtle corner crosshairs */}
      <span className="absolute left-3 top-3 font-mono text-[10px] text-[#8E8E96]">
        {step.toUpperCase()}
      </span>
      <span className="absolute right-3 top-3 font-mono text-[10px] text-[#FF4A0A]">
        STEP · {['01', '02', '03', '04', '05'][['ingest', 'detect', 'correlate', 'explain', 'respond'].indexOf(step)]}/05
      </span>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="flex h-full w-full items-center justify-center"
        >
          {step === 'ingest' && (
            <svg viewBox="0 0 380 220" className="h-full w-full max-w-[400px]" aria-hidden="true">
              {['IdP Audit', 'EDR', 'DB Audit', 'VPN GW', 'Cloud', 'Egress'].map((lbl, idx) => {
                const y = 32 + idx * 31;
                return (
                  <g key={lbl}>
                    <text x="8" y={y + 4} fill="#8E8E96" fontSize="10" fontFamily="JetBrains Mono">
                      {lbl}
                    </text>
                    <line x1="86" y1={y} x2="290" y2={110} stroke="#26262B" strokeWidth="1" />
                    <rect x={110 + (idx % 3) * 28} y={y - 3} width="12" height="6" fill={idx % 2 === 0 ? '#E9E9EC' : '#FF4A0A'} />
                    <rect x={190 + (idx % 2) * 18} y={y + (110 - y) * 0.45 - 2} width="8" height="4" fill="#8E8E96" />
                  </g>
                );
              })}
              <rect x="290" y="76" width="76" height="68" fill="#111114" stroke="#FF4A0A" strokeWidth="1.2" />
              <text x="328" y="106" textAnchor="middle" fill="#E9E9EC" fontSize="10" fontFamily="JetBrains Mono">
                NORMALIZE
              </text>
              <text x="328" y="122" textAnchor="middle" fill="#8E8E96" fontSize="9" fontFamily="JetBrains Mono">
                301 EVENTS
              </text>
            </svg>
          )}

          {step === 'detect' && (
            <svg viewBox="0 0 380 220" className="h-full w-full max-w-[400px]" aria-hidden="true">
              <line x1="30" y1="168" x2="350" y2="168" stroke="#26262B" />
              <line x1="30" y1="90" x2="350" y2="90" stroke="#FF4A0A" strokeDasharray="4 4" />
              <text x="350" y="83" textAnchor="end" fill="#FF4A0A" fontSize="9" fontFamily="JetBrains Mono">
                THRESHOLD
              </text>
              {[18, 22, 16, 48, 24, 130, 146, 36, 118, 152, 28, 140].map((h, i) => {
                const x = 40 + i * 26;
                const y = 168 - h;
                const hit = h > 78;
                return (
                  <g key={i}>
                    <rect
                      x={x}
                      y={y}
                      width="14"
                      height={h}
                      fill={hit ? '#FF1F3D' : '#26262B'}
                    />
                    {hit && <circle cx={x + 7} cy={y - 8} r="2.5" fill="#FF1F3D" />}
                  </g>
                );
              })}
              <text x="40" y="196" fill="#E9E9EC" fontSize="10" fontFamily="JetBrains Mono">
                RULE + ML (SIMULATED) TRIGGERS
              </text>
            </svg>
          )}

          {step === 'correlate' && (
            <svg viewBox="0 0 380 220" className="h-full w-full max-w-[400px]" aria-hidden="true">
              <path d="M 48 110 C 90 110, 90 62, 140 62 C 190 62, 190 112, 232 112 C 274 112, 274 58, 326 58" fill="none" stroke="#FF1F3D" strokeWidth="2.4" />
              <path d="M 140 62 C 185 62, 185 162, 232 162" fill="none" stroke="#FF1F3D" strokeWidth="1.4" strokeDasharray="5 4" />
              <path d="M 232 112 C 274 112, 274 162, 326 162" fill="none" stroke="#FF1F3D" strokeWidth="2" />
              {[
                { x: 48, y: 110, l: 'EXT' },
                { x: 140, y: 62, l: 'IDP' },
                { x: 232, y: 112, l: 'WKS/SRV' },
                { x: 232, y: 162, l: 'PROBE' },
                { x: 326, y: 58, l: 'DB' },
                { x: 326, y: 162, l: 'EGRESS' },
              ].map((n) => (
                <g key={n.l}>
                  <rect x={n.x - 18} y={n.y - 12} width="36" height="24" fill="#111114" stroke="#FF1F3D" strokeWidth="1.2" />
                  <text x={n.x} y={n.y + 3} textAnchor="middle" fill="#E9E9EC" fontSize="8" fontFamily="JetBrains Mono">
                    {n.l}
                  </text>
                </g>
              ))}
            </svg>
          )}

          {step === 'explain' && (
            <div className="w-full max-w-[360px] space-y-2.5 border border-[#26262B] bg-[#111114] p-4 font-mono text-[11px]">
              <div className="flex items-center justify-between border-b border-[#26262B] pb-2">
                <span className="text-[#E9E9EC]">INC-2026-0101 · EVIDENCE</span>
                <span className="text-[#FF1F3D]">98 / 100</span>
              </div>
              <p className="leading-relaxed text-[#E9E9EC]">
                Bulk read extracted 402,700 rows from <span className="text-[#FF4A0A]">db-finance-01</span> under unapproved DB-ReadAdmin group.
              </p>
              <div className="flex flex-wrap gap-2 pt-1 text-[10px] text-[#FF4A0A]">
                <span className="border border-[#26262B] px-1.5 py-0.5">EVT-0288</span>
                <span className="border border-[#26262B] px-1.5 py-0.5">EVT-0289</span>
                <span className="border border-[#26262B] px-1.5 py-0.5">OBSERVED · 96% CONF</span>
              </div>
              <div className="border-t border-[#26262B] pt-2 text-[10px] text-[#8E8E96]">
                Weights labeled as initial assumptions · ML input simulated
              </div>
            </div>
          )}

          {step === 'respond' && (
            <svg viewBox="0 0 380 220" className="h-full w-full max-w-[400px]" aria-hidden="true">
              <line x1="60" y1="110" x2="170" y2="110" stroke="#4ADE80" strokeWidth="1.5" strokeDasharray="3 5" />
              <line x1="210" y1="110" x2="320" y2="110" stroke="#FF4A0A" strokeWidth="1.5" strokeDasharray="4 4" />
              <rect x="30" y="92" width="60" height="36" fill="#111114" stroke="#26262B" />
              <text x="60" y="114" textAnchor="middle" fill="#8E8E96" fontSize="9" fontFamily="JetBrains Mono">EXT</text>

              <rect x="160" y="76" width="60" height="68" fill="#111114" stroke="#4ADE80" strokeWidth="1.6" />
              <text x="190" y="106" textAnchor="middle" fill="#4ADE80" fontSize="9" fontFamily="JetBrains Mono">ISOLATED</text>
              <text x="190" y="121" textAnchor="middle" fill="#8E8E96" fontSize="8" fontFamily="JetBrains Mono">READ-ONLY</text>

              <rect x="290" y="92" width="60" height="36" fill="#111114" stroke="#FF4A0A" />
              <text x="320" y="114" textAnchor="middle" fill="#E9E9EC" fontSize="9" fontFamily="JetBrains Mono">DB</text>

              <text x="190" y="182" textAnchor="middle" fill="#E9E9EC" fontSize="10" fontFamily="JetBrains Mono">
                MODELED RESIDUAL: 98 → 43
              </text>
            </svg>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
