import type { WinTickerConfig } from "../types/site";

export function WinTicker({ config }: { config: WinTickerConfig }) {
  if (!config.enabled || config.items.length === 0) return null;

  // Duplicate items twice so the marquee loops seamlessly across wide viewports
  const repeated = [...config.items, ...config.items, ...config.items, ...config.items];

  return (
    <div
      className="relative overflow-hidden py-2.5"
      style={{
        background: `linear-gradient(90deg, ${config.bgFrom}, ${config.bgTo}, ${config.bgFrom})`,
        boxShadow: `0 0 22px -4px ${config.glowColor}, inset 0 -1px 0 rgba(255,255,255,0.12)`,
      }}
      aria-label="Recent winning slips"
    >
      <div className="flex overflow-hidden">
        <div
          className="flex shrink-0 whitespace-nowrap will-change-transform"
          style={{
            animation: `ticker ${Math.max(4, config.speed)}s linear infinite`,
            fontSize: `${config.fontSize}px`,
            letterSpacing: `${config.letterSpacing}em`,
            fontWeight: config.bold ? 800 : 500,
            fontStyle: config.italic ? "italic" : "normal",
            textTransform: config.uppercase ? "uppercase" : "none",
          }}
        >
          {repeated.map((item, idx) => (
            <span key={idx} className="flex items-center gap-2 px-4">
              <span style={{ color: config.moneyColor }}>•</span>
              <span style={{ color: config.teamColor }}>{item.match}</span>
              <span style={{ color: config.statusColor }}>— {item.status}</span>
              <span style={{ color: config.moneyColor }}>
                {item.currency} {item.amount}
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
