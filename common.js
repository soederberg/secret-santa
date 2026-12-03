/* Delad logik för Secret Santa: deltagare, dragning och kodning av länkar. */
(function () {
  const HUMANS = ['Kerstin', 'Lennart', 'Victoria', 'Hampus', 'Clara', 'Marcus', 'Anna'];
  const DOG = 'Ted';
  // Kort fingeravtryck av deltagarlistan. Länkar från en dragning med en annan lista gäller inte.
  const LIST = HUMANS.concat(DOG).join('|');
  let h = 0;
  for (let i = 0; i < LIST.length; i++) h = (h * 31 + LIST.charCodeAt(i)) >>> 0;
  const LIST_ID = h.toString(36);
  const KEY = 'tomtenisse-renar-julafton';

  function rand(n) {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return a[0] % n;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /*
   * Dragning:
   *  - De 9 människorna ger var sin julklapp till en annan människa (ingen drar sig själv,
   *    alla får exakt en klapp).
   *  - Ted (hunden) ger inga klappar, men får en: en slumpad person får Ted OCH sin vanliga person.
   */
  function draw() {
    let perm;
    do {
      perm = shuffle(HUMANS);
    } while (perm.some((r, i) => r === HUMANS[i]));
    const tedGiver = HUMANS[rand(HUMANS.length)];
    const id = Array.from(crypto.getRandomValues(new Uint8Array(4)), b => b.toString(16).padStart(2, '0')).join('');
    return HUMANS.map((g, i) => ({ id, g, r: perm[i], t: g === tedGiver }));
  }

  function xor(bytes) {
    return bytes.map((b, i) => b ^ KEY.charCodeAt(i % KEY.length));
  }

  function encode(obj) {
    const payload = Object.assign({ n: rand(1e6) }, obj); // n = salt så att länkarna ser olika ut
    const bytes = xor(new TextEncoder().encode(JSON.stringify(payload)));
    let s = '';
    bytes.forEach(b => (s += String.fromCharCode(b)));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decode(tok) {
    try {
      const s = atob(tok.replace(/-/g, '+').replace(/_/g, '/'));
      const bytes = xor(Uint8Array.from(s, c => c.charCodeAt(0)));
      const obj = JSON.parse(new TextDecoder().decode(bytes));
      if (!obj || typeof obj.g !== 'string' || typeof obj.r !== 'string') return null;
      return obj;
    } catch (e) {
      return null;
    }
  }

  function norm(s) {
    return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  window.SS = { HUMANS, DOG, LIST_ID, draw, encode, decode, norm };
})();
