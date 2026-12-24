// Fastest Phone Normalizer: one pass over the input bytes, no strings per line.
// Reads /input/<id>.in (or MAKEFUN_INPUT_DIR), writes /output/<id>.out.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

// Calling-code table: 46 codes, packed as (code << 13) | (lengthMask << 1) | trunk.
// lengthMask has bit L set when a national number of L digits is allowed;
// trunk is 1 when one leading 0 of the national part is dropped.
const T = new Int16Array(1000);
for (const e of [
  (1 << 13) | (1024 << 1), (20 << 13) | (1792 << 1) | 1, (27 << 13) | (512 << 1) | 1,
  (30 << 13) | (1024 << 1), (31 << 13) | (512 << 1) | 1, (32 << 13) | (768 << 1) | 1,
  (33 << 13) | (512 << 1) | 1, (34 << 13) | (512 << 1), (39 << 13) | (4032 << 1),
  (40 << 13) | (512 << 1) | 1, (41 << 13) | (512 << 1) | 1, (44 << 13) | (1536 << 1) | 1,
  (45 << 13) | (256 << 1), (46 << 13) | (896 << 1) | 1, (47 << 13) | (256 << 1),
  (48 << 13) | (512 << 1), (49 << 13) | (4032 << 1) | 1, (51 << 13) | (768 << 1) | 1,
  (52 << 13) | (1024 << 1), (55 << 13) | (3072 << 1) | 1, (56 << 13) | (512 << 1),
  (60 << 13) | (1792 << 1) | 1, (61 << 13) | (512 << 1) | 1, (64 << 13) | (1792 << 1) | 1,
  (65 << 13) | (256 << 1), (66 << 13) | (768 << 1) | 1, (81 << 13) | (1536 << 1) | 1,
  (82 << 13) | (1792 << 1) | 1, (84 << 13) | (1536 << 1) | 1, (86 << 13) | (3072 << 1) | 1,
  (90 << 13) | (1024 << 1) | 1, (91 << 13) | (1024 << 1) | 1, (92 << 13) | (1536 << 1) | 1,
  (94 << 13) | (512 << 1) | 1, (212 << 13) | (512 << 1) | 1, (234 << 13) | (1280 << 1) | 1,
  (254 << 13) | (512 << 1) | 1, (351 << 13) | (512 << 1), (353 << 13) | (896 << 1) | 1,
  (380 << 13) | (512 << 1) | 1, (420 << 13) | (512 << 1), (852 << 13) | (256 << 1),
  (886 << 13) | (768 << 1) | 1, (966 << 13) | (512 << 1) | 1, (971 << 13) | (768 << 1) | 1,
  (972 << 13) | (768 << 1) | 1,
]) T[e >> 13] = e & 8191;

function run() {
  const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
  const files = readdirSync(inDir);
  let name = files[0];
  for (let k = 0; k < files.length; k++) {
    if (files[k].endsWith('.in')) { name = files[k]; break; }
  }
  let buf = readFileSync(inDir + '/' + name);
  let n = buf.length;
  if (n > 0 && buf[n - 1] !== 10) { buf = Buffer.concat([buf, Buffer.from([10])]); n++; }
  let out = Buffer.allocUnsafe(n + (n >> 2) + 64);
  let op = 0;
  const dig = new Uint8Array(18); // only the first 18 digits can ever be read back
  // Per-line state: digit count, plus seen, bad flag, extension state, ext digits.
  let nd = 0, plus = 0, bad = 0, ext = 0, extDig = 0;

  for (let i = 0; i < n; i++) {
    const c = buf[i];
    if (ext === 0 && c >= 48 && c <= 57) { // fast path: digit of the number part
      if (nd < 18) dig[nd] = c - 48; // past 18 digits the line is INVALID anyway
      nd++;
      continue;
    }
    if (c === 10) { // end of line: judge the line just read
      if (op + 24 > out.length) {
        const bigger = Buffer.allocUnsafe(out.length * 2 + 64);
        out.copy(bigger, 0, 0, op);
        out = bigger;
      }
      // Extension states 0 (none), 3 (in its digits) and 4 (blanks after) may end a line.
      let valid = !bad && (ext === 0 || ext === 3 || ext === 4) && nd > 0 && nd <= 18;
      let s = 0, code = 0, codeLen = 0, packed = 0, nat = 0, nanp = 0;
      if (valid && !plus) {
        if (dig[0] === 0) {
          if (nd > 1 && dig[1] === 0) s = 2; // 00 prefix
          else if (nd > 2 && dig[1] === 1 && dig[2] === 1) s = 3; // 011 prefix
          else valid = 0; // trunk 0 naming no country
        } else if (nd === 10 && dig[0] >= 2) {
          nanp = 1; // ten digits, first 2-9: North American national number
        }
      }
      if (valid && !nanp) {
        if (nd - s < 1 || dig[s] === 0) valid = 0; // no calling code begins with 0
        else if (dig[s] === 1) { code = 1; codeLen = 1; packed = T[1]; }
        else if (nd - s < 2) valid = 0;
        else {
          const two = dig[s] * 10 + dig[s + 1];
          packed = T[two]; code = two; codeLen = 2;
          if (!packed) {
            if (nd - s < 3) valid = 0;
            else {
              const three = two * 10 + dig[s + 2];
              packed = T[three]; code = three; codeLen = 3;
              if (!packed) valid = 0;
            }
          }
        }
      }
      if (valid && !nanp) {
        nat = s + codeLen;
        if ((packed & 1) && nat < nd && dig[nat] === 0) nat++; // drop one trunk 0
        const natLen = nd - nat;
        if (natLen < 6 || natLen > 11 || (((packed >> 1) >> natLen) & 1) === 0) valid = 0;
        else if (dig[nat] === 0 && code !== 39) valid = 0; // Italy keeps its 0
        else if (code === 1 && dig[nat] < 2) valid = 0;
      }
      if (!valid) {
        out[op++] = 73; out[op++] = 78; out[op++] = 86; out[op++] = 65;
        out[op++] = 76; out[op++] = 73; out[op++] = 68; out[op++] = 10;
      } else if (nanp) {
        out[op++] = 43; out[op++] = 49;
        for (let k = 0; k < 10; k++) out[op++] = 48 + dig[k];
        out[op++] = 10;
      } else {
        out[op++] = 43;
        for (let k = s; k < s + codeLen; k++) out[op++] = 48 + dig[k];
        for (let k = nat; k < nd; k++) out[op++] = 48 + dig[k];
        out[op++] = 10;
      }
      nd = 0; plus = 0; bad = 0; ext = 0; extDig = 0;
      continue;
    }
    if (c === 13) { // CR of a CR LF ending is not part of the line
      if (buf[i + 1] === 10) continue;
      bad = 1;
      continue;
    }
    if (ext !== 0) { // inside the tail: it must be exactly an extension
      const lo = c | 32; // ASCII letter to lower case; other bytes match no letter
      if (ext === 3) { // extension digits, 1 to 6 of them
        if (c >= 48 && c <= 57) { if (++extDig > 6) { bad = 1; ext = 9; } }
        else if (c === 32 || c === 9) ext = 4;
        else { bad = 1; ext = 9; }
      } else if (ext === 2) { // marker done, blanks then digits
        if (c >= 48 && c <= 57) { ext = 3; extDig = 1; }
        else if (c !== 32 && c !== 9) { bad = 1; ext = 9; }
      } else if (ext === 4) { // blanks after the extension digits
        if (c !== 32 && c !== 9) { bad = 1; ext = 9; }
      } else if (ext === 10) ext = lo === 120 ? 11 : 9; // e, want x
      else if (ext === 11) ext = lo === 116 ? 12 : 9; // ex, want t
      else if (ext === 12) { // ext: dot, ension, blanks or digits may follow
        if (c === 46) ext = 2;
        else if (lo === 101) ext = 13;
        else if (c === 32 || c === 9) ext = 2;
        else if (c >= 48 && c <= 57) { ext = 3; extDig = 1; }
        else ext = 9;
      }
      else if (ext === 13) ext = lo === 110 ? 14 : 9; // exte, want n
      else if (ext === 14) ext = lo === 115 ? 15 : 9; // exten, want s
      else if (ext === 15) ext = lo === 105 ? 16 : 9; // extens, want i
      else if (ext === 16) ext = lo === 111 ? 17 : 9; // extensi, want o
      else if (ext === 17) ext = lo === 110 ? 2 : 9; // extensio, want n
      if (ext === 9) bad = 1;
      continue;
    }
    if (c === 43) { // one +, and no digit before it; digits took the fast path
      if (plus || nd > 0) bad = 1;
      plus = 1;
    } else if (c === 32 || c === 9 || c === 45 || c === 46 || c === 47 || c === 40 || c === 41) {
      // noise: space, tab, hyphen, dot, slash, brackets
    } else if (c === 35 || (c | 32) === 120) { // # or x marker
      ext = 2;
    } else if ((c | 32) === 101) { // e starts ext / ext. / extension
      ext = 10;
    } else {
      bad = 1; // any other letter starts a tail that is no extension, or junk
      if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) ext = 9;
    }
  }
  writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out.subarray(0, op));
}

run();
