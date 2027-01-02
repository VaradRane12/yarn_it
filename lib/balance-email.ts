// "Your order is ready" email. Table layout + inline styles: email clients ignore modern CSS.
// No imports so it can be previewed with plain `node`.
const INK = "#1d1028";
const CREAM = "#fff4e4";
const DISPLAY = "Anton, Impact, 'Arial Narrow Bold', 'Helvetica Neue', Arial, sans-serif";
const BODY = "'Helvetica Neue', Helvetica, Arial, sans-serif";

// Keeps our colors in dark mode where the mail app allows it. Gmail's apps ignore this and turn
// ink text white, so text sits on tints light enough to be darkened with it, never on the site's
// stronger pastels (or yellow, which turns brown).
export const LIGHT_ONLY = `<meta name="color-scheme" content="light only" /><meta name="supported-color-schemes" content="light" /><style>:root{color-scheme:light only;supported-color-schemes:light;}</style>`;

export type MakingStep = { name: string; minutes: number; photos: string[] };

export function formatMinutes(total: number) {
  const h = Math.floor(total / 60);
  const m = total % 60;
  return [h ? `${h} hr` : "", m ? `${m} min` : ""].filter(Boolean).join(" ") || "0 min";
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const PASTELS = ["#b3e0ff", "#ffc2e0", "#a8f0d0", "#d6c8ff", "#ffc9bb"];

// Height is left to the client so photos keep their shape: Outlook can't crop.
// Percent widths keep pairs side by side on phones; the width attribute is for Outlook.
const photoHtml = (urls: string[], alt: string) =>
  urls
    .map((p) => {
      const [px, percent] = urls.length === 1 ? [270, 58] : [215, 45];
      return `<img src="${encodeURI(p)}" alt="${escapeHtml(alt)}" width="${px}" style="display:inline-block;vertical-align:top;box-sizing:border-box;width:${percent}%;height:auto;margin:1.5%;border:3px solid ${INK};border-radius:18px;" />`;
    })
    .join("");

function stepsHtml(steps: MakingStep[]) {
  const total = steps.reduce((sum, s) => sum + s.minutes, 0);
  const rows = steps
    .map(
      (s, i) => `<tr><td style="padding:16px 20px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:3px solid ${INK};border-radius:22px;overflow:hidden;border-collapse:separate;">
                <tr style="background:${PASTELS[i % PASTELS.length]};">
                  <td style="padding:12px 16px;font:20px/1.2 ${DISPLAY};letter-spacing:.5px;text-transform:uppercase;color:${INK};">${i + 1}. ${escapeHtml(s.name)}</td>
                  <td align="right" style="padding:12px 16px 12px 0;font:26px/1.2 ${DISPLAY};text-transform:uppercase;white-space:nowrap;color:${INK};">${s.minutes ? formatMinutes(s.minutes) : ""}</td>
                </tr>
                ${s.photos.length ? `<tr><td colspan="2" align="center" style="padding:10px 8px;background:${CREAM};border-top:3px solid ${INK};font-size:0;">${photoHtml(s.photos, s.name)}</td></tr>` : ""}
              </table>
            </td></tr>`,
    )
    .join("");
  return `<tr><td align="center" style="padding:30px 24px 0;font:32px/1.1 ${DISPLAY};text-transform:uppercase;color:${INK};">How it was made</td></tr>
            ${total ? `<tr><td style="padding:14px 20px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#d6c8ff;border:3px solid ${INK};border-radius:22px;border-collapse:separate;">
                <tr><td align="center" style="padding:16px 16px 0;font:700 13px/1.3 ${BODY};letter-spacing:3px;text-transform:uppercase;color:${INK};">Time taken to make</td></tr>
                <tr><td align="center" style="padding:4px 16px 16px;font:52px/1.15 ${DISPLAY};text-transform:uppercase;color:${INK};">${formatMinutes(total)}</td></tr>
              </table>
            </td></tr>` : ""}
            ${rows}`;
}

// "Your order is ready". With payUrl it asks for the balance; without, the order is fully paid.
export function orderReadyEmailHtml({
  orderId,
  due,
  payUrl,
  photos,
  message = "",
  steps = [],
  confirmUrl,
}: {
  orderId: string;
  due?: number;
  payUrl?: string;
  photos: string[];
  message?: string;
  steps?: MakingStep[];
  confirmUrl?: string;
}) {
  return `<!doctype html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />${LIGHT_ONLY}<title>Yarn it</title><style>@import url("https://fonts.googleapis.com/css2?family=Anton&display=swap");</style></head>
<body style="margin:0;padding:0;background:${CREAM};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td style="padding:0 0 16px;font:44px ${DISPLAY};letter-spacing:1px;text-transform:uppercase;color:${INK};">Yarn it <span style="font-size:28px;">🧶</span></td></tr>
        <tr><td style="background:#ffffff;border:3px solid ${INK};border-radius:28px;box-shadow:6px 6px 0 ${INK};overflow:hidden;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="background:#d6c8ff;border-bottom:3px solid ${INK};padding:14px 28px;font:700 12px ${BODY};letter-spacing:3px;text-transform:uppercase;color:${INK};">✺ Order ${orderId}</td></tr>
            <tr><td align="center" style="padding:24px 24px 0;font:36px/1.05 ${DISPLAY};text-transform:uppercase;color:${INK};">Your order is ready!</td></tr>
            ${message ? `<tr><td style="padding:16px 28px 0;font:16px/1.6 ${BODY};color:${INK};">${escapeHtml(message).replace(/\r?\n/g, "<br/>")}</td></tr>` : ""}
            ${payUrl ? `<tr><td align="center" style="padding:18px 24px 0;">
              <a href="${payUrl}" style="display:inline-block;background:#ff6f4f;border:3px solid ${INK};border-radius:999px;padding:14px 32px;font:22px ${DISPLAY};text-transform:uppercase;letter-spacing:1px;color:${INK};text-decoration:none;">Pay ₹${due}</a>
            </td></tr>` : ""}
            <tr><td style="padding:18px 24px 0;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#a8f0d0;border:3px solid ${INK};border-radius:20px;"><tr><td align="center" style="padding:14px 18px;font:15px/1.5 ${BODY};color:${INK};">${payUrl ? "📦 Once your payment is received, we will ship your order." : `💚 Your order is fully paid. ${confirmUrl ? "Just tell us when to ship it." : "Nothing left to do."}`}</td></tr></table>
            </td></tr>
            ${confirmUrl ? `<tr><td align="center" style="padding:18px 24px 0;">
              <a href="${confirmUrl}" style="display:inline-block;background:${payUrl ? "#a8f0d0" : "#ff6f4f"};border:3px solid ${INK};border-radius:999px;padding:14px 32px;font:22px ${DISPLAY};text-transform:uppercase;letter-spacing:1px;color:${INK};text-decoration:none;">Looks good, ship it</a>
            </td></tr>
            <tr><td align="center" style="padding:12px 28px 0;font:15px/1.5 ${BODY};color:${INK};">Not ready yet, or see a problem? Just reply to this email and we'll sort it out before shipping.</td></tr>` : ""}
            ${photos.length ? `<tr><td align="center" style="padding:18px 16px 0;font-size:0;">${photoHtml(photos, "Your finished order")}</td></tr>` : ""}
            ${steps.length ? stepsHtml(steps) : ""}
            <tr><td height="24" style="height:24px;font-size:0;line-height:0;">&nbsp;</td></tr>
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
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" />${LIGHT_ONLY}<title>Yarn it</title></head>
<body style="margin:0;padding:0;background:${CREAM};">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${CREAM};padding:24px 12px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
        <tr><td style="padding:0 0 16px;font:44px ${DISPLAY};letter-spacing:1px;text-transform:uppercase;color:${INK};">Yarn it <span style="font-size:28px;">🧶</span></td></tr>
        <tr><td style="background:#ffffff;border:3px solid ${INK};border-radius:28px;box-shadow:6px 6px 0 ${INK};overflow:hidden;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td style="background:#d6c8ff;border-bottom:3px solid ${INK};padding:14px 28px;font:700 12px ${BODY};letter-spacing:3px;text-transform:uppercase;color:${INK};">✺ Order ${orderId}</td></tr>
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
