import { ProductImage } from "./product-image";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { type Product, categories } from "../lib/catalog";
const variants = cva("btn", {
  variants: { variant: { default: "primary", outline: "outlineBtn" } },
  defaultVariants: { variant: "default" },
});
export function Button({
  asChild,
  variant,
  ...props
}: React.ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "default" | "outline";
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp {...props} className={variants({ variant })} />;
}
export function Form({
  a,
  id = "",
  children,
  label,
  disabled = false,
}: {
  a: string;
  id?: string;
  children?: React.ReactNode;
  label?: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <form
      method="post"
      action="/action"
      encType={a === "upload" ? "multipart/form-data" : undefined}
    >
      <input type="hidden" name="action" value={a} />
      <input type="hidden" name="id" value={id} />
      {children}
      <Button
        disabled={disabled}
        variant={
          ["wish", "remove", "unwish", "logout", "cancel", "archive"].includes(
            a,
          )
            ? "outline"
            : "default"
        }
      >
        {label || a}
      </Button>
    </form>
  );
}
export function Field({
  k,
  label = k,
  value = "",
  type = "text",
  required = true,
}: {
  k: string;
  label?: string;
  value?: string | number;
  type?: string;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      <input
        name={k}
        type={type}
        defaultValue={value}
        required={required}
        min={type === "number" ? 0 : undefined}
      />
    </label>
  );
}
export function Select({
  k,
  options,
  value,
}: {
  k: string;
  options: string[];
  value?: string;
}) {
  return (
    <label>
      {k}
      <select name={k} defaultValue={value}>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
}
export function Artwork({ p }: { p: Product }) {
  if (p.photos.length) return <ProductImage photo={p.photos[0]} lazy />;
  const i = categories.indexOf(p.category);
  return (
    <svg
      viewBox="0 0 300 190"
      role="img"
      aria-label={p.category + " placeholder"}
    >
      <defs>
        <linearGradient id={p.id + "-g"} x2="1" y2=".8">
          <stop stopColor="#071e59" />
          <stop
            offset=".57"
            stopColor={p.name.includes("Lenovo") ? "#7c3aed" : "#2563eb"}
          />
          <stop offset="1" stopColor="#62ebff" />
        </linearGradient>
      </defs>
      <ellipse cx="150" cy="162" rx="112" ry="7" fill="#0f172a" opacity=".09" />
      {i === 1 ? (
        <g>
          <rect x="48" y="48" width="204" height="108" rx="7" fill="#202633" />
          <path
            d="M48 87h204M48 118h204"
            stroke="#080c14"
            strokeWidth="22"
            strokeDasharray="3 2"
          />
          <circle cx="72" cy="66" r="9" fill="#afbacc" />
          <path d="M208 68h28" stroke="black" strokeWidth="7" />
        </g>
      ) : i === 0 || i === 2 ? (
        <g>
          <path d="M140 118h20v40h34v6h-88v-6h34" fill="#8995a6" />
          <rect
            x="48"
            y={i ? 14 : 27}
            width="204"
            height="126"
            rx="6"
            fill="#131825"
          />
          <rect
            x="54"
            y={i ? 20 : 33}
            width="192"
            height={i ? 111 : 101}
            fill={"url(#" + p.id + "-g)"}
          />
          <path
            d="M54 110Q115 16 180 77T246 49V129H54"
            fill="#fff"
            opacity=".16"
          />
          {!i && (
            <>
              <path d="M48 140h204l22 18-5 5H31l-5-5Z" fill="#98a3b4" />
              <path
                d="M53 142h194l10 10H43"
                stroke="#334155"
                strokeWidth="3"
                fill="#202736"
              />
              <path d="M27 158h246" stroke="#e2e8f0" strokeWidth="3" />
            </>
          )}
        </g>
      ) : (
        <g>
          <path
            d="M140 83Q30 30 60 115T180 85"
            fill="none"
            stroke="#475569"
            strokeWidth="7"
          />
          <rect x="100" y="60" width="130" height="86" rx="16" fill="#212939" />
          <path
            d="M115 112h100"
            stroke="#090d14"
            strokeWidth="10"
            strokeDasharray="20 10"
          />
        </g>
      )}
    </svg>
  );
}
