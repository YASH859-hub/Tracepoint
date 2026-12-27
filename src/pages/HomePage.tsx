import { useEffect, useRef, useState } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { ChevronDown, Minus, Plus } from 'lucide-react';
import { HeroParticleNetwork } from '../components/home/HeroParticleNetwork';
import { ScrollInkGraph } from '../components/home/ScrollInkGraph';
import { StoryStageVisual, type StoryStepKey } from '../components/home/StoryStageVisual';
import { ActionButton } from '../components/common/ActionButton';
import { useTracepointStore } from '../store/useTracepointStore';

const HERO_HEADLINE = 'Trace every step.';

const STORY_STEPS: Array<{
  key: StoryStepKey;
  index: string;
  title: string;
  summary: string;
  detail: string;
}> = [
  {
    key: 'ingest',
    index: '01',
    title: 'Ingest',
    summary: 'Collect scattered identity, endpoint, network, database, and cloud logs.',
    detail: 'All streams normalize into a typed schema ready to swap from synthetic mocks to a FastAPI backend.',
  },
  {
    key: 'detect',
    index: '02',
    title: 'Detect',
    summary: 'Separate deterministic rule triggers from simulated behavioral anomalies.',
    detail: 'Every event explicitly labels whether it fired a static Rule or a mock ML input score.',
  },
  {
    key: 'correlate',
    index: '03',
    title: 'Correlate',
    summary: 'Link isolated alerts across six network zones into one branching attack path.',
    detail: 'Observed telemetry renders solid; inferred temporal overlaps render dashed with separate confidence.',
  },
  {
    key: 'explain',
    index: '04',
    title: 'Explain',
    summary: 'Back every summary sentence, edge, and risk score with real event IDs.',
    detail: 'Weighted scoring stays transparent in code with initial assumptions labeled clearly.',
  },
  {
    key: 'respond',
    index: '05',
    title: 'Respond',
    summary: 'Test defensive actions in a read-only simulator before touching production.',
    detail: 'Compare session revocation, endpoint containment, and privilege removal side by side.',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Does TRACEPOINT connect to live infrastructure or external AI services?',
    a: 'No. This hackathon prototype by team HackCartel runs completely offline in your browser using deterministic synthetic telemetry, fictional identities, and RFC 5737 documentation IP ranges.',
  },
  {
    q: 'How is the incident risk score calculated?',
    a: 'Every score is computed in code via 25*mlAnomaly + 25*chainProgression + 20*assetCriticality + 15*ruleSeverity + 10*privilege + 5*threatIntel. ML anomaly values are simulated mock inputs, weights are labeled as initial assumptions, and confidence is displayed separately.',
  },
  {
    q: 'Does the Defensive Simulator modify real endpoints or guarantee prevention?',
    a: 'No. It is strictly a read-only what-if model. It illustrates which correlated links would be severed or weakened, highlights residual exposure, and explicitly lists assumptions and limitations.',
  },
  {
    q: 'How can a real backend replace the local synthetic data later?',
    a: 'All UI reads, simulations, and live stream subscriptions sit behind the typed service layer in src/services/tracepointService.ts, designed to swap directly to a FastAPI REST and WebSocket backend.',
  },
];

function ScrollWord({
  word,
  progress,
  start,
  end,
}: {
  word: string;
  progress: MotionValue<number>;
  start: number;
  end: number;
}) {
  const opacity = useTransform(progress, [start, end], [0.22, 1]);
  return (
    <motion.span style={{ opacity }} className="mr-[0.26em] inline-block text-[#08080A]">
      {word}
    </motion.span>
  );
}

function ScrollDarkeningStatement({
  left,
  right,
}: {
  left: string;
  right: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start 0.85', 'end 0.45'],
  });

  const leftWords = left.split(' ');
  const rightWords = right.split(' ');
  const total = leftWords.length + rightWords.length;

  return (
    <div
      ref={ref}
      className="grid grid-cols-1 gap-8 border-t border-[#08080A]/15 py-16 md:grid-cols-12 md:py-24"
    >
      <div className="font-doto text-[clamp(1.75rem,3.4vw,3rem)] font-bold leading-[1.08] tracking-[-0.02em] md:col-span-6">
        {leftWords.map((word, idx) => (
          <ScrollWord
            key={`l-${idx}`}
            word={word}
            progress={scrollYProgress}
            start={idx / total}
            end={Math.min(1, (idx + 2.2) / total)}
          />
        ))}
      </div>
      <div className="font-mono text-sm leading-relaxed text-[#08080A] md:col-span-5 md:col-start-8 md:pt-2 md:text-[15px]">
        {rightWords.map((word, idx) => {
          const globalIdx = leftWords.length + idx;
          return (
            <ScrollWord
              key={`r-${idx}`}
              word={word}
              progress={scrollYProgress}
              start={globalIdx / total}
              end={Math.min(1, (globalIdx + 2.2) / total)}
            />
          );
        })}
      </div>
    </div>
  );
}

export function HomePage() {
  const setLaunchTransitionActive = useTracepointStore((s) => s.setLaunchTransitionActive);

  // Dot-by-dot typing headline
  const [typedCount, setTypedCount] = useState(HERO_HEADLINE.length);
  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setTypedCount(HERO_HEADLINE.length);
      return;
    }
    setTypedCount(0);
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 1;
      setTypedCount(idx);
      if (idx >= HERO_HEADLINE.length) {
        window.clearInterval(timer);
      }
    }, 62);
    return () => window.clearInterval(timer);
  }, []);

  // Scroll progress for off-white ink graph gathering
  const graphSectionRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress: graphProgress } = useScroll({
    target: graphSectionRef,
    offset: ['start 0.85', 'center 0.45'],
  });

  // Active step in pinned scroll story
  const [activeStoryStep, setActiveStoryStep] = useState<StoryStepKey>('ingest');
  const storyRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const key = entry.target.getAttribute('data-step') as StoryStepKey | null;
            if (key) setActiveStoryStep(key);
          }
        }
      },
      { rootMargin: '-38% 0px -42% 0px', threshold: 0.1 }
    );

    for (const el of storyRefs.current) {
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const launchConsole = () => {
    setLaunchTransitionActive(true);
  };

  return (
    <div className="min-h-screen bg-[#08080A] text-[#E9E9EC]">
      {/* 1. Floating Segmented Navigation */}
      <header className="fixed inset-x-0 top-4 z-40 flex justify-center px-4">
        <nav
          aria-label="Primary landing navigation"
          className="flex items-center gap-2 border border-[#26262B] bg-[#08080A]/92 p-1.5 backdrop-blur-sm md:gap-4"
        >
          <a
            href="#hero"
            className="whitespace-nowrap px-2.5 font-doto text-sm font-bold tracking-[0.06em] text-[#E9E9EC]"
          >
            TRACEPOINT
          </a>

          <div className="hidden items-center gap-1 border-l border-[#26262B] pl-3 md:flex">
            {[
              { href: '#platform', label: 'Platform' },
              { href: '#investigation', label: 'Investigation' },
              { href: '#attack-paths', label: 'Attack Paths' },
              { href: '#faq', label: 'FAQ' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="whitespace-nowrap px-2.5 py-1.5 font-mono text-[11px] text-[#8E8E96] transition-colors hover:text-[#E9E9EC]"
              >
                {item.label}
              </a>
            ))}
          </div>

          <ActionButton
            size="sm"
            variant="primary"
            onClick={launchConsole}
            className="ml-1"
          >
            Launch Console
          </ActionButton>
        </nav>
      </header>

      {/* 2. Full-Screen Dark Hero */}
      <section
        id="hero"
        className="relative flex min-h-screen flex-col justify-end overflow-hidden bg-[#08080A] px-6 pb-16 pt-28 md:px-12 lg:px-16"
      >
        <HeroParticleNetwork />

        {/* Subtle legibility gradient strictly at bottom-left */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-[#08080A] via-[#08080A]/75 to-transparent"
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-4xl">
          <div className="mb-4 font-mono text-[11px] uppercase tracking-[0.12em] text-[#FF4A0A]">
            Defensive Security Correlation · Simulated Data
          </div>
          <h1 className="font-doto text-[clamp(2.8rem,7.2vw,6rem)] font-bold leading-[0.98] tracking-[-0.02em] text-[#E9E9EC]">
            <span>{HERO_HEADLINE.slice(0, typedCount)}</span>
            <span className="tp-caret ml-1 inline-block h-[0.78em] w-[0.12em] bg-[#FF4A0A] align-middle" aria-hidden="true" />
          </h1>
          <p className="mt-5 max-w-xl font-mono text-sm leading-relaxed text-[#8E8E96] md:text-[15px]">
            Connect scattered security events into one explainable incident.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <ActionButton variant="primary" onClick={launchConsole}>
              Launch Console
            </ActionButton>
            <a
              href="#platform"
              className="inline-flex h-10 items-center gap-1.5 border border-[#26262B] bg-[#111114]/85 px-4 font-mono text-xs text-[#E9E9EC] transition-colors hover:border-[#FF4A0A]/60"
            >
              Scroll to explore
              <ChevronDown className="h-3.5 w-3.5 text-[#FF4A0A]" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      {/* 3. Off-White Transition Section: Scattered Dots -> Branching Ink Graph */}
      <section
        id="platform"
        ref={graphSectionRef}
        className="bg-[#E9E9EC] px-6 py-20 text-[#08080A] md:px-12 lg:px-16 lg:py-28"
      >
        <div className="mx-auto max-w-[1280px]">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#FF4A0A]">
                01. Correlation Engine
              </div>
              <h2 className="mt-2 font-doto text-[clamp(2rem,4.5vw,3.5rem)] font-bold leading-[1.02] tracking-[-0.02em] text-[#08080A]">
                Noise becomes a chain.
              </h2>
            </div>
            <p className="max-w-sm font-mono text-xs leading-relaxed text-[#4E4E56] md:text-[13px]">
              301 synthetic logs across identity, endpoints, servers, cloud storage, and databases settle into one evidence-backed attack graph.
            </p>
          </div>

          <div className="border border-[#08080A]/15 bg-[#DFDFE3]/65">
            <ScrollInkGraph progress={graphProgress} />
          </div>

          {/* 4. Large Split Statements darkening from grey to black on scroll */}
          <div id="investigation" className="mt-10">
            <ScrollDarkeningStatement
              left="Alerts arrive alone. Attacks never do."
              right="Separate MFA denials, group changes, lateral SSH shells, and bulk SQL exports read as low-context fragments until TRACEPOINT correlates identity, time, and host topology."
            />
            <ScrollDarkeningStatement
              left="Every link cites real telemetry."
              right="Observed paths render solid with supporting event IDs. Inferred overlaps stay dashed with explicit confidence scores, separate from risk. Nothing is hidden behind black-box guesses."
            />
          </div>
        </div>
      </section>

      {/* 5. Pinned Scroll Story: Ingest, Detect, Correlate, Explain, Respond */}
      <section
        id="attack-paths"
        className="border-t border-[#26262B] bg-[#08080A] px-6 py-20 text-[#E9E9EC] md:px-12 lg:px-16 lg:py-28"
      >
        <div className="mx-auto max-w-[1280px]">
          <div className="mb-12 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#FF4A0A]">
                02. Investigation Workflow
              </div>
              <h2 className="mt-2 font-doto text-[clamp(2rem,4.5vw,3.5rem)] font-bold leading-[1.02] text-[#E9E9EC]">
                Five steps to clarity.
              </h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STORY_STEPS.map((st) => (
                <button
                  key={st.key}
                  type="button"
                  onClick={() => {
                    setActiveStoryStep(st.key);
                    const el = storyRefs.current[STORY_STEPS.indexOf(st)];
                    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }}
                  className={`border px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.06em] transition-colors ${
                    activeStoryStep === st.key
                      ? 'border-[#FF4A0A] bg-[#FF4A0A]/12 text-[#FF4A0A]'
                      : 'border-[#26262B] text-[#8E8E96] hover:text-[#E9E9EC]'
                  }`}
                >
                  {st.title}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            {/* Scrollable step list */}
            <div className="space-y-8 lg:col-span-5">
              {STORY_STEPS.map((st, idx) => {
                const isActive = activeStoryStep === st.key;
                return (
                  <div
                    key={st.key}
                    data-step={st.key}
                    ref={(el) => {
                      storyRefs.current[idx] = el;
                    }}
                    onClick={() => setActiveStoryStep(st.key)}
                    className={`cursor-pointer border p-5 transition-colors ${
                      isActive
                        ? 'border-[#FF4A0A] bg-[#111114]'
                        : 'border-[#26262B] bg-[#0B0B0E] opacity-65 hover:opacity-100'
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className={isActive ? 'text-[#FF4A0A]' : 'text-[#8E8E96]'}>
                        {st.index}
                      </span>
                      <span className="uppercase tracking-[0.08em] text-[#8E8E96]">
                        {isActive ? 'Active' : 'Step'}
                      </span>
                    </div>
                    <h3 className="mt-2 font-doto text-2xl font-bold text-[#E9E9EC]">
                      {st.title}
                    </h3>
                    <p className="mt-2 font-mono text-xs leading-relaxed text-[#E9E9EC]">
                      {st.summary}
                    </p>
                    <p className="mt-2 font-mono text-[11px] leading-relaxed text-[#8E8E96]">
                      {st.detail}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Pinned Graphic */}
            <div className="lg:col-span-7">
              <div className="lg:sticky lg:top-28">
                <StoryStageVisual step={activeStoryStep} />
                <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-[#8E8E96]">
                  <span>Synthetic investigation preview · RFC 5737 documentation IPs</span>
                  <span className="text-[#E9E9EC]">Team HackCartel</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section
        id="faq"
        className="border-t border-[#26262B] bg-[#0B0B0E] px-6 py-20 text-[#E9E9EC] md:px-12 lg:px-16"
      >
        <div className="mx-auto max-w-[960px]">
          <div className="mb-10">
            <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#FF4A0A]">
              03. FAQ
            </div>
            <h2 className="mt-2 font-doto text-[clamp(1.85rem,3.6vw,2.75rem)] font-bold text-[#E9E9EC]">
              Scope & transparency.
            </h2>
          </div>

          <div className="divide-y divide-[#26262B] border-y border-[#26262B]">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left font-mono text-xs font-medium text-[#E9E9EC] transition-colors hover:text-[#FF4A0A] md:text-[13px]"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <Minus className="h-4 w-4 shrink-0 text-[#FF4A0A]" aria-hidden="true" />
                    ) : (
                      <Plus className="h-4 w-4 shrink-0 text-[#8E8E96]" aria-hidden="true" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="pb-4 pr-8 font-mono text-xs leading-relaxed text-[#8E8E96]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Closing Dark CTA Section */}
      <section className="border-t border-[#26262B] bg-[#08080A] px-6 py-24 text-center md:px-12">
        <div className="mx-auto max-w-2xl">
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#FF4A0A]">
            Offline Enterprise SOC Prototype
          </div>
          <h2 className="mt-3 font-doto text-[clamp(2.4rem,5.5vw,4.5rem)] font-bold leading-[1.02] text-[#E9E9EC]">
            See the whole chain.
          </h2>
          <p className="mx-auto mt-4 max-w-md font-mono text-xs leading-relaxed text-[#8E8E96]">
            Inspect the multi-stage synthetic incident, replay every hop in order, and test defensive controls with zero live impact.
          </p>
          <div className="mt-8 flex justify-center">
            <ActionButton variant="primary" onClick={launchConsole}>
              Launch Console
            </ActionButton>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#26262B] bg-[#08080A] px-6 py-6 md:px-12 lg:px-16">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 font-mono text-[11px] text-[#8E8E96]">
          <span className="font-doto text-xs font-bold tracking-[0.06em] text-[#E9E9EC]">
            TRACEPOINT
          </span>
          <span>Hackathon prototype by team HackCartel · Simulated data only</span>
        </div>
      </footer>
    </div>
  );
}
