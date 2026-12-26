"use client";
import { Search, X } from "lucide-react";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
export default function SearchBar({
  query,
  filters,
  action,
}: {
  query: string;
  filters: Record<string, string>;
  action: string;
}) {
  const [value, setValue] = useState(query);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  return (
    <form action={action} role="search">
      {Object.entries(filters).map(([key, v]) => (
        <input type="hidden" key={key} name={key} value={v} />
      ))}
      <div className="search-box">
        <input
          ref={input}
          name="q"
          aria-label="Search inventory"
          placeholder={
            'Search products, specs, or try "laptop under 300", "under 100"...'
          }
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        {(value || query) && (
          <button
            className="erase"
            type="button"
            aria-label="Clear search text"
            onClick={() => {
              setValue("");
              input.current?.focus();
              if (query)
                router.push(action + "?" + new URLSearchParams(filters));
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>
      <button aria-label="Search">
        <Search size={20} />
      </button>
    </form>
  );
}
