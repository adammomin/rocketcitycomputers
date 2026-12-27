"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Info,
  Check,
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
    guide: "Find a refurbished laptop that fits your budget",
    intro:
      "Start with the lowest price, then compare the features that matter for your workday.",
    notes: [
      [
        "Set a spending limit",
        "Use the maximum price filter to narrow the list without losing sight of key specs.",
      ],
      [
        "Compare memory and storage",
        "For multitasking, compare RAM. For large files and photos, look at SSD capacity.",
      ],
      [
        "Check what comes with it",
        "Look under Included for a power adapter so you can budget for any extras.",
      ],
    ],
    trust:
      "Each listing shows the model and price together. Confirm current availability before reserving.",
    action: "Shop refurbished laptops by price",
    href: "/category/laptops?grade=Refurbished&sort=low",
  },
  {
    label: "Quality inspection",
    title: "Look beyond",
    accent: "the specs.",
    body: "Ask about the battery, display and ports before you choose a refurbished laptop.",
    cta: "Our Quality Inspection Process",
    guide: "What a laptop inspection tells you",
    intro:
      "Our inspection checklist covers six everyday functions. Use it to ask for results on the exact laptop you’re considering.",
    notes: [
      [
        "Screen and keyboard",
        "Ask about display blemishes and keys that stick or miss a press.",
      ],
      [
        "Ports and Wi-Fi",
        "Confirm the connections you need for a monitor, dock or wireless network.",
      ],
      [
        "Battery and charging",
        "Ask whether the laptop charges and how long it ran unplugged. These are separate checks.",
      ],
    ],
    trust:
      "“Unknown” means unconfirmed. Use the item ID to request any recorded results before you reserve.",
    action: "Review refurbished laptop listings",
    href: "/category/laptops?grade=Refurbished",
  },
  {
    label: "Shopping guide",
    title: "Know what",
    accent: "you’re buying.",
    body: "Check included accessories, condition notes and estimated costs before you decide.",
    cta: "Buy With Confidence",
    guide: "Know the cost before you reserve",
    intro:
      "Compare the full cost of a business computer, whether you’re choosing local pickup or U.S. shipping.",
    notes: [
      [
        "Check for extras",
        "Read the Included and Compatibility notes before adding a charger or dock.",
      ],
      [
        "Estimate delivery costs",
        "Add a computer to your cart and enter your state and ZIP code at checkout for shipping and tax estimates.",
      ],
      [
        "Compare local pickup",
        "In the Madison or Huntsville area? Select Local Pickup to compare totals, then arrange an appointment.",
      ],
    ],
    trust:
      "An estimate creates no order or charge. Confirm the final price and any return or warranty terms before buying.",
    action: "Browse available laptops",
    href: "/category/laptops?stock=on",
  },
  {
    label: "Condition guide",
    title: "Compare grades.",
    accent: "See the wear.",
    body: "From light marks to visible scuffs, see how cosmetic grades describe everyday wear.",
    cta: "Explore Laptop Condition Grades",
    guide: "Grade A or Grade B? See what changes",
    intro:
      "Cosmetic grades describe visible wear. Decide how much the finish matters before you compare prices.",
    notes: [
      [
        "Grade A · Minor wear",
        "Start here if you want a cleaner finish for meetings or client visits.",
      ],
      [
        "Grade B · Visible wear",
        "Expect more noticeable scuffs or surface marks. Compare the price if those marks won’t bother you.",
      ],
      [
        "Check the individual laptop",
        "Look under Defects for wear notes. If you see stock images, ask for photos of the actual unit.",
      ],
    ],
    trust:
      "A cosmetic grade doesn’t measure battery life or performance. Check the battery notes and specs separately.",
    action: "Compare laptop condition grades",
    href: "/category/laptops",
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
  const dialogs = useRef<Array<HTMLDialogElement | null>>([]);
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
          <button
            type="button"
            className={styles.cta}
            aria-haspopup="dialog"
            aria-controls={`hero-guide-${index}`}
            onClick={() => {
              setOpen(true);
              const modal = dialogs.current[index];
              modal?.showModal();
              modal?.querySelector("h2")?.scrollIntoView({ block: "nearest" });
            }}
          >
            {slide.cta}
            <ArrowRight size={18} aria-hidden="true" />
          </button>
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
      {slides.map((item, i) => {
        const id = `hero-guide-${i}`;
        return (
          <dialog
            key={id}
            id={id}
            className={styles.guide}
            ref={(node) => {
              dialogs.current[i] = node;
            }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={id + "-title"}
            aria-describedby={id + "-intro"}
            onClose={() => setOpen(false)}
          >
            <div className={styles.guideTop}>
              <span>{item.label}</span>
              <button
                type="button"
                aria-label="Close guide"
                onClick={() => dialogs.current[i]?.close()}
              >
                <X size={21} aria-hidden="true" />
              </button>
            </div>
            <div className={styles.guideBody}>
              <h2 id={id + "-title"}>{item.guide}</h2>
              <p id={id + "-intro"}>{item.intro}</p>
              <ul>
                {item.notes.map(([heading, detail]) => (
                  <li key={heading}>
                    <Check size={18} aria-hidden="true" />
                    <div>
                      <h3>{heading}</h3>
                      <p>{detail}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <p className={styles.assurance}>
                <Info size={18} aria-hidden="true" />
                {item.trust}
              </p>
            </div>
            <div className={styles.guideAction}>
              <Link
                className={styles.cta}
                href={item.href}
                onClick={() => dialogs.current[i]?.close()}
              >
                {item.action}
                <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
          </dialog>
        );
      })}
    </section>
  );
}
