// Incremental MD5 (RFC 1321). Hashes raw bytes; strings are UTF-8.
(function (root) {
  'use strict';

  var K = new Uint32Array(64);
  var i;
  for (i = 0; i < 64; i++) {
    K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;
  }

  var S = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21
  ];

  function rotl(x, n) {
    return (x << n) | (x >>> (32 - n));
  }

  function Md5Hasher() {
    this.a = 0x67452301;
    this.b = 0xefcdab89;
    this.c = 0x98badcfe;
    this.d = 0x10325476;
    this.buffer = new Uint8Array(0);
    this.bytes = 0;
  }

  Md5Hasher.prototype.update = function (data) {
    if (typeof data === 'string') {
      data = new TextEncoder().encode(data);
    } else if (data instanceof ArrayBuffer) {
      data = new Uint8Array(data);
    }
    if (!data || data.length === 0) return;

    var combined = new Uint8Array(this.buffer.length + data.length);
    combined.set(this.buffer, 0);
    combined.set(data, this.buffer.length);

    var offset = 0;
    while (offset + 64 <= combined.length) {
      this._block(combined.subarray(offset, offset + 64));
      offset += 64;
    }
    this.buffer = combined.slice(offset);
    this.bytes += data.length;
  };

  Md5Hasher.prototype.digest = function () {
    var rem = this.buffer;
    var zeros = (55 - rem.length) & 63;
    var padded = new Uint8Array(rem.length + 1 + zeros + 8);
    padded.set(rem, 0);
    padded[rem.length] = 0x80;

    var bitLen = this.bytes * 8;
    var view = new DataView(padded.buffer);
    view.setUint32(padded.length - 8, bitLen % 4294967296, true);
    view.setUint32(padded.length - 4, Math.floor(bitLen / 4294967296), true);

    var offset = 0;
    while (offset < padded.length) {
      this._block(padded.subarray(offset, offset + 64));
      offset += 64;
    }

    var out = new Uint8Array(16);
    var outView = new DataView(out.buffer);
    outView.setUint32(0, this.a, true);
    outView.setUint32(4, this.b, true);
    outView.setUint32(8, this.c, true);
    outView.setUint32(12, this.d, true);

    var hex = '';
    for (var n = 0; n < out.length; n++) {
      hex += out[n].toString(16).padStart(2, '0');
    }
    return hex;
  };

  Md5Hasher.prototype._block = function (chunk) {
    var M = new Uint32Array(16);
    var view = new DataView(chunk.buffer, chunk.byteOffset, 64);
    var j;
    for (j = 0; j < 16; j++) M[j] = view.getUint32(j * 4, true);

    var a = this.a;
    var b = this.b;
    var c = this.c;
    var d = this.d;

    for (var round = 0; round < 64; round++) {
      var f;
      var g;
      if (round < 16) {
        f = (b & c) | (~b & d);
        g = round;
      } else if (round < 32) {
        f = (b & d) | (c & ~d);
        g = (5 * round + 1) % 16;
      } else if (round < 48) {
        f = b ^ c ^ d;
        g = (3 * round + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * round) % 16;
      }
      var next = d;
      d = c;
      c = b;
      var sum = (a + f + K[round] + M[g]) | 0;
      b = (b + rotl(sum, S[round])) | 0;
      a = next;
    }

    this.a = (this.a + a) | 0;
    this.b = (this.b + b) | 0;
    this.c = (this.c + c) | 0;
    this.d = (this.d + d) | 0;
  };

  function md5(text) {
    var hasher = new Md5Hasher();
    hasher.update(typeof text === 'string' ? text : text);
    return hasher.digest();
  }

  root.Md5Hasher = Md5Hasher;
  root.md5 = md5;
})(typeof globalThis !== 'undefined' ? globalThis : this);
