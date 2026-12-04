'use client';

import { useDeliveryWindow } from '@/hooks/use-delivery-window';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ShieldCheck, ShoppingBag } from 'lucide-react';
import { toast } from 'sonner';
import { useCartStore, waitForPendingCartUpdates } from '@/store/cart-store';
import { startRazorpayPayment } from '@/lib/razorpay-checkout';
import { calculateCartPricing, COD_LIMIT_MESSAGE } from '@/lib/pricing';
import { useMemberCartItems } from '@/hooks/use-member-pricing';
import { useCartCoupon } from '@/features/cart/use-cart-coupon';
import { track } from '@/lib/analytics';
import { useOnline } from '@/hooks/use-online';

import { AddressManager } from './_components/address-manager';
import { PaymentSection } from './_components/payment-section';
import { DeliveryOption } from './_components/delivery-option';
import { SectionCard } from './_components/section-card';
import { Hero } from './_components/hero';
import { Steps } from './_components/steps';
import {
  OrderSummary,
  PlaceOrderButton,
  StickyPayBar,
  TrustRow,
} from './_components/order-summary';
import { ChangeNotice, ConfirmedCard, StatusPanel, type ChangeNoticeData } from './_components/status-panel';
import {
  ApiError,
  apiRequest,
  friendlyError,
  type Address,
  type PaymentId,
  type Phase,
} from './_components/shared';
import { CustomerAuthGate } from '@/components/auth/customer-auth-gate';

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="ck">{children}</div>;
}

function CenterCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[55vh] max-w-xl items-center justify-center px-4 py-16">
      <div className="ck-card w-full" style={{ textAlign: 'center' }}>{children}</div>
    </div>
  );
}

function CheckoutSkeleton() {
  return (
    <Shell>
      <div className="ck-main" aria-busy="true" aria-label="Loading checkout">
        <div className="ck-left">
          <div className="ck-skel" style={{ height: 300, borderRadius: 20 }} />
          <div className="ck-skel" style={{ height: 130, borderRadius: 20 }} />
          <div className="ck-skel" style={{ height: 360, borderRadius: 20 }} />
        </div>
        <div className="ck-aside">
          <div className="ck-skel" style={{ height: 520, borderRadius: 20 }} />
        </div>
      </div>
    </Shell>
  );
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

type PendingOrder = { id: string; number: string; addressId: string };

const BUSY_LABEL: Partial<Record<Phase, string>> = {
  creating: 'Creating order…',
  opening: 'Opening Razorpay…',
  awaiting: 'Awaiting payment…',
  verifying: 'Verifying…',
};

function CheckoutPageView() {
  const storeItems = useCartStore((state) => state.items);
  // Member prices for display; the server recomputes the payable amount when the order is placed.
  const memberCart = useMemberCartItems(storeItems);
  const items = memberCart.items;
  const clearCart = useCartStore((state) => state.clearCart);

  // Hydration fix: the persisted cart only exists on the client, so the server
  // and the first client render must output the same neutral markup. We switch
  // to the real checkout UI only after mount.
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const initializeCart = async () => {
      try {
        const token = window.localStorage.getItem('ardenby_token');
        const cartState = useCartStore.getState();

        if (token) {
          // Keep the current in-memory cart (including the latest optimistic
          // quantity changes). Only fetch the server cart when the store is empty.
          if (cartState.items.length === 0) {
            await cartState.loadUserCart();
          }
        } else {
          cartState.loadGuestCart();
        }
      } catch (error) {
        console.error('Unable to initialize checkout cart:', error);
      } finally {
        if (!cancelled) setMounted(true);
      }
    };

    void initializeCart();

    return () => {
      cancelled = true;
    };
  }, []);

  // Coupon state is shared with the cart drawer / cart page (same validate
  // endpoint, server sync and localStorage record).
  const rawSubtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const coupon = useCartCoupon(rawSubtotal);

  const [placed, setPlaced] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [failure, setFailure] = useState('');
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [pendingOrder, setPendingOrder] = useState<PendingOrder | null>(null);
  const [selectedPayment, setSelectedPayment] = useState<PaymentId>('online');
  const [selectedAddress, setSelectedAddress] = useState<Address | null>(null);
  const placedWindow = useDeliveryWindow(selectedAddress?.pincode);
  const [notice, setNotice] = useState<ChangeNoticeData | null>(null);
  const online = useOnline();
  // One Idempotency-Key per distinct attempt: a double click, refresh-and-retry or flaky-network resend of the
  // SAME order reuses it (the server then creates only one order); changing address, method or total starts a new one.
  const attempt = useRef<{ sig: string; key: string } | null>(null);

  // A ref (not state) so a double click can never start two orders before
  // React re-renders with the disabled button.
  const lock = useRef(false);
  const statusRef = useRef<HTMLDivElement>(null);

  const startedTracked = useRef(false);

  const busy = phase === 'creating' || phase === 'opening' || phase === 'awaiting' || phase === 'verifying';

  useEffect(() => {
    if (mounted && items.length > 0 && !startedTracked.current) {
      startedTracked.current = true;
      track('checkout_started', { items: items.reduce((n, i) => n + i.quantity, 0), value: rawSubtotal });
    }
  }, [mounted, items, rawSubtotal]);

  useEffect(() => {
    if (phase === 'failed') {
      statusRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [phase]);

  const fail = (message: string) => {
    setFailure(message);
    setPhase('failed');
  };

  // Opens Razorpay for an order that is waiting for payment. Resolves once the
  // flow reached a final state; the caller owns the lock.
  const payPendingOrder = async (
    id: string,
    number: string,
    prefill?: { name?: string; contact?: string }
  ) => {
    setPhase('opening');

    track('payment_initiated', { method: 'online' });
    const result = await startRazorpayPayment(id, prefill, (p) =>
      setPhase(p === 'opened' ? 'awaiting' : 'verifying')
    );

    if (result.status === 'paid') {
      track('order_placed', { method: 'online' });
      setOrderNumber(result.orderNumber);
      setPendingOrder(null);
      clearCart();
      setPhase('confirmed');
      setPlaced(true);
      return;
    }

    track('payment_failed', { method: 'online', reason: result.status });
    if (result.status === 'failed') {
      fail(result.message);
    } else {
      fail(`Payment for order ${number} was not completed. Your cart is safe, so you can try again.`);
    }
  };

  const retryPayment = async () => {
    if (!pendingOrder || lock.current) return;
    lock.current = true;
    try {
      await payPendingOrder(
        pendingOrder.id,
        pendingOrder.number,
        selectedAddress ? { name: selectedAddress.name, contact: selectedAddress.phone } : undefined
      );
    } catch (error) {
      fail(friendlyError(error, 'Unable to start payment. Please try again.'));
    } finally {
      lock.current = false;
    }
  };

  // Creates the real order on the server. The server prices it from the
  // account's server cart, so wait for any in-flight cart edits first.
  const placeOrder = async () => {
    if (lock.current || !selectedAddress) return;
    lock.current = true;

    if (selectedPayment === 'cod' && !codAvailable) {
      lock.current = false;
      setSelectedPayment('online');
      toast.error(COD_LIMIT_MESSAGE);
      return;
    }

    const isOnline = selectedPayment === 'online';
    const { id: addressId, name, phone, pincode, address, city, state } = selectedAddress;

    try {
      // An unpaid online order for this same address is resumed, not duplicated.
      if (isOnline && pendingOrder && pendingOrder.addressId === addressId) {
        await payPendingOrder(pendingOrder.id, pendingOrder.number, { name, contact: phone });
        return;
      }

      setFailure('');
      setPendingOrder(null);
      setPhase('creating');

      await waitForPendingCartUpdates();

      const sig = `${addressId}|${isOnline ? 'online' : 'cod'}|${totalPaise}|${items.map((i) => `${i.variantId}x${i.quantity}`).join(',')}`;
      if (attempt.current?.sig !== sig) attempt.current = { sig, key: newIdempotencyKey() };

      const data = await apiRequest('/api/orders', {
        method: 'POST',
        headers: { 'Idempotency-Key': attempt.current.key },
        body: JSON.stringify({
          paymentMethod: isOnline ? 'online' : 'cod',
          // The saved address is referenced by id (the server checks it is yours and validates it again).
          addressId,
          shippingAddress: { name, phone, pincode, address, city, state },
          // What this screen shows. Display only: the server prices the order itself and only compares.
          expectedTotal: total,
        }),
      });

      const order = data?.order;
      setOrderNumber(order?.orderNumber ?? null);

      if (!isOnline) {
        track('order_placed', { method: 'cod' });
        clearCart();
        setPhase('confirmed');
        setPlaced(true);
        return;
      }

      // Online: the cart is kept until the payment is verified, so a failed or
      // cancelled payment loses nothing.
      setPendingOrder({ id: order.id, number: order.orderNumber, addressId });
      await payPendingOrder(order.id, order.orderNumber, { name, contact: phone });
    } catch (error) {
      // Price or stock moved while the customer was on this page: say so, refresh the bag, and let them
      // review the new total before ordering again (nothing was created on the server).
      if (error instanceof ApiError && (error.code === 'PRICE_CHANGED' || error.code === 'OUT_OF_STOCK')) {
        attempt.current = null;
        setPhase('idle');
        setNotice({
          kind: error.code,
          message: error.message,
          currentTotal: error.currentTotal,
          items: error.items,
        });
        void useCartStore.getState().loadUserCart();
        window.setTimeout(() => statusRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
        return;
      }
      track('payment_failed', { method: isOnline ? 'online' : 'cod', reason: error instanceof ApiError ? error.code ?? 'api' : 'error' });
      fail(
        error instanceof Error && error.message === 'AUTH_REQUIRED'
          ? 'Please sign in to place your order.'
          : friendlyError(error, 'Unable to place your order. Please try again.')
      );
    } finally {
      lock.current = false;
    }
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    // Guard against React portal events bubbling from the address modal.
    if (e.currentTarget !== e.target) return;
    e.preventDefault();

    if (lock.current) return;

    if (!navigator.onLine) {
      toast.error('You are offline. Reconnect to place your order.');
      return;
    }

    setNotice(null);
    const signedIn = Boolean(localStorage.getItem('ardenby_token'));

    if (!selectedAddress) {
      toast.error(
        signedIn
          ? 'Please add or select a delivery address first.'
          : 'Please sign in and choose a delivery address to place your order.'
      );
      if (!signedIn) window.dispatchEvent(new Event('ardenby-open-auth'));
      return;
    }

    void placeOrder();
  };

  // Shared with the cart and the order API (lib/pricing.ts).
  const baseOptions = { freeShipping: memberCart.freeShipping };
  const { codAvailable } = calculateCartPricing(items, coupon.pricingCoupon, baseOptions);
  const codSelected = selectedPayment === 'cod' && codAvailable;
  const { subtotal, taxableAmount, taxIncluded, totalPaise, productSavings: calcProductSavings, discount, shipping, gst, codFee, codFeeTax, total, totalSavings } = calculateCartPricing(
    items,
    coupon.pricingCoupon,
    { ...baseOptions, cod: codSelected }
  );
  // COD switches itself off when the goods value goes over the limit (and the server
  // refuses it too); the customer is moved to online payment.
  useEffect(() => {
    if (!codAvailable && selectedPayment === 'cod') setSelectedPayment('online');
  }, [codAvailable, selectedPayment]);
  const itemCount = items.reduce((acc, item) => acc + item.quantity, 0);
  const productSavings = calcProductSavings;
  const memberSavings = Math.min(memberCart.memberSavings, productSavings);
  const pricing = {
    mrpTotal: subtotal + productSavings,
    memberSavings,
    saleSavings: Math.max(0, productSavings - memberSavings),
    memberTier: memberCart.member?.planName ?? null,
    subtotal,
    discount,
    shipping,
    gst,
    taxIncluded,
    codFee: codFee + codFeeTax,
    total,
    itemCount,
    totalSavings,
  };

  const isOnline = selectedPayment === 'online';
  const ctaLabel =
    BUSY_LABEL[phase] ?? (phase === 'failed' ? 'Try again' : isOnline ? 'Place order' : 'Place COD order');
  const resumable = Boolean(pendingOrder);

  // All hooks are declared above, so these early returns are safe.
  if (!mounted) return <CheckoutSkeleton />;

  if (placed) {
    return (
      <Shell>
        <CenterCard>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 28 }}>
            <Steps placed />
          </div>
          <ConfirmedCard orderNumber={orderNumber} />
          <p style={{ margin: '24px 0 28px', fontSize: 15, lineHeight: 1.6, color: 'var(--ck-g600)' }}>
            Thank you for shopping with KOVENIK. Your order is confirmed. You can track it anytime from My Orders.
            {placedWindow.label && <> Estimated delivery: <strong>{placedWindow.label}</strong>.</>}
          </p>
          <div style={{ display: 'grid', gap: 12 }}>
            <Link href="/shop" className="ck-cta">
              Continue shopping <ArrowRight className="ck-ico-s" aria-hidden />
            </Link>
            <Link href="/orders" className="ck-ghost" style={{ minHeight: 52 }}>
              View my orders
            </Link>
          </div>
        </CenterCard>
      </Shell>
    );
  }

  if (!items.length) {
    return (
      <Shell>
        <CenterCard>
          <span className="ck-icobox" style={{ margin: '0 auto 16px', width: 56, height: 56 }} aria-hidden>
            <ShoppingBag />
          </span>
          <h1 className="ck-h" style={{ marginBottom: 8 }}>Your bag is empty</h1>
          <p style={{ margin: '0 0 24px', fontSize: 15, color: 'var(--ck-g600)' }}>
            Add something to your bag before heading to checkout.
          </p>
          <Link href="/shop" className="ck-cta">
            Shop now
          </Link>
        </CenterCard>
      </Shell>
    );
  }

  const cta = <PlaceOrderButton label={ctaLabel} busy={busy} total={total} disabled={!online} />;

  return (
    <Shell>
      <Hero itemCount={itemCount} memberShipping={memberCart.freeShipping} savings={totalSavings} />

      <form id="checkout-form" onSubmit={onSubmit} className="ck-main" noValidate>
        <div className="ck-left">
          {!online && (
            <p role="alert" className="ck-offline">
              You are offline. Your bag is safe; reconnect to place your order.
            </p>
          )}

          <AddressManager
            selectedAddressId={selectedAddress?.id || null}
            onSelect={(address) => {
              if (address && address.id !== selectedAddress?.id) track('address_selected', { addressType: address.address_type });
              setSelectedAddress(address);
            }}
          />

          <SectionCard id="delivery-method-heading" number={2} title="Delivery method">
            <DeliveryOption shipping={shipping} address={selectedAddress} />
          </SectionCard>

          <SectionCard
            id="payment-heading"
            number={3}
            title="Payment"
            aside={
              <span className="ck-card-note">
                <ShieldCheck className="ck-ico-s" aria-hidden /> Encrypted and secure
              </span>
            }
          >
            <PaymentSection value={selectedPayment} onChange={setSelectedPayment} disabled={busy} codAvailable={codAvailable} goodsValue={taxableAmount} />
          </SectionCard>

          <div ref={statusRef} style={{ scrollMarginTop: 96 }}>
            {notice && <ChangeNotice notice={notice} onDismiss={() => setNotice(null)} />}
            <StatusPanel
              phase={phase}
              message={failure}
              orderNumber={pendingOrder?.number ?? orderNumber}
              retryLabel={resumable && isOnline ? 'Retry payment' : 'Retry'}
              onRetry={() => (resumable && isOnline ? void retryPayment() : void placeOrder())}
              onReset={() => {
                setPhase('idle');
                setFailure('');
              }}
            />
          </div>

          <TrustRow className="ck-lg-down" />
        </div>

        <aside className="ck-aside" aria-label="Order summary and payment">
          <OrderSummary items={items} pricing={pricing} couponCode={coupon.couponCode} promo={coupon} cta={cta} />
        </aside>
      </form>

      <StickyPayBar total={total} label={ctaLabel} busy={busy} disabled={!online} />
    </Shell>
  );
}

// Customer-only page: signed-out visitors are asked to sign in and brought back here.
export default function CheckoutPage() {
  return (
    <CustomerAuthGate title="Sign in to check out">
      <CheckoutPageView />
    </CustomerAuthGate>
  );
}
