import { useEffect, useRef } from 'react'
import Container from '../layout/Container'
import HeroPhoto from '../ui/HeroPhoto'
import { HERO_LAYERS } from './heroLayers'
import HeroBackdrop from '../ui/HeroBackdrop'
import FlipText from '../ui/FlipText'

const BAR_MAX_HEIGHT = 22

// Scale (0-1) of scroll-indicator bar `i` for a hero scroll progress of 0-1
function barScale(i: number, progress: number) {
  const waveCenter = progress * 9
  const waveHeight = Math.max(0, 1 - Math.abs(i - waveCenter) * 0.4)
  return (8 + waveHeight * 14) / BAR_MAX_HEIGHT
}

const AWARD_LABEL = 'font-mono text-sm uppercase tracking-widest px-4 py-2'

// An award badge that, on hover, a wave of sage washes over from the left,
// then pushes the arrow open on the right
function AwardLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="liquid-trigger group flex items-stretch overflow-hidden rounded-xl border border-sage/40 hover:border-sage transition-colors duration-300"
    >
      <span className="relative overflow-hidden">
        <span className={`block text-sage-ink ${AWARD_LABEL}`}>{children}</span>
        <span aria-hidden="true" className="liquid-foam" />
        <span aria-hidden="true" className="liquid-fill">
          <span className="liquid-fill-body">
            <span className={`liquid-fill-text flex items-center text-paper ${AWARD_LABEL}`}>{children}</span>
          </span>
        </span>
      </span>
      {/* Opens as the wave reaches it, closes at once */}
      <span className="flex items-center justify-center overflow-hidden w-0 group-hover:w-10 group-hover:px-3 group-focus-visible:w-10 group-focus-visible:px-3 bg-sage text-paper transition-[width,padding] duration-300 group-hover:delay-[350ms] group-focus-visible:delay-[350ms]">
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M1 13L13 1M13 1H5M13 1V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>
      </span>
    </a>
  )
}

export default function Hero() {
  const barRefs = useRef<(HTMLDivElement | null)[]>([])

  // Drive the bars from scroll without re-rendering the hero
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const progress = Math.min(window.scrollY / window.innerHeight, 1)
      barRefs.current.forEach((bar, i) => {
        if (bar) bar.style.transform = `scaleY(${barScale(i, progress)})`
      })
    }
    const handleScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', handleScroll)
      cancelAnimationFrame(frame)
    }
  }, [])

  const renderBar = (i: number) => (
    <div
      key={i}
      ref={(el) => {
        barRefs.current[i] = el
      }}
      className="w-1 rounded-full bg-sage origin-bottom transition-transform duration-100"
      style={{ height: `${BAR_MAX_HEIGHT}px`, transform: `scaleY(${barScale(i, 0)})` }}
    />
  )

  return (
    // A column: the name and photo, centered in what the screen has left, then
    // the scroll hint below them. The hint is in the flow, so when the two
    // stack on a phone and run past the screen, it moves down with them
    // instead of riding up into the photo.
    <section className="min-h-dvh flex flex-col overflow-hidden">
      <Container className="my-auto w-full">
        {/* The bottom padding plus the hint's row (its 24px line and the 48px
            under it) is the 160px a desktop has always had below the photo */}
        <div className="pt-32 md:pt-40 pb-16 md:pb-22 grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          {/* Left: Text content */}
          <div>
            <h1 className="font-serif font-light tracking-tight leading-[0.9] text-[clamp(4rem,12vw,10rem)] lg:text-[clamp(3rem,8vw,7rem)]">
              {/* Each word nudges once on load, so visitors learn it flips to Chinese */}
              <FlipText front="Henry" back="恒睿" hintDelay={900} />
              <br />
              <FlipText front="Hsu" back="許" hintDelay={1050} />
            </h1>

            <div className="mt-12 md:mt-16">
              {/* In the name's serif. Cormorant's small x-height reads small,
                  so it is set a step larger than the old tagline. */}
              <p className="font-serif font-normal text-[1.75rem] md:text-[2.25rem] text-zinc-faded leading-snug text-balance">
                Building the infrastructure AI systems run on.
              </p>

              <p className="mt-4 text-lg md:text-xl text-zinc-faded leading-relaxed text-balance">
                Software engineer working on LLM inference, backend systems and the test
                infrastructure that keeps them reliable.
              </p>
            </div>

            <div className="mt-12 flex flex-wrap gap-4">
              <AwardLink href="https://english.president.gov.tw/News/6881">
                2024 Presidential Hackathon Winner
              </AwardLink>
              <AwardLink href="https://lifenews.com.tw/334346">Golden Peak Award 2025</AwardLink>
              <span className="font-mono text-sm text-zinc-faded uppercase tracking-widest rounded-xl px-4 py-2 border border-zinc-200 dark:border-zinc-200/30">
                Dean's List × 2
              </span>
            </div>
          </div>

          {/* Right: Interactive photo */}
          <div className="lg:justify-self-end relative w-full max-w-[400px] lg:max-w-[480px] mx-auto">
            <HeroBackdrop />
            <HeroPhoto
              layers={HERO_LAYERS}
              alt="Henry Hsu"
              width={960}
              height={1280}
              className="hero-photo-blob w-full max-w-[400px] lg:max-w-[480px] mx-auto"
            />
          </div>
        </div>
      </Container>

      {/* One line: the label never wraps, and the gaps close up on a phone
          so the row fits a 320px screen. Narrower than that, the bars go. */}
      <div className="flex justify-center px-4 pb-12">
        <div className="flex items-center gap-2 sm:gap-4">
          <div className="flex items-end gap-1 max-[299px]:hidden">{[0, 1, 2, 3, 4].map(renderBar)}</div>
          <div className="font-mono text-sm text-zinc-faded uppercase tracking-widest whitespace-nowrap">
            Scroll to explore
          </div>
          <div className="flex items-end gap-1 max-[299px]:hidden">{[5, 6, 7, 8, 9].map(renderBar)}</div>
        </div>
      </div>
    </section>
  )
}
