import './checkout.css';

// Checkout uses the site-wide navbar and footer (rendered by SiteShell).
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return <div className="ck-root">{children}</div>;
}
