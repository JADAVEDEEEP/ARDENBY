export function SectionCard({
  id,
  title,
  aside,
  children,
}: {
  id: string;
  title: string;
  /** Right side of the header: a note or an action. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="ck-card" aria-labelledby={id}>
      <header className="ck-card-head">
        <h2 id={id} className="ck-h">
          {title}
        </h2>
        {aside}
      </header>
      {children}
    </section>
  );
}
