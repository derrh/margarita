import { type ComponentProps, useState } from "react";

// Adapted from shadcn/ui's MIT-licensed Card, Table, Badge, Avatar and Skeleton components.
// Local CSS replaces Tailwind utilities; attribution is in THIRD_PARTY_NOTICES.md.
export function Card({ className = "", ...props }: ComponentProps<"div">) {
  return <div data-slot="card" className={`card ${className}`} {...props} />;
}
export function CardHeader({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={`card-header ${className}`}
      {...props}
    />
  );
}
export function CardContent({
  className = "",
  ...props
}: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={`card-content ${className}`}
      {...props}
    />
  );
}
export function Badge({ className = "", ...props }: ComponentProps<"span">) {
  return <span data-slot="badge" className={`badge ${className}`} {...props} />;
}
export function Skeleton({ className = "", ...props }: ComponentProps<"div">) {
  return (
    <div data-slot="skeleton" className={`skeleton ${className}`} {...props} />
  );
}
export function Avatar({
  src,
  fallback,
  alt,
}: {
  src: string;
  fallback: string;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <span data-slot="avatar" className="avatar" title={src}>
      {failed ? (
        <span data-slot="avatar-fallback" className="avatar-fallback">
          {fallback}
        </span>
      ) : (
        <img
          data-slot="avatar-image"
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}
export function NodeHeading({
  label,
  component,
}: {
  label: string;
  component: string;
}) {
  return (
    <div className="node-heading">
      <h3>{label}</h3>
      <span>{component}</span>
    </div>
  );
}
export function Table({ className = "", ...props }: ComponentProps<"table">) {
  return (
    <div data-slot="table-container" className="table-container">
      <table data-slot="table" className={`table ${className}`} {...props} />
    </div>
  );
}
