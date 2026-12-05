// Avatares con iniciales y color estable por nombre.

const AV_COLORS = ["#a9482c", "#21606e", "#6c8b6e", "#b23a6b", "#d49a2c", "#45273f", "#3d8b78", "#1b2536", "#e2733a", "#7a5c3e"];

export function initials(name: string) {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (w.length === 0) return "?";
  const a = w[0][0] ?? "";
  const b = w.length > 1 ? w[w.length - 1][0] : (w[0][1] ?? "");
  return (a + b).toUpperCase();
}

export function avatarColor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AV_COLORS[h % AV_COLORS.length];
}

type AvatarProps = { name: string; size?: number; className?: string; title?: string };

/** `<Avatar name="Ana López" size={32} />` */
export function Avatar({ name, size = 32, className = "", title }: AvatarProps) {
  return (
    <span
      className={`avatar ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38), ["--av" as string]: avatarColor(name) }}
      title={title ?? name}
      aria-label={name}
      role="img"
    >
      {initials(name)}
    </span>
  );
}

type StackProps = {
  people: { id?: string; name: string }[];
  max?: number;
  size?: number;
  /** Color del aro que separa cada avatar (el fondo sobre el que van). */
  ring?: string;
  className?: string;
};

/** Pila de avatares encimados con "+N". */
export function AvatarStack({ people, max = 4, size = 28, ring, className = "" }: StackProps) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <span
      className={`avatar-stack inline-flex items-center ${className}`}
      style={{ ["--av-size" as string]: `${size}px`, ...(ring ? { ["--av-ring" as string]: ring } : {}) }}
    >
      {shown.map((p, i) => (
        <Avatar key={p.id ?? i} name={p.name} size={size} />
      ))}
      {extra > 0 ? (
        <span
          className="avatar tnum"
          style={{ width: size, height: size, fontSize: Math.round(size * 0.36), ["--av" as string]: "rgb(0 0 0 / 0.35)" }}
          aria-label={`y ${extra} más`}
        >
          +{extra}
        </span>
      ) : null}
    </span>
  );
}
