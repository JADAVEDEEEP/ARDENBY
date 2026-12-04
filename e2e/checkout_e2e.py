"""Checkout end-to-end checks (Python Playwright, API fully mocked).

Run with the storefront on http://localhost:3000:
    pip install playwright && python e2e/checkout_e2e.py
Covers: COD success, order failure then retry (same Idempotency-Key, one order), and abandoning
checkout (nothing is placed). Razorpay's real popup is not driven here: use test mode by hand
(see README, "Razorpay test mode").
"""
import json
import sys
from playwright.sync_api import sync_playwright

ITEMS=[
 dict(id='c1',product_id='p1',variant_id='v1',size='S',color='Black',quantity=2,product_name_snapshot='Lightning Logo Oversized T-Shirt',image_snapshot='',price_snapshot=679,mrp_snapshot=799),
 dict(id='c2',product_id='p2',variant_id='v2',size='S',color='Dark Brown and Cream',quantity=1,product_name_snapshot='Dragon Oversized Polo',image_snapshot='',price_snapshot=849,mrp_snapshot=999),
 dict(id='c3',product_id='p3',variant_id='v3',size='M',color='Plum',quantity=1,product_name_snapshot='Eclipse Moth Relaxed Trousers',image_snapshot='',price_snapshot=1105,mrp_snapshot=1299),
]
ADDR=[
 dict(id='a1',name='Rohan Shah',phone='9876543221',pincode='380006',address='12, Sample Society, Ranip',city='Ahmedabad',state='Gujarat',address_type='Home',is_default=True),
 dict(id='a2',name='Rohan Shah',phone='9876543221',pincode='380054',address='4th Floor, Sample Tower, SG Highway',city='Ahmedabad',state='Gujarat',address_type='Work',is_default=False),
]
def handle(route):
    u=route.request.url; m=route.request.method
    def j(o,s=200): route.fulfill(status=s,content_type='application/json',body=json.dumps(o),headers={'access-control-allow-origin':'http://localhost:3000','access-control-allow-credentials':'true'})
    if m=='OPTIONS': return route.fulfill(status=204,headers={'access-control-allow-origin':'http://localhost:3000','access-control-allow-credentials':'true','access-control-allow-headers':'*','access-control-allow-methods':'*'})
    if '/api/cart' in u and m=='GET': return j({'items':ITEMS})
    if '/api/addresses' in u and m=='GET': return j({'addresses':ADDR})
    if 'my-pricing' in u: return j({'success':True,'member':{'planName':'KOVENIK MEMBER','planSlug':'m','tierRank':1,'discountPercent':15,'freeDelivery':True},'prices':{}})
    if 'coupons/validate' in u: return j({'message':'This coupon has expired.'},400)
    return j({})

ITEMS[0]['quantity'] = 1  # keep the bag under the 3,000 COD limit
H = {'access-control-allow-origin': 'http://localhost:3000', 'access-control-allow-credentials': 'true'}
posts = []
fail_next = [False]

def handle_orders(route):
    u, m = route.request.url, route.request.method
    if '/api/orders' in u and m == 'POST':
        posts.append(route.request.headers.get('idempotency-key'))
        if fail_next[0]:
            fail_next[0] = False
            return route.fulfill(status=500, content_type='application/json', headers=H, body=json.dumps({'success': False, 'message': 'Something went wrong. Please try again.'}))
        return route.fulfill(status=201, content_type='application/json', headers=H, body=json.dumps({'success': True, 'order': {'id': 'o1', 'orderNumber': 'ARD-1'}}))
    return handle(route)

def new_page(b):
    ctx = b.new_context(viewport=dict(width=1440, height=900))
    ctx.add_init_script("localStorage.setItem('ardenby_token','x')")
    pg = ctx.new_page()
    pg.route('**/api/**', handle_orders)
    pg.goto('http://localhost:3000/checkout', wait_until='networkidle')
    pg.wait_for_timeout(1200)
    pg.locator('input[type=radio][value=cod]').check(force=True)
    return pg

results = []
def check(name, ok):
    results.append(ok)
    print(('PASS ' if ok else 'FAIL ') + name)

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome')

    # 1. success
    pg = new_page(b)
    pg.locator('.ck-pay-wrap button[type=submit]').click()
    pg.wait_for_selector('text=Your order is confirmed', timeout=8000)
    check('COD success shows confirmation', True)
    check('exactly one order request, with an idempotency key', len(posts) == 1 and bool(posts[0]))

    # 2. failure then retry
    posts.clear(); fail_next[0] = True
    pg = new_page(b)
    btn = pg.locator('.ck-pay-wrap button[type=submit]')
    btn.click(); pg.wait_for_timeout(1500)
    check('failure keeps the customer on checkout with an alert', pg.locator('[role=alert], .ck-notice').count() > 0 and pg.locator('text=Your order is confirmed').count() == 0)
    btn.click()
    pg.wait_for_selector('text=Your order is confirmed', timeout=8000)
    check('retry succeeds', True)
    check('retry reuses the same idempotency key', len(posts) == 2 and posts[0] == posts[1])

    # 3. abandon
    posts.clear()
    pg = new_page(b)
    pg.goto('http://localhost:3000/shop', wait_until='domcontentloaded')
    check('abandoning places no order', len(posts) == 0)
    b.close()

sys.exit(0 if all(results) else 1)
