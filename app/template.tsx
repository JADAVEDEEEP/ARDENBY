// Page transition: every route change fades the new page in (opacity only, 360ms, off for reduced motion).
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="ds-page">{children}</div>;
}
