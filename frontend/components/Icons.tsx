// Little coloured icons shown next to issue types, priorities and status badges
const TYPE_ICON: Record<string, [string, string]> = {
  Bug: ['#e5484d', '●'], Task: ['#2f7bea', '✓'], Story: ['#22a06b', '▮'], Improvement: ['#8b5cf6', '↑'],
};
const PRIORITY_ICON: Record<string, [string, string]> = {
  'Not prioritized': ['#8a94a6', '○'], Lowest: ['#2f7bea', '⇣'], Low: ['#2f7bea', '↓'],
  Medium: ['#f08c1a', '='], High: ['#e5484d', '↑'], Highest: ['#c0262b', '⇡'],
};

export function TypeIcon({ type }: { type: string }) {
  const [color, glyph] = TYPE_ICON[type] || TYPE_ICON.Bug;
  return <span className="ticon" style={{ background: color }}>{glyph}</span>;
}

export function PriorityIcon({ priority }: { priority: string }) {
  const [color, glyph] = PRIORITY_ICON[priority] || PRIORITY_ICON['Not prioritized'];
  return <span className="picon" style={{ color }}>{glyph}</span>;
}

export function StatusBadge({ status }: { status: string }) {
  return <span className={`badge ${status.replace(' ', '-')}`}>{status}</span>;
}

export function Avatar({ text, none = false }: { text: string; none?: boolean }) {
  return <span className={`avatar${none ? ' none' : ''}`}>{text}</span>;
}
