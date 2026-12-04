export function SectionCard({
  id,
  number,
  title,
  aside,
  children,
}: {
  id: string;
  number: number;
  title: string;
  /** Right side of the header: a note or an action button. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="ck-card" aria-labelledby={id}>
      <header className="ck-card-head">
        <div className="ck-card-title">
          <span className="ck-num" aria-hidden>
            {number}
          </span>
          <h2 id={id} className="ck-h">
            {title}
          </h2>
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}
