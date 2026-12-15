import { esc } from '../lib.js';
const LOGO = 'img/mkb.png';
const TRENNER = '________________________________';
export function sigHtml(s, vorschau) {
  if (!s) return '';
  const kopf = vorschau ? '<div class="ol-sigtr"><span>Signatur</span><i></i><span>MKB Standard</span></div>' : '';
  if (s.extern) return `${kopf}<div style="margin-top:16px;font:14px/1.45 Calibri,Carlito,Arial,sans-serif;color:inherit;opacity:.85">${esc(s.n)}<br>${esc(s.r || '')}${s.dw ? `<br>Tel. ${esc(s.dw)}` : ''}</div>`;
  return `${kopf}<div style="margin-top:18px"><table role="presentation" cellpadding="0" cellspacing="0" style="font:16px 'Source Sans 3',Calibri,Arial,sans-serif;background:white;color:#1A1A1A;border-radius:4px"><tr><td style="padding:12px"><img width="190" src="${LOGO}" alt="MKB Milovanovic Kreditbank" style="display:block"></td><td style="border-left:3px solid #002B5C;padding:12px 18px 12px 16px"><strong style="font-size:21px">${esc(s.n)}</strong><br><span style="color:#4a5666">${esc(s.r || '')}</span><br><strong style="color:#002B5C">${esc(s.einheit || 'Milovanovic Kreditbank AG')}</strong>${s.dw ? `<div style="font-size:12.5px;color:#4a5666;margin-top:4px">Tel. ${esc(s.dw)}</div>` : ''}</td></tr></table></div>`;
}
export function mitSig(text, s, absatz) {
  if (!s) return absatz(text);
  const i = text.indexOf(TRENNER);
  if (i < 0) return absatz(text.replace(/\s+$/, '')) + sigHtml(s);
  return absatz(text.slice(0, i)) + sigHtml(s) + '<div class="ol-zitat">' + absatz(text.slice(i)) + '</div>';
}
