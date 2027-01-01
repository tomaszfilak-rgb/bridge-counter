(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QrRender = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function createQrSvg(text, qrcodeFn) {
    if (typeof qrcodeFn !== 'function') return { ok: false, reason: 'unavailable' };

    let qr = null;
    for (let type = 0; type <= 40; type++) {
      try {
        qr = qrcodeFn(type, 'M');
        qr.addData(text);
        qr.make();
        break;
      } catch (e) {
        qr = null;
      }
    }
    if (!qr) return { ok: false, reason: 'too-large' };

    try {
      return { ok: true, svg: qr.createSvgTag({ scalable: true, margin: 2 }) };
    } catch (e) {
      return { ok: false, reason: 'generation', message: e.message };
    }
  }

  return { createQrSvg };
});
