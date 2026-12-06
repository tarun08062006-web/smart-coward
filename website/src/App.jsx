import { useEffect, useMemo, useRef, useState } from 'react'
import Hls from 'hls.js'
import { motion } from 'motion/react'
import { ArrowUpRight, BarChart3, Play, Shield, Target, Zap } from 'lucide-react'
import logoIcon from './assets/hero.png'

const DASHBOARD_BASE_URL = (import.meta.env.VITE_DASHBOARD_URL || '').replace(/\/$/, '')
const ADD_SHOP_API_URL = import.meta.env.VITE_ADD_SHOP_API_URL || `${DASHBOARD_BASE_URL}/addShop`

const HERO_VIDEO_URL = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260307_083826_e938b29f-a43a-41ec-a153-3d4730578ab8.mp4'
const START_SECTION_HLS = 'https://stream.mux.com/9JXDljEVWYwWu01PUkAemafDugK89o01BR6zqJ3aS9u00A.m3u8'
const STATS_SECTION_HLS = 'https://stream.mux.com/NcU3HlHeF7CUL86azTTzpy3Tlb00d6iF3BmCdFslMJYM.m3u8'
const CTA_SECTION_HLS = 'https://stream.mux.com/8wrHPCX2dC3msyYU9ObwqNdm00u3ViXvOSHUMRYSEe5Q.m3u8'
const FEATURE_ONE_GIF = 'https://motionsites.ai/assets/hero-finlytic-preview-CV9g0FHP.gif'
const FEATURE_TWO_GIF = 'https://motionsites.ai/assets/hero-wealth-preview-B70idl_u.gif'

const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'Technology', href: '#technology' },
  { label: 'Live Dashboard', href: '/crowd' },
  { label: 'Add Location', href: '/add-shop' },
  { label: 'Admin', href: '/admin' },
]

const PARTNERS = ['Stadiums', 'Universities', 'Retailers', 'Transit', 'Airports']

const TESTIMONIALS = [
  {
    quote:
      'A complete security upgrade without buying new hardware. The AI caught a bottleneck our team would have missed.',
    name: 'Sarah Chen',
    role: 'Operations Director',
  },
  {
    quote:
      "Incident response time down by 80%. That's not a typo. The platform just works differently when it's constantly vigilant.",
    name: 'Marcus Webb',
    role: 'Head of Security',
  },
  {
    quote:
      "It didn't just count people. It optimized our entire floor layout. World-class doesn't begin to cover the analytics.",
    name: 'Elena Voss',
    role: 'Mega Retail',
  },
]

const FEATURE_CARDS = [
  {
    icon: Zap,
    title: 'Millisecond Inference',
    body: "Real-time processing at the edge or cloud. Because in operations, latency isn't acceptable.",
  },
  {
    icon: Target,
    title: 'Unmatched Accuracy',
    body: 'Occlusion-resistant tracking. High-density crowd counting. Detection so precise, it feels magical.',
  },
  {
    icon: BarChart3,
    title: 'Actionable Insights',
    body: 'Heatmaps informed by data. Staffing decisions backed by traffic. Space utilization you can measure.',
  },
  {
    icon: Shield,
    title: 'Privacy by Design',
    body: 'Enterprise-grade anonymization comes standard. Edge processing, facial blurring, compliance. All included.',
  },
]

function App() {
  const pathname = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '/'
  const isAddShopPage = pathname === '/add-shop'
  return isAddShopPage ? <AddShopPage /> : <LandingPage />
}

function LandingPage() {
  const goToDashboard = () => {
    window.location.href = `${DASHBOARD_BASE_URL}/crowd`
  }

  return (
    <div className="bg-black text-white font-body">
      <Navbar onStart={goToDashboard} />
      <Hero onStart={goToDashboard} />

      <main className="relative z-10 bg-black">
        <StartSection onStart={goToDashboard} />
        <FeaturesChess />
        <FeaturesGrid />
        <StatsSection />
        <TestimonialsSection />
        <CtaFooter onStart={goToDashboard} />
      </main>
    </div>
  )
}

function Navbar({ onStart }) {
  return (
    <nav className="fixed left-0 right-0 top-4 z-50 px-8 py-3 lg:px-16">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4">
        <a href="#home" className="flex items-center gap-3">
          <img src={logoIcon} alt="SmartCrowd AI" className="h-12 w-12 rounded-xl object-cover" />
          <span className="font-heading text-2xl leading-none tracking-tight text-white">SmartCrowd</span>
        </a>

        <div className="hidden items-center md:flex">
          <div className="liquid-glass flex items-center rounded-full px-1.5 py-1">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                className="rounded-full px-3 py-2 text-sm font-medium text-white/90 transition hover:text-white"
              >
                {link.label}
              </a>
            ))}
            <button
              type="button"
              onClick={onStart}
              className="ml-1 inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-black transition hover:opacity-90"
            >
              Start Monitoring <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onStart}
          className="liquid-glass-strong inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm font-medium md:hidden"
        >
          Start Implementation <ArrowUpRight className="h-4 w-4" />
        </button>
      </div>
    </nav>
  )
}

function Hero({ onStart }) {
  return (
    <section id="home" className="relative flex h-[1000px] overflow-visible">
      <video
        autoPlay
        loop
        muted
        playsInline
        className="absolute left-0 top-[20%] z-0 h-auto w-full object-contain"
      >
        <source src={HERO_VIDEO_URL} type="video/mp4" />
      </video>

      <div className="absolute inset-0 z-0 bg-black/5" />
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 z-0 h-[300px] bg-gradient-to-b from-transparent to-black" />

      <div className="relative z-10 mx-auto flex w-full max-w-[1220px] flex-col px-8 pb-8 pt-[150px] lg:px-10">
        <div className="inline-flex self-start rounded-full liquid-glass px-1 py-1">
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-black">New</span>
          <span className="px-3 py-1 text-xs font-medium text-white/90">Introducing real-time crowd intelligence.</span>
        </div>

        <BlurText
          text="Monitor Any Space. In Real Time."
          by="words"
          delay={100}
          className="mt-8 block max-w-2xl font-heading text-6xl italic leading-[0.8] tracking-[-4px] text-white md:text-7xl lg:text-[5.5rem]"
        />

        <motion.p
          initial={{ filter: 'blur(10px)', opacity: 0, y: 20 }}
          animate={{ filter: 'blur(0px)', opacity: 1, y: 0 }}
          transition={{ delay: 0.8, duration: 0.6 }}
          className="mt-8 max-w-xl text-sm font-light leading-tight text-white md:text-base"
        >
          Live crowd detection. Anomaly alerts. Built with advanced AI, using your existing webcams. This is
          security and operations, wildly reimagined.
        </motion.p>

        <motion.div
          initial={{ filter: 'blur(10px)', opacity: 0, y: 20 }}
          animate={{ filter: 'blur(0px)', opacity: 1, y: 0 }}
          transition={{ delay: 1.1, duration: 0.6 }}
          className="mt-7 flex flex-wrap items-center gap-5"
        >
          <button
            type="button"
            onClick={onStart}
            className="liquid-glass-strong inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium"
          >
            Start Implementation <ArrowUpRight className="h-4 w-4" />
          </button>
          <a href="#technology" className="inline-flex items-center gap-2 text-sm text-white/90 transition hover:text-white">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-white/20">
              <Play className="h-4 w-4 fill-current" />
            </span>
            See Live Demo
          </a>
        </motion.div>

        <div className="mt-auto pb-8 pt-16">
          <div className="mb-8 inline-flex rounded-full liquid-glass px-3.5 py-1 text-xs font-medium text-white/80">
            Trusted by operations teams at
          </div>
          <div className="flex flex-wrap items-center gap-10 md:gap-16">
            {PARTNERS.map((name) => (
              <span key={name} className="font-heading text-2xl italic text-white md:text-3xl">
                {name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

function StartSection({ onStart }) {
  return (
    <section id="technology" className="relative isolate overflow-hidden px-6 py-28 md:px-12">
      <HlsVideo src={START_SECTION_HLS} className="absolute inset-0 h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[200px] bg-gradient-to-b from-black to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[200px] bg-gradient-to-t from-black to-transparent" />

      <div className="relative z-10 mx-auto flex min-h-[500px] max-w-5xl flex-col items-center justify-center text-center">
        <div className="rounded-full liquid-glass px-3.5 py-1 text-xs font-medium text-white">How It Works</div>
        <h2 className="mt-5 max-w-4xl font-heading text-4xl italic leading-[0.9] tracking-tight text-white md:text-5xl lg:text-6xl">
          Plug in a camera. We do the rest.
        </h2>
        <p className="mt-5 max-w-2xl text-sm font-light text-white/60 md:text-base">
          Connect your IP streams. Our AI instantly tracks density, flow, and anomalies. No new hardware, no complex
          setups. Real-time intelligence in minutes.
        </p>
        <button
          type="button"
          onClick={onStart}
          className="liquid-glass-strong mt-8 inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium"
        >
          Start Monitoring <ArrowUpRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  )
}

function FeaturesChess() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-6 py-24 md:px-10">
      <div className="mb-14 text-center">
        <span className="rounded-full liquid-glass px-3.5 py-1 text-xs font-medium text-white">Capabilities</span>
        <h2 className="mt-5 font-heading text-4xl italic leading-[0.9] tracking-tight text-white md:text-5xl lg:text-6xl">
          Pro tracking. Zero complex hardware.
        </h2>
      </div>

      <div className="space-y-14">
        <FeatureRow
          title="Built to monitor. Trained to alert."
          body="Every frame is analyzed. Our AI tracks crowd density and movement patterns-then alerts you instantly if thresholds are breached or anomalies occur."
          buttonText="Explore Analytics"
          image={FEATURE_ONE_GIF}
          imageAlt="Crowd analytics preview"
        />
        <FeatureRow
          reverse
          title="It learns your space. Automatically."
          body="Your monitoring evolves on its own. AI learns normal traffic patterns for your specific locations-then optimizes alert triggers dynamically. Constant vigilance, zero fatigue."
          buttonText="See it in action"
          image={FEATURE_TWO_GIF}
          imageAlt="Pattern learning preview"
        />
      </div>
    </section>
  )
}

function FeatureRow({ title, body, buttonText, image, imageAlt, reverse = false }) {
  return (
    <article className={`flex flex-col items-center gap-10 md:gap-14 ${reverse ? 'lg:flex-row-reverse' : 'lg:flex-row'}`}>
      <div className="w-full lg:w-1/2">
        <h3 className="font-heading text-4xl italic leading-[0.95] text-white md:text-5xl">{title}</h3>
        <p className="mt-4 text-sm font-light leading-relaxed text-white/70 md:text-base">{body}</p>
        <button type="button" className="liquid-glass-strong mt-7 rounded-full px-5 py-2.5 text-sm font-medium">
          {buttonText}
        </button>
      </div>

      <div className="w-full lg:w-1/2">
        <div className="overflow-hidden rounded-2xl liquid-glass">
          <img src={image} alt={imageAlt} loading="lazy" className="h-full w-full object-cover" />
        </div>
      </div>
    </article>
  )
}

function FeaturesGrid() {
  return (
    <section className="mx-auto max-w-6xl px-6 py-24 md:px-10">
      <div className="mb-12 text-center">
        <span className="rounded-full liquid-glass px-3.5 py-1 text-xs font-medium text-white">Why Us</span>
        <h2 className="mt-5 font-heading text-4xl italic leading-[0.9] tracking-tight text-white md:text-5xl lg:text-6xl">
          Complete spatial awareness.
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {FEATURE_CARDS.map((item) => {
          const Icon = item.icon
          return (
            <article key={item.title} className="rounded-2xl liquid-glass p-6">
              <div className="liquid-glass-strong mb-5 grid h-10 w-10 place-items-center rounded-full">
                <Icon className="h-5 w-5 text-white" />
              </div>
              <h3 className="text-lg font-semibold text-white">{item.title}</h3>
              <p className="mt-3 text-sm font-light leading-relaxed text-white/65">{item.body}</p>
            </article>
          )
        })}
      </div>
    </section>
  )
}

function StatsSection() {
  return (
    <section className="relative isolate overflow-hidden px-6 py-24 md:px-10">
      <HlsVideo
        src={STATS_SECTION_HLS}
        className="absolute inset-0 h-full w-full object-cover"
        style={{ filter: 'saturate(0)' }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[200px] bg-gradient-to-b from-black to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[200px] bg-gradient-to-t from-black to-transparent" />

      <div className="relative z-10 mx-auto max-w-6xl rounded-3xl liquid-glass p-12 md:p-16">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          <Stat value="10M+" label="Hours Monitored" />
          <Stat value="99.9%" label="Detection Accuracy" />
          <Stat value="<50ms" label="Response Time" />
          <Stat value="Zero" label="New Cameras Needed" />
        </div>
      </div>
    </section>
  )
}

function Stat({ value, label }) {
  return (
    <div>
      <p className="font-heading text-4xl italic text-white md:text-5xl lg:text-6xl">{value}</p>
      <p className="mt-2 text-sm font-light text-white/60">{label}</p>
    </div>
  )
}

function TestimonialsSection() {
  return (
    <section id="use-cases" className="mx-auto max-w-6xl px-6 py-24 md:px-10">
      <div className="mb-12 text-center">
        <span className="rounded-full liquid-glass px-3.5 py-1 text-xs font-medium text-white">What They Say</span>
        <h2 className="mt-5 font-heading text-4xl italic leading-[0.9] tracking-tight text-white md:text-5xl lg:text-6xl">
          Don&apos;t take our word for it.
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {TESTIMONIALS.map((item) => (
          <article key={item.name} className="rounded-2xl liquid-glass p-8">
            <p className="text-sm italic font-light leading-relaxed text-white/80">&ldquo;{item.quote}&rdquo;</p>
            <p className="mt-8 text-sm font-medium text-white">{item.name}</p>
            <p className="text-xs font-light text-white/50">{item.role}</p>
          </article>
        ))}
      </div>
    </section>
  )
}

function CtaFooter({ onStart }) {
  return (
    <section id="options" className="relative isolate overflow-hidden px-6 py-24 md:px-10">
      <HlsVideo src={CTA_SECTION_HLS} className="absolute inset-0 h-full w-full object-cover" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[200px] bg-gradient-to-b from-black to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[200px] bg-gradient-to-t from-black to-transparent" />

      <div className="relative z-10 mx-auto max-w-6xl text-center">
        <h2 className="font-heading text-5xl italic leading-[0.85] text-white md:text-6xl lg:text-7xl">
          Your intelligent space starts here.
        </h2>
        <p className="mx-auto mt-6 max-w-3xl text-sm font-light text-white/70 md:text-base">
          Book a free demo. See what AI-powered crowd detection can do with your webcams. No commitment, no pressure.
          Just security and insights.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
          <button
            type="button"
            onClick={onStart}
            className="liquid-glass-strong inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-medium"
          >
            Book a Demo <ArrowUpRight className="h-4 w-4" />
          </button>
          <a href="#features" className="inline-flex items-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-black">
            View Solutions
          </a>
        </div>

        <div className="mt-32 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-8 text-xs text-white/40 md:flex-row">
          <p>(c) 2026 SmartCrowd AI. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <a href="#home" className="transition hover:text-white/70">
              Privacy
            </a>
            <a href="#home" className="transition hover:text-white/70">
              Terms
            </a>
            <a href="#home" className="transition hover:text-white/70">
              Contact
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}

function BlurText({ text, className, by = 'words', delay = 200, direction = 'bottom' }) {
  const [isVisible, setIsVisible] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    const node = rootRef.current
    if (!node) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true)
            observer.disconnect()
          }
        })
      },
      { threshold: 0.3 },
    )

    observer.observe(node)

    return () => observer.disconnect()
  }, [])

  const chunks = by === 'letters' ? Array.from(text) : text.split(' ')
  const offset = direction === 'bottom' ? 50 : -50

  return (
    <span ref={rootRef} className={className}>
      {chunks.map((chunk, index) => {
        const content = by === 'words' && index < chunks.length - 1 ? `${chunk} ` : chunk
        return (
          <motion.span
            key={`${chunk}-${index}`}
            className="inline-block whitespace-pre"
            initial={{ filter: 'blur(10px)', opacity: 0, y: offset }}
            animate={
              isVisible
                ? {
                    filter: ['blur(10px)', 'blur(5px)', 'blur(0px)'],
                    opacity: [0, 0.5, 1],
                    y: [offset, -5, 0],
                  }
                : undefined
            }
            transition={{
              duration: 1.05,
              delay: (delay / 1000) * index,
              times: [0, 0.5, 1],
              ease: 'easeOut',
            }}
          >
            {content}
          </motion.span>
        )
      })}
    </span>
  )
}

function HlsVideo({ src, className, style }) {
  const videoRef = useRef(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return undefined

    let hls

    if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = src
    } else if (Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true })
      hls.loadSource(src)
      hls.attachMedia(video)
    } else {
      video.src = src
    }

    const playAttempt = video.play()
    if (playAttempt?.catch) {
      playAttempt.catch(() => {})
    }

    return () => {
      if (hls) {
        hls.destroy()
      }
    }
  }, [src])

  return <video ref={videoRef} autoPlay loop muted playsInline className={className} style={style} />
}

function AddShopPage() {
  const [form, setForm] = useState({ shopName: '', coordinates: '', videoFeed: '' })
  const [videoFile, setVideoFile] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const videoFileInputRef = useRef(null)

  const dashboardShopsUrl = useMemo(() => `${DASHBOARD_BASE_URL}/crowd#shops`, [])

  async function handleSubmit(event) {
    event.preventDefault()
    setSubmitting(true)
    setMessage('')
    setError('')

    try {
      const hasVideoUrl = Boolean((form.videoFeed || '').trim())
      const hasVideoFile = Boolean(videoFile)

      if (hasVideoUrl && hasVideoFile) {
        setError('Please provide either a video URL or upload a video file, not both.')
        return
      }

      if (!hasVideoUrl && !hasVideoFile) {
        setError('Please provide a video URL or upload a video file.')
        return
      }

      let response
      if (hasVideoFile) {
        const formData = new FormData()
        formData.append('shopName', form.shopName)
        formData.append('coordinates', form.coordinates)
        formData.append('videoFile', videoFile)

        response = await fetch(ADD_SHOP_API_URL, {
          method: 'POST',
          body: formData,
        })
      } else {
        response = await fetch(ADD_SHOP_API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            shopName: form.shopName,
            coordinates: form.coordinates,
            videoFeed: form.videoFeed.trim(),
          }),
        })
      }

      const payload = await response.json().catch(() => ({}))
      if (!response.ok) {
        setError(payload.error || 'Failed to add shop.')
        return
      }

      setForm({ shopName: '', coordinates: '', videoFeed: '' })
      setVideoFile(null)
      if (videoFileInputRef.current) {
        videoFileInputRef.current.value = ''
      }

      setMessage('Shop added successfully. Redirecting to dashboard shops...')
      setTimeout(() => {
        window.location.href = dashboardShopsUrl
      }, 900)
    } catch {
      setError('Could not reach backend service. Check if Node server is running on port 3000.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-black px-4 py-8 text-white md:px-6">
      <div className="mx-auto max-w-3xl">
        <header className="liquid-glass flex flex-col gap-6 rounded-3xl p-6 md:flex-row md:items-center md:justify-between md:p-8">
          <div className="flex items-center gap-4">
            <img src={logoIcon} alt="SmartCrowd AI" className="h-12 w-12 rounded-xl object-cover" />
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-white/60">SmartCrowd AI</p>
              <h1 className="font-heading text-4xl italic leading-none">Add Shop</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a href="/" className="rounded-full liquid-glass px-4 py-2 text-sm font-medium text-white/90">
              Landing
            </a>
            <button
              type="button"
              onClick={() => {
                window.location.href = dashboardShopsUrl
              }}
              className="liquid-glass-strong inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium"
            >
              Back To Dashboard <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="mt-6 rounded-3xl liquid-glass p-6 md:p-10">
          <p className="rounded-full liquid-glass px-3.5 py-1 text-xs font-medium text-white/80 inline-block">Register New Location</p>
          <h2 className="mt-4 font-heading text-4xl italic leading-[0.95] text-white md:text-5xl">
            Connect a shop to SmartCrowd monitoring.
          </h2>
          <p className="mt-3 max-w-2xl text-sm font-light text-white/65 md:text-base">
            Use exact coordinates in latitude,longitude format. Example: 18.5204,73.8567
          </p>

          <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
            <label className="block text-sm font-medium text-white/85">
              Shop Name
              <input
                type="text"
                value={form.shopName}
                onChange={(event) => setForm((prev) => ({ ...prev, shopName: event.target.value }))}
                placeholder="Central Plaza"
                required
                className="mt-2 w-full rounded-xl border border-white/20 bg-white/[0.03] px-4 py-3 text-white outline-none transition placeholder:text-white/35 focus:border-white/45"
              />
            </label>

            <label className="block text-sm font-medium text-white/85">
              Coordinates
              <input
                type="text"
                value={form.coordinates}
                onChange={(event) => setForm((prev) => ({ ...prev, coordinates: event.target.value }))}
                placeholder="18.5204,73.8567"
                required
                className="mt-2 w-full rounded-xl border border-white/20 bg-white/[0.03] px-4 py-3 text-white outline-none transition placeholder:text-white/35 focus:border-white/45"
              />
            </label>

            <label className="block text-sm font-medium text-white/85">
              Video Feed URL
              <input
                type="url"
                value={form.videoFeed}
                onChange={(event) => {
                  const nextValue = event.target.value
                  setForm((prev) => ({ ...prev, videoFeed: nextValue }))
                  if (nextValue.trim() && videoFile) {
                    setVideoFile(null)
                    if (videoFileInputRef.current) {
                      videoFileInputRef.current.value = ''
                    }
                  }
                }}
                placeholder="https://example.com/camera-feed"
                className="mt-2 w-full rounded-xl border border-white/20 bg-white/[0.03] px-4 py-3 text-white outline-none transition placeholder:text-white/35 focus:border-white/45"
              />
            </label>

            <label className="block text-sm font-medium text-white/85">
              Upload Video (Optional)
              <input
                ref={videoFileInputRef}
                type="file"
                accept="video/*"
                onChange={(event) => {
                  const selected = event.target.files && event.target.files[0] ? event.target.files[0] : null
                  setVideoFile(selected)
                  if (selected) {
                    setForm((prev) => ({ ...prev, videoFeed: '' }))
                  }
                }}
                className="mt-2 w-full rounded-xl border border-white/20 bg-white/[0.03] px-4 py-3 text-white outline-none transition file:mr-4 file:rounded-lg file:border-0 file:bg-white/15 file:px-3 file:py-1.5 file:text-sm file:text-white hover:file:bg-white/25"
              />
              <span className="mt-2 block text-xs font-normal text-white/55">
                Use either Video Feed URL or Upload Video (max 200MB).
              </span>
              {videoFile ? (
                <span className="mt-1 block text-xs font-normal text-emerald-200/90">Selected: {videoFile.name}</span>
              ) : null}
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="liquid-glass-strong inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium disabled:opacity-60"
            >
              {submitting ? 'Submitting...' : 'Add Shop'} <ArrowUpRight className="h-4 w-4" />
            </button>
          </form>

          {message ? (
            <p className="mt-5 rounded-xl border border-emerald-200/30 bg-emerald-200/10 px-4 py-3 text-sm text-emerald-100">{message}</p>
          ) : null}
          {error ? (
            <p className="mt-5 rounded-xl border border-rose-200/30 bg-rose-200/10 px-4 py-3 text-sm text-rose-100">{error}</p>
          ) : null}
        </main>
      </div>
    </div>
  )
}

export default App
