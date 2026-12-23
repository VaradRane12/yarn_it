// "Your order is ready" email. Table layout + inline styles: email clients ignore modern CSS.
// No imports so it can be previewed with plain `node`.
const INK = "#1d1028";
const CREAM = "#fff4e4";
const DISPLAY = "Impact, 'Arial Narrow Bold', 'Helvetica Neue', Arial, sans-serif";
const BODY = "'Helvetica Neue', Helvetica, Arial, sans-serif";

export function balanceEmailHtml({
  orderId,
  due,
  payUrl,
  photos,
}: {
  orderId: string;
  due: number;
  payUrl: string;
  photos: string[];
}) {
  const imgs = photos
    .map(
      (p) =>
        `<img src="${encodeURI(p)}" alt="Your finished order" width="220" height="220" style="display:inline-block;width:220px;height:220px;margin:6px;border:3px solid ${INK};border-radius:20px;" />`,
    )
    .join("");
  return `<!doctype html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Yarn it</title></head>
<body style="margin:0;padding:0;background:${CREAM};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td style="padding:0 0 16px;font:44px ${DISPLAY};letter-spacing:1px;text-transform:uppercase;color:${INK};">Yarn it <span style="font-size:28px;">🧶</span></td></tr>
        <tr><td style="background:#ffffff;border:3px solid ${INK};border-radius:28px;box-shadow:6px 6px 0 ${INK};overflow:hidden;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="background:#b9a2ff;border-bottom:3px solid ${INK};padding:14px 28px;font:700 12px ${BODY};letter-spacing:3px;text-transform:uppercase;color:${INK};">✺ Order ${orderId}</td></tr>
            <tr><td align="center" style="padding:24px 24px 0;font:36px/1.05 ${DISPLAY};text-transform:uppercase;color:${INK};">Your order is ready!</td></tr>
            <tr><td align="center" style="padding:18px 24px 0;">
              <a href="${payUrl}" style="display:inline-block;background:#ff6f4f;border:3px solid ${INK};border-radius:999px;padding:14px 32px;font:22px ${DISPLAY};text-transform:uppercase;letter-spacing:1px;color:${INK};text-decoration:none;">Pay ₹${due}</a>
            </td></tr>
            <tr><td style="padding:18px 24px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#74e4b5;border:3px solid ${INK};border-radius:20px;"><tr><td align="center" style="padding:14px 18px;font:15px/1.5 ${BODY};color:${INK};">📦 Once your payment is received, we will ship your order.</td></tr></table>
            </td></tr>
            <tr><td align="center" style="padding:18px 16px 22px;">${imgs}</td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:18px 8px;font:12px/1.5 ${BODY};color:${INK};opacity:.7;">Questions? Just reply to this email.<br/><a href="https://yarnit.store" style="color:${INK};">yarnit.store</a> · Crocheted by hand, one loop at a time.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export function reviewEmailHtml({ orderId, reviewUrl }: { orderId: string; reviewUrl: string }) {
  return `<!doctype html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Yarn it</title></head>
<body style="margin:0;padding:0;background:${CREAM};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td style="padding:0 0 16px;font:44px ${DISPLAY};letter-spacing:1px;text-transform:uppercase;color:${INK};">Yarn it <span style="font-size:28px;">🧶</span></td></tr>
        <tr><td style="background:#ffffff;border:3px solid ${INK};border-radius:28px;box-shadow:6px 6px 0 ${INK};overflow:hidden;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="background:#b9a2ff;border-bottom:3px solid ${INK};padding:14px 28px;font:700 12px ${BODY};letter-spacing:3px;text-transform:uppercase;color:${INK};">✺ Order ${orderId}</td></tr>
            <tr><td align="center" style="padding:24px 24px 0;font:36px/1.05 ${DISPLAY};text-transform:uppercase;color:${INK};">How did we do?</td></tr>
            <tr><td align="center" style="padding:14px 28px 0;font:15px/1.5 ${BODY};color:${INK};">We hope your new yarn friend arrived safely. A quick review helps a small handmade shop a lot.</td></tr>
            <tr><td align="center" style="padding:22px 24px 28px;">
              <a href="${reviewUrl}" style="display:inline-block;background:#ff6f4f;border:3px solid ${INK};border-radius:999px;padding:14px 32px;font:22px ${DISPLAY};text-transform:uppercase;letter-spacing:1px;color:${INK};text-decoration:none;">Leave a review</a>
            </td></tr>
          </table>
        </td></tr>
        <tr><td style="padding:18px 8px;font:12px/1.5 ${BODY};color:${INK};opacity:.7;">Questions? Just reply to this email.<br/><a href="https://yarnit.store" style="color:${INK};">yarnit.store</a> · Crocheted by hand, one loop at a time.</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
