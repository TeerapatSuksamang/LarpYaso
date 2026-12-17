import { REFUND_RATE } from '../config/constants.js';
import { h } from './dom.js';

const DEFAULT_HINTS = {
  select: 'ลากเพื่อเลื่อนแผนที่ · แตะอาคารเพื่อดูข้อมูล · แตะป้าย 🔒 เพื่อขยายเมือง',
  movePick: 'แตะอาคารที่ต้องการย้าย · ย้ายได้ฟรี',
  bulldoze: `ตัดไม้ป่า $25/$60 · รื้อสิ่งปลูกสร้าง (คืนเงิน ${REFUND_RATE * 100}%) · Esc ยกเลิก`,
  pan: 'ลากเมาส์เพื่อเลื่อนจอ · Esc เพื่อกลับ',
};

// Non-intrusive pill above the dock: placement hints (sticky) + short toasts.
export function mountToast({ bus, state, el }) {
  const pill = h('div', { class: 'hint-pill info' });
  el.append(pill);

  let sticky = null; // {text, kind}
  let flash = null; // {text, kind}
  let timer = 0;

  function render() {
    const preview = ['build', 'move'].includes(state.tool.type);
    pill.hidden = preview && !flash && sticky?.kind !== 'err';
    const cur = flash || sticky || { text: DEFAULT_HINTS[state.tool.type] || DEFAULT_HINTS.select, kind: 'info' };
    pill.textContent = cur.text;
    pill.className = `hint-pill ${cur.kind || 'info'}${flash ? ' flash' : ''}`;
    pill.classList.toggle('idle', !flash && !sticky && state.tool.type === 'select');
  }

  bus.on('hint', ({ text, kind }) => {
    sticky = text ? { text, kind } : null;
    render();
  });
  bus.on('toast', ({ text, kind }) => {
    flash = { text, kind };
    clearTimeout(timer);
    timer = setTimeout(() => {
      flash = null;
      render();
    }, 3200);
    render();
  });
  bus.on('tool:changed', () => {
    flash = null;
    clearTimeout(timer);
    render();
  });
  render();
}
