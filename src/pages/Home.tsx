import { useEffect, useState, type ReactNode } from 'react'
import { Logo } from '../icons/ui'
import { VehicleIcon } from '../icons/vehicles'
import { MODES } from '../lib/modes'
import { navigate } from '../router'
import { DemoReel } from '../components/DemoReel'

const CREATE = '/create'

function go(e: React.MouseEvent, to: string) {
  e.preventDefault()
  navigate(to)
}

function scrollTo(e: React.MouseEvent, id: string) {
  e.preventDefault()
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

function PrimaryButton({ children, big }: { children: ReactNode; big?: boolean }) {
  return (
    <a
      href={CREATE}
      onClick={(e) => go(e, CREATE)}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-accent font-semibold text-white shadow-[0_12px_40px_-10px_rgba(255,107,74,0.7)] transition hover:brightness-110 active:scale-[0.98] ${
        big ? 'h-14 px-8 text-[16px]' : 'h-11 px-5 text-[14px]'
      }`}
    >
      {children}
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </a>
  )
}

function useIsSmall() {
  const [small, setSmall] = useState(() => window.innerWidth < 640)
  useEffect(() => {
    const on = () => setSmall(window.innerWidth < 640)
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return small
}

// ------------------------------------------------------------------ sections --

function Nav() {
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8)
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  const link = 'text-[14px] font-medium text-ink-300 transition hover:text-white'
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition ${
        scrolled ? 'border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl' : 'bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5">
        <a href="/" onClick={(e) => go(e, '/')} className="flex items-center gap-2.5">
          <Logo className="h-8 w-8" />
          <span className="text-[17px] font-bold tracking-tight text-white">RouteReel</span>
        </a>
        <nav className="hidden flex-1 items-center gap-7 md:flex">
          <a href="#how" onClick={(e) => scrollTo(e, 'how')} className={link}>How it works</a>
          <a href="#features" onClick={(e) => scrollTo(e, 'features')} className={link}>Features</a>
          <a href="#pricing" onClick={(e) => scrollTo(e, 'pricing')} className={link}>Pricing</a>
          <a href="#faq" onClick={(e) => scrollTo(e, 'faq')} className={link}>FAQ</a>
        </nav>
        <div className="ml-auto md:ml-0">
          <PrimaryButton>Create video</PrimaryButton>
        </div>
      </div>
    </header>
  )
}

function Phone() {
  const small = useIsSmall()
  const w = small ? 250 : 290
  const h = Math.round((w * 16) / 9)
  return (
    <div className="relative">
      <div className="absolute -inset-16 -z-10 rounded-full bg-[radial-gradient(circle,rgba(92,200,255,0.22),transparent_65%)] blur-2xl" />
      <div className="rounded-[44px] bg-gradient-to-b from-[#3a3a43] to-[#17171b] p-[10px] shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)]">
        <div className="relative overflow-hidden rounded-[36px] bg-black ring-1 ring-black">
          <DemoReel width={w} height={h} />
          <div className="pointer-events-none absolute left-1/2 top-2.5 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-black" />
        </div>
      </div>
      <div className="absolute -left-20 top-24 hidden rotate-[-6deg] rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-white/10 backdrop-blur-md lg:block">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">Your stats</div>
        <div className="text-[15px] font-bold text-[#5cc8ff]">km · countries · places</div>
      </div>
      <div className="absolute -right-16 bottom-28 hidden rotate-[5deg] rounded-2xl bg-white/[0.07] px-4 py-3 ring-1 ring-white/10 backdrop-blur-md lg:block">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-400">Ready for</div>
        <div className="text-[15px] font-bold text-white">9:16 · 16:9 · 1:1</div>
      </div>
    </div>
  )
}

function Hero() {
  return (
    <section className="relative overflow-hidden pt-28 pb-20 sm:pt-36">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_80%_60%_at_70%_20%,rgba(255,107,74,0.10),transparent_60%),radial-gradient(ellipse_60%_50%_at_10%_80%,rgba(92,200,255,0.08),transparent_60%)]" />
      <div className="mx-auto grid max-w-6xl items-center gap-16 px-5 lg:grid-cols-[1.1fr_1fr]">
        <div className="text-center lg:text-left">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/[0.05] px-3.5 py-1.5 text-[13px] font-medium text-ink-300 ring-1 ring-white/10">
            <span className="h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_10px_#ff6b4a]" />
            Travel recap videos in minutes
          </div>
          <h1 className="text-[44px] font-extrabold leading-[1.02] tracking-[-0.03em] text-white sm:text-[64px]">
            Your trips,
            <br />
            <span className="bg-gradient-to-r from-[#ff8a6b] via-accent to-[#ffb36b] bg-clip-text text-transparent">
              beautifully animated.
            </span>
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-[18px] leading-relaxed text-ink-300 lg:mx-0">
            Add the places you&apos;ve been and how you got there. RouteReel flies your route across a realistic
            3D globe and turns it into a video that&apos;s ready for TikTok, Reels and Shorts.
          </p>
          <div className="mt-9 flex flex-col items-center gap-4 sm:flex-row lg:justify-start sm:justify-center">
            <PrimaryButton big>Create your own</PrimaryButton>
            <a
              href="#how"
              onClick={(e) => scrollTo(e, 'how')}
              className="inline-flex h-14 items-center rounded-2xl px-6 text-[15px] font-semibold text-white ring-1 ring-white/15 transition hover:bg-white/[0.05]"
            >
              See how it works
            </a>
          </div>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] text-ink-400 lg:justify-start">
            {['No sign-up needed', 'Runs in your browser', 'HD MP4 export'].map((t) => (
              <span key={t} className="flex items-center gap-1.5">
                <svg viewBox="0 0 24 24" className="h-4 w-4 text-[#5cc8ff]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                {t}
              </span>
            ))}
          </div>
        </div>
        <div className="flex justify-center">
          <Phone />
        </div>
      </div>
    </section>
  )
}

function Stats() {
  const items = [
    ['7', 'ways to travel'],
    ['3', 'video formats'],
    ['1080p', 'MP4 export'],
    ['0', 'apps to install'],
  ]
  return (
    <section className="border-y border-white/[0.06] bg-white/[0.015]">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-y-8 px-5 py-10 sm:grid-cols-4">
        {items.map(([v, l]) => (
          <div key={l} className="text-center">
            <div className="text-[34px] font-extrabold tracking-tight text-white">{v}</div>
            <div className="mt-1 text-[14px] text-ink-400">{l}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

function SectionTitle({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <div className="text-[13px] font-bold uppercase tracking-[0.18em] text-accent">{eyebrow}</div>
      <h2 className="mt-3 text-[34px] font-extrabold leading-tight tracking-[-0.02em] text-white sm:text-[44px]">{title}</h2>
      {sub && <p className="mt-4 text-[17px] leading-relaxed text-ink-300">{sub}</p>}
    </div>
  )
}

function HowItWorks() {
  const steps = [
    {
      n: '1',
      title: 'Add your stops',
      text: 'Search any city, island or landmark and add it to your trip. Drag to reorder, add dates and photos.',
    },
    {
      n: '2',
      title: 'Pick how you traveled',
      text: 'Plane, train, car, bus, boat, bike or on foot. Trains and cars follow real routes, flights arc across the globe.',
    },
    {
      n: '3',
      title: 'Export and share',
      text: 'Choose a style, hit export and get an HD MP4, ready to post as a Reel, TikTok or Short.',
    },
  ]
  return (
    <section id="how" className="scroll-mt-20 py-24">
      <div className="mx-auto max-w-6xl px-5">
        <SectionTitle eyebrow="How it works" title="From travel memories to video in three steps" />
        <div className="mt-14 grid gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="relative rounded-3xl bg-ink-900 p-7 ring-1 ring-white/[0.06]">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-[18px] font-extrabold text-accent">
                {s.n}
              </div>
              <h3 className="mt-5 text-[20px] font-bold text-white">{s.title}</h3>
              <p className="mt-2.5 text-[15px] leading-relaxed text-ink-300">{s.text}</p>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2.5">
          {MODES.map((m) => (
            <span key={m.id} className="flex items-center gap-2 rounded-full bg-white/[0.04] px-4 py-2 text-[14px] font-medium text-ink-300 ring-1 ring-white/[0.08]">
              <VehicleIcon mode={m.id} className="h-4 w-4 text-white" />
              {m.label}
            </span>
          ))}
        </div>
      </div>
    </section>
  )
}

const FEATURE_ICONS: Record<string, ReactNode> = {
  globe: <><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.6 2.6 3.6 5.5 3.6 8.5s-1 5.9-3.6 8.5c-2.6-2.6-3.6-5.5-3.6-8.5s1-5.9 3.6-8.5z" /></>,
  route: <><circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="6" r="2.2" /><path d="M8 18h6.5a3.5 3.5 0 0 0 0-7h-5a3.5 3.5 0 0 1 0-7H16" /></>,
  flag: <><path d="M5.5 21V4M5.5 4.5h11l-2 4 2 4h-11" /></>,
  chart: <><path d="M4 20h16M7 16v-4M12 16V8M17 16v-7" /></>,
  photo: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.8" /><path d="m4 17 4.5-4.5 3.5 3.5 3-3 5 5" /></>,
  phone: <><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 18h2" /></>,
}

function Features() {
  const items = [
    { icon: 'globe', title: 'Realistic 3D globe', text: 'Cloud-free satellite imagery of the whole planet, with a smooth camera that flies from place to place.' },
    { icon: 'route', title: 'Real routes', text: 'Train, car, bus and bike trips follow actual roads and tracks. Repeat flights fan out side by side.' },
    { icon: 'flag', title: 'Names with flags', text: 'Every stop gets a clean label with its country flag, and the countries you visited light up.' },
    { icon: 'chart', title: 'Your stats at the end', text: 'A live distance counter, then a final zoom-out with total kilometers, countries and places.' },
    { icon: 'photo', title: 'Add your photos', text: 'Pin a photo to any stop and it pops up as a polaroid when you arrive there.' },
    { icon: 'phone', title: 'Made for social', text: 'Export in 9:16 for TikTok and Reels, 16:9 for YouTube or 1:1 for the feed, in crisp 1080p.' },
  ]
  return (
    <section id="features" className="scroll-mt-20 border-t border-white/[0.06] py-24">
      <div className="mx-auto max-w-6xl px-5">
        <SectionTitle
          eyebrow="Features"
          title="Everything your travel recap needs"
          sub="No video editing skills required. RouteReel handles the camera, the timing and the animation for you."
        />
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((f) => (
            <div key={f.title} className="rounded-3xl bg-ink-900 p-7 ring-1 ring-white/[0.06] transition hover:ring-white/[0.14]">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#5cc8ff]/10 text-[#5cc8ff]">
                <svg viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  {FEATURE_ICONS[f.icon]}
                </svg>
              </div>
              <h3 className="mt-5 text-[18px] font-bold text-white">{f.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-300">{f.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function Check({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <li className={`flex items-start gap-3 text-[15px] ${muted ? 'text-ink-400' : 'text-ink-300'}`}>
      <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
      {children}
    </li>
  )
}

function Pricing() {
  return (
    <section id="pricing" className="scroll-mt-20 border-t border-white/[0.06] py-24">
      <div className="mx-auto max-w-5xl px-5">
        <SectionTitle eyebrow="Pricing" title="Simple and fair" sub="Free while RouteReel is in beta. Accounts are on the way." />
        <div className="mt-14 grid gap-5 md:grid-cols-2">
          <div className="relative flex flex-col rounded-3xl bg-ink-900 p-8 ring-2 ring-accent/60">
            <div className="absolute -top-3 left-8 rounded-full bg-accent px-3 py-1 text-[12px] font-bold uppercase tracking-wider text-white">Available now</div>
            <h3 className="text-[20px] font-bold text-white">Beta</h3>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-[44px] font-extrabold tracking-tight text-white">Free</span>
            </div>
            <p className="mt-1 text-[14px] text-ink-400">No account, no watermark.</p>
            <ul className="mt-7 flex-1 space-y-3">
              <Check>Unlimited stops per trip</Check>
              <Check>All 7 transport modes and map styles</Check>
              <Check>HD MP4 export in 9:16, 16:9 and 1:1</Check>
              <Check>Your trip is saved in this browser</Check>
            </ul>
            <div className="mt-8">
              <PrimaryButton>Start creating</PrimaryButton>
            </div>
          </div>
          <div className="flex flex-col rounded-3xl bg-ink-900/60 p-8 ring-1 ring-white/[0.08]">
            <div className="flex items-center gap-3">
              <h3 className="text-[20px] font-bold text-white">With account</h3>
              <span className="rounded-full bg-white/[0.07] px-2.5 py-1 text-[12px] font-semibold text-ink-300">Coming soon</span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-[44px] font-extrabold tracking-tight text-white">CHF 5</span>
              <span className="text-[15px] text-ink-400">per video</span>
            </div>
            <p className="mt-1 text-[14px] text-ink-400">Pay only for what you create.</p>
            <ul className="mt-7 flex-1 space-y-3">
              <Check muted>Everything in Beta</Check>
              <Check muted>Save all your trips to your account</Check>
              <Check muted>Open and edit them on any device</Check>
              <Check muted>Keep building your travel history year after year</Check>
            </ul>
            <div className="mt-8">
              <span className="inline-flex h-11 items-center rounded-2xl px-5 text-[14px] font-semibold text-ink-400 ring-1 ring-white/10">
                Coming soon
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function Faq() {
  const items = [
    {
      q: 'Do I need an account?',
      a: 'No. During the beta you can create and export videos right away. Your current trip is saved automatically in your browser. Accounts for saving trips across devices are coming soon.',
    },
    {
      q: 'Is it really free?',
      a: 'Yes, while RouteReel is in beta. Later, creating a video with an account will cost CHF 5 per video.',
    },
    {
      q: 'Which device and browser should I use?',
      a: 'RouteReel works best on a laptop or desktop computer in a current version of Chrome or Edge, which can export MP4 directly. Other browsers fall back to WebM.',
    },
    {
      q: 'How long does the export take?',
      a: 'Usually one to a few minutes, depending on the length of your trip and your computer. Every frame is rendered in full quality, so keep the tab open until it is done.',
    },
    {
      q: 'Where is my data stored?',
      a: 'Everything happens in your browser. Your stops and photos are stored on your own device and are not uploaded to us.',
    },
    {
      q: 'Can I add photos?',
      a: 'Yes. Attach a photo to any stop and it appears as a polaroid when the route reaches that place.',
    },
  ]
  const [open, setOpen] = useState<number | null>(0)
  return (
    <section id="faq" className="scroll-mt-20 border-t border-white/[0.06] py-24">
      <div className="mx-auto max-w-3xl px-5">
        <SectionTitle eyebrow="FAQ" title="Questions & answers" />
        <div className="mt-12 divide-y divide-white/[0.06] rounded-3xl bg-ink-900 ring-1 ring-white/[0.06]">
          {items.map((it, i) => (
            <div key={it.q}>
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-7 py-5 text-left text-[16px] font-semibold text-white"
                aria-expanded={open === i}
              >
                {it.q}
                <svg viewBox="0 0 24 24" className={`h-5 w-5 shrink-0 text-ink-400 transition ${open === i ? 'rotate-45' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
              </button>
              {open === i && <p className="-mt-1 px-7 pb-6 text-[15px] leading-relaxed text-ink-300">{it.a}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function FinalCta() {
  return (
    <section className="px-5 pb-24">
      <div className="mx-auto max-w-6xl overflow-hidden rounded-[32px] bg-[radial-gradient(ellipse_at_top_right,rgba(255,107,74,0.35),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(92,200,255,0.22),transparent_55%)] bg-ink-900 px-6 py-16 text-center ring-1 ring-white/[0.08] sm:py-20">
        <h2 className="mx-auto max-w-2xl text-[34px] font-extrabold leading-tight tracking-[-0.02em] text-white sm:text-[46px]">
          Ready to relive your year of travel?
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-[17px] text-ink-300">Your first video is just a few clicks away.</p>
        <div className="mt-9">
          <PrimaryButton big>Create your video</PrimaryButton>
        </div>
      </div>
    </section>
  )
}

function Footer() {
  return (
    <footer className="border-t border-white/[0.06]">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-[13px] text-ink-400 md:flex-row md:items-start md:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <Logo className="h-7 w-7" />
            <span className="text-[15px] font-bold text-white">RouteReel</span>
          </div>
          <p className="mt-3">© {new Date().getFullYear()} RouteReel. All rights reserved.</p>
        </div>
        <div className="flex gap-6">
          <a href={CREATE} onClick={(e) => go(e, CREATE)} className="hover:text-white">Create video</a>
          <a href="#features" onClick={(e) => scrollTo(e, 'features')} className="hover:text-white">Features</a>
          <a href="#pricing" onClick={(e) => scrollTo(e, 'pricing')} className="hover:text-white">Pricing</a>
          <a href="#faq" onClick={(e) => scrollTo(e, 'faq')} className="hover:text-white">FAQ</a>
        </div>
        <p className="max-w-sm md:text-right">
          Satellite imagery: Sentinel-2 cloudless by EOX (contains modified Copernicus Sentinel data). Map data © OpenStreetMap contributors.
        </p>
      </div>
    </footer>
  )
}

export function Home() {
  useEffect(() => {
    document.title = 'RouteReel – Turn your trips into animated map videos'
  }, [])
  return (
    <div className="min-h-full bg-ink-950">
      <Nav />
      <Hero />
      <Stats />
      <HowItWorks />
      <Features />
      <Pricing />
      <Faq />
      <FinalCta />
      <Footer />
    </div>
  )
}
