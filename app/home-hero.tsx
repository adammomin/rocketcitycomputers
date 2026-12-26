"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  X,
} from "lucide-react";
import styles from "./home-hero.module.css";

const slides = [
  {
    label: "Refurbished laptops",
    title: "Business laptops.",
    accent: "Smarter prices.",
    body: "Compare business laptops by price, memory and storage to find the right fit for your day.",
    cta: "Shop Refurbished Laptops",
  },
  {
    label: "Quality inspection",
    title: "Look beyond",
    accent: "the specs.",
    body: "Ask about the battery, display and ports before you choose a refurbished laptop.",
    cta: "Our Quality Inspection Process",
    guide: "Checking an individual laptop",
    notes: [
      "Start with the listing’s battery, defect and compatibility notes. An unknown value means the detail is unconfirmed.",
      "Ask which keyboard, screen, port and charging checks are documented for that unit. Request the results before reserving.",
      "The workshop image is illustrative. It does not document our facilities or any specific inspection.",
    ],
  },
  {
    label: "Shopping guide",
    title: "Know what",
    accent: "you’re buying.",
    body: "Check included accessories, condition notes and estimated costs before you decide.",
    cta: "Buy With Confidence",
    guide: "Before you reserve",
    notes: [
      "Compare the processor, memory and storage with the requirements of your everyday apps.",
      "Read the included accessories and compatibility details. Confirm any operating system or license marked unverified.",
      "Check the estimate at checkout and confirm availability, final price and any applicable return or warranty terms before committing.",
    ],
  },
  {
    label: "Condition guide",
    title: "Compare grades.",
    accent: "See the wear.",
    body: "From light marks to visible scuffs, see how cosmetic grades describe everyday wear.",
    cta: "Explore Laptop Condition Grades",
    guide: "Reading cosmetic grades",
    notes: [
      "Grade A listings in the preview catalog describe minor cosmetic wear.",
      "Grade B listings describe more visible scuffs or surface wear.",
      "A cosmetic grade describes appearance. Check the separate battery and defect notes, and ask for actual photos if the listing uses stock images.",
    ],
  },
];

export default function HomeHero() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const [hidden, setHidden] = useState(true);
  const [touching, setTouching] = useState(false);
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const slide = slides[index];
  const stopped = paused || hover || focus || hidden || touching || open;
  const move = (direction: number) =>
    setIndex((i) => (i + direction + slides.length) % slides.length);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setHidden(document.hidden);
    const preference = () => setPaused(motion.matches);
    sync();
    preference();
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", preference);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", preference);
    };
  }, []);
  useEffect(() => {
    if (stopped) return;
    const timer = window.setTimeout(
      () => setIndex((i) => (i + 1) % slides.length),
      6000,
    );
    return () => clearTimeout(timer);
  }, [stopped, index]);

  return (
    <section
      className={styles.hero}
      aria-label="Laptop highlights"
      aria-roledescription="carousel"
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocus(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocus(false);
      }}
      onTouchStart={(e) => {
        if (open) return;
        const t = e.touches[0];
        start.current =
          e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
        setTouching(true);
      }}
      onTouchCancel={() => {
        start.current = null;
        setTouching(false);
      }}
      onTouchEnd={(e) => {
        setTouching(false);
        const from = start.current;
        start.current = null;
        if (!from || open) return;
        const t = e.changedTouches[0],
          dx = t.clientX - from.x;
        if (
          Math.abs(dx) > 45 &&
          Math.abs(dx) > Math.abs(t.clientY - from.y) * 1.4
        )
          move(dx < 0 ? 1 : -1);
      }}
      onKeyDown={(e) => {
        if (open) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          move(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <div className={styles.visual} aria-hidden="true">
        {slides.map((s, i) => (
          <img
            key={s.label}
            alt=""
            width="1440"
            height="960"
            draggable={false}
            className={i === index ? styles.current : ""}
            fetchPriority={i === index ? "high" : "low"}
            src={`/hero/${i + 1}-960.webp`}
            srcSet={[600, 960, 1440]
              .map((w) => `/hero/${i + 1}-${w}.webp ${w}w`)
              .join(", ")}
            sizes="(max-width: 700px) 92vw, (max-width: 950px) 620px, (max-width: 1304px) 62vw, 800px"
          />
        ))}
      </div>
      <div
        className={styles.copy}
        aria-live={stopped ? "polite" : "off"}
        aria-atomic="true"
      >
        <div
          role="group"
          aria-roledescription="slide"
          aria-label={`${index + 1} of 4`}
        >
          <div className={styles.kicker}>{slide.label}</div>
          <h1>
            {slide.title}
            <br />
            <span>{slide.accent}</span>
          </h1>
          <p>{slide.body}</p>
          {slide.notes ? (
            <button
              className={styles.cta}
              aria-haspopup="dialog"
              onClick={() => {
                setOpen(true);
                dialog.current?.showModal();
              }}
            >
              {slide.cta}
              <ArrowRight size={18} />
            </button>
          ) : (
            <Link className={styles.cta} href="/category/laptops">
              {slide.cta}
              <ArrowRight size={18} />
            </Link>
          )}
        </div>
      </div>
      <div className={styles.controls}>
        <button
          aria-label={paused ? "Play slideshow" : "Pause slideshow"}
          onClick={() => setPaused((v) => !v)}
        >
          {paused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <div className={styles.dots}>
          {slides.map((s, i) => (
            <button
              key={s.label}
              aria-current={index === i ? "true" : undefined}
              aria-label={`Show slide ${i + 1}: ${s.label}`}
              onClick={() => setIndex(i)}
            >
              <span />
            </button>
          ))}
        </div>
        <span className={styles.caption}>Illustrative image</span>
        <button aria-label="Previous slide" onClick={() => move(-1)}>
          <ChevronLeft size={21} />
        </button>
        <button aria-label="Next slide" onClick={() => move(1)}>
          <ChevronRight size={21} />
        </button>
      </div>
      <dialog
        className={styles.guide}
        ref={dialog}
        aria-labelledby="guide-title"
        onClose={() => setOpen(false)}
      >
        <button
          aria-label="Close guide"
          onClick={() => dialog.current?.close()}
        >
          <X size={22} />
        </button>
        <h2 id="guide-title">{slide.guide}</h2>
        {slide.notes?.map((note) => (
          <p key={note}>{note}</p>
        ))}
        <Link href="/#pickup-info" onClick={() => dialog.current?.close()}>
          Contact us about a laptop →
        </Link>
      </dialog>
    </section>
  );
}
