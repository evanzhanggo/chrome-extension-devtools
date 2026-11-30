// Local QR Code encoder (Model 2, byte mode, versions 1–40).
// Error-correction counts follow ISO/IEC 18004.
(function (root) {
  'use strict';

  var ECC_CODEWORDS = [
    [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30]
  ];

  var ECC_BLOCKS = [
    [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
    [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
    [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
    [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81]
  ];

  // ecl index 0=L, 1=M. Format bits: L=1, M=0.
  var FORMAT_BITS = [1, 0];

  function rsMultiply(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11D);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function rsDivisor(degree) {
    var result = [];
    for (var i = 0; i < degree - 1; i++) result.push(0);
    result.push(1);
    var root = 1;
    for (var r = 0; r < degree; r++) {
      for (var j = 0; j < result.length; j++) {
        result[j] = rsMultiply(result[j], root);
        if (j + 1 < result.length) result[j] ^= result[j + 1];
      }
      root = rsMultiply(root, 0x02);
    }
    return result;
  }

  function rsRemainder(data, divisor) {
    var result = divisor.map(function () { return 0; });
    data.forEach(function (b) {
      var factor = b ^ result.shift();
      result.push(0);
      divisor.forEach(function (coef, i) {
        result[i] ^= rsMultiply(coef, factor);
      });
    });
    return result;
  }

  function numRawModules(version) {
    var result = (16 * version + 128) * version + 64;
    if (version >= 2) {
      var numAlign = Math.floor(version / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (version >= 7) result -= 36;
    }
    return result;
  }

  function numDataCodewords(version, ecl) {
    return Math.floor(numRawModules(version) / 8) -
      ECC_CODEWORDS[ecl][version] * ECC_BLOCKS[ecl][version];
  }

  function countBits(version) {
    return [8, 16, 16][Math.floor((version + 7) / 17)];
  }

  function getBit(x, i) {
    return ((x >>> i) & 1) !== 0;
  }

  function appendBits(val, len, bits) {
    for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  }

  function encode(text) {
    var bytes = Array.from(new TextEncoder().encode(text));
    var choice = null;
    var eclOrder = [1, 0];
    for (var e = 0; e < eclOrder.length && !choice; e++) {
      var ecl = eclOrder[e];
      for (var version = 1; version <= 40; version++) {
        var capacity = numDataCodewords(version, ecl) * 8;
        var used = 4 + countBits(version) + bytes.length * 8;
        if (bytes.length < (1 << countBits(version)) && used <= capacity) {
          choice = { version: version, ecl: ecl, capacity: capacity };
          break;
        }
      }
    }
    if (!choice) throw new Error('Content is too long for a QR code');

    var bits = [];
    appendBits(0x4, 4, bits);
    appendBits(bytes.length, countBits(choice.version), bits);
    bytes.forEach(function (b) { appendBits(b, 8, bits); });
    appendBits(0, Math.min(4, choice.capacity - bits.length), bits);
    while (bits.length % 8 !== 0) bits.push(0);
    for (var pad = 0xEC; bits.length < choice.capacity; pad ^= 0xEC ^ 0x11) {
      appendBits(pad, 8, bits);
    }

    var data = [];
    for (var n = 0; n < bits.length; n++) {
      if ((n & 7) === 0) data.push(0);
      data[n >>> 3] |= bits[n] << (7 - (n & 7));
    }

    return build(choice.version, choice.ecl, data);
  }

  function build(version, ecl, data) {
    var size = version * 4 + 17;
    var modules = [];
    var isFunction = [];
    var y;
    for (y = 0; y < size; y++) {
      modules.push(new Array(size).fill(false));
      isFunction.push(new Array(size).fill(false));
    }

    function setFunction(x, y, dark) {
      modules[y][x] = dark;
      isFunction[y][x] = true;
    }

    for (var i = 0; i < size; i++) {
      setFunction(6, i, i % 2 === 0);
      setFunction(i, 6, i % 2 === 0);
    }
    drawFinder(3, 3);
    drawFinder(size - 4, 3);
    drawFinder(3, size - 4);

    alignmentPositions().forEach(function (x, ix) {
      alignmentPositions().forEach(function (y, iy) {
        var last = alignmentPositions().length - 1;
        if (!((ix === 0 && iy === 0) || (ix === 0 && iy === last) || (ix === last && iy === 0))) {
          drawAlignment(x, y);
        }
      });
    });

    drawFormat(0);
    drawVersion();
    drawCodewords(addEcc(data));

    var bestMask = 0;
    var bestPenalty = Infinity;
    for (var mask = 0; mask < 8; mask++) {
      applyMask(mask);
      drawFormat(mask);
      var penalty = penaltyScore();
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        bestMask = mask;
      }
      applyMask(mask);
    }
    applyMask(bestMask);
    drawFormat(bestMask);

    return { size: size, modules: modules };

    function drawFinder(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var xx = cx + dx;
          var yy = cy + dy;
          if (xx < 0 || yy < 0 || xx >= size || yy >= size) continue;
          var dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFunction(xx, yy, dist !== 2 && dist !== 4);
        }
      }
    }

    function drawAlignment(cx, cy) {
      for (var dy = -2; dy <= 2; dy++) {
        for (var dx = -2; dx <= 2; dx++) {
          setFunction(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }

    function alignmentPositions() {
      if (version === 1) return [];
      var count = Math.floor(version / 7) + 2;
      var step = Math.floor((version * 8 + count * 3 + 5) / (count * 4 - 4)) * 2;
      var positions = [6];
      for (var pos = size - 7; positions.length < count; pos -= step) {
        positions.splice(1, 0, pos);
      }
      return positions;
    }

    function drawFormat(mask) {
      var formatData = (FORMAT_BITS[ecl] << 3) | mask;
      var rem = formatData;
      for (var k = 0; k < 10; k++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      var bits = ((formatData << 10) | rem) ^ 0x5412;
      for (var a = 0; a <= 5; a++) setFunction(8, a, getBit(bits, a));
      setFunction(8, 7, getBit(bits, 6));
      setFunction(8, 8, getBit(bits, 7));
      setFunction(7, 8, getBit(bits, 8));
      for (var b = 9; b < 15; b++) setFunction(14 - b, 8, getBit(bits, b));
      for (var c = 0; c < 8; c++) setFunction(size - 1 - c, 8, getBit(bits, c));
      for (var d = 8; d < 15; d++) setFunction(8, size - 15 + d, getBit(bits, d));
      setFunction(8, size - 8, true);
    }

    function drawVersion() {
      if (version < 7) return;
      var rem = version;
      for (var k = 0; k < 12; k++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      var bits = (version << 12) | rem;
      for (var n = 0; n < 18; n++) {
        var dark = getBit(bits, n);
        var a = size - 11 + n % 3;
        var b = Math.floor(n / 3);
        setFunction(a, b, dark);
        setFunction(b, a, dark);
      }
    }

    function addEcc(codewords) {
      var numBlocks = ECC_BLOCKS[ecl][version];
      var blockEccLen = ECC_CODEWORDS[ecl][version];
      var raw = Math.floor(numRawModules(version) / 8);
      var numShort = numBlocks - raw % numBlocks;
      var shortLen = Math.floor(raw / numBlocks);
      var divisor = rsDivisor(blockEccLen);
      var blocks = [];
      var offset = 0;
      for (var block = 0; block < numBlocks; block++) {
        var dataLen = shortLen - blockEccLen + (block < numShort ? 0 : 1);
        var dat = codewords.slice(offset, offset + dataLen);
        offset += dataLen;
        var ecc = rsRemainder(dat, divisor);
        if (block < numShort) dat.push(0);
        blocks.push(dat.concat(ecc));
      }
      var result = [];
      for (var col = 0; col < blocks[0].length; col++) {
        for (var row = 0; row < blocks.length; row++) {
          if (col !== shortLen - blockEccLen || row >= numShort) result.push(blocks[row][col]);
        }
      }
      return result;
    }

    function drawCodewords(codewords) {
      var bitIndex = 0;
      for (var right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (var vert = 0; vert < size; vert++) {
          for (var j = 0; j < 2; j++) {
            var x = right - j;
            var upward = ((right + 1) & 2) === 0;
            var yy = upward ? size - 1 - vert : vert;
            if (!isFunction[yy][x] && bitIndex < codewords.length * 8) {
              modules[yy][x] = getBit(codewords[bitIndex >>> 3], 7 - (bitIndex & 7));
              bitIndex++;
            }
          }
        }
      }
    }

    function applyMask(mask) {
      for (var yy = 0; yy < size; yy++) {
        for (var xx = 0; xx < size; xx++) {
          var invert = false;
          switch (mask) {
            case 0: invert = (xx + yy) % 2 === 0; break;
            case 1: invert = yy % 2 === 0; break;
            case 2: invert = xx % 3 === 0; break;
            case 3: invert = (xx + yy) % 3 === 0; break;
            case 4: invert = (Math.floor(xx / 3) + Math.floor(yy / 2)) % 2 === 0; break;
            case 5: invert = (xx * yy) % 2 + (xx * yy) % 3 === 0; break;
            case 6: invert = ((xx * yy) % 2 + (xx * yy) % 3) % 2 === 0; break;
            case 7: invert = ((xx + yy) % 2 + (xx * yy) % 3) % 2 === 0; break;
          }
          if (!isFunction[yy][xx] && invert) modules[yy][xx] = !modules[yy][xx];
        }
      }
    }

    function penaltyScore() {
      var result = 0;
      var yy;
      var xx;
      for (yy = 0; yy < size; yy++) result += linePenalty(modules[yy]);
      for (xx = 0; xx < size; xx++) {
        var col = [];
        for (yy = 0; yy < size; yy++) col.push(modules[yy][xx]);
        result += linePenalty(col);
      }
      for (yy = 0; yy < size - 1; yy++) {
        for (xx = 0; xx < size - 1; xx++) {
          var color = modules[yy][xx];
          if (color === modules[yy][xx + 1] && color === modules[yy + 1][xx] && color === modules[yy + 1][xx + 1]) {
            result += 3;
          }
        }
      }
      var dark = 0;
      for (yy = 0; yy < size; yy++) {
        for (xx = 0; xx < size; xx++) if (modules[yy][xx]) dark++;
      }
      var total = size * size;
      var k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
      result += k * 10;
      return result;
    }

    function linePenalty(line) {
      var score = 0;
      var runColor = false;
      var runLen = 0;
      var history = [0, 0, 0, 0, 0, 0, 0];
      for (var i = 0; i < line.length; i++) {
        if (line[i] === runColor) {
          runLen++;
          if (runLen === 5) score += 3;
          else if (runLen > 5) score++;
        } else {
          addHistory(runLen, history);
          if (!runColor) score += countPatterns(history) * 40;
          runColor = line[i];
          runLen = 1;
        }
      }
      if (runColor) {
        addHistory(runLen, history);
        runLen = 0;
      }
      runLen += size;
      addHistory(runLen, history);
      score += countPatterns(history) * 40;
      return score;
    }

    function countPatterns(history) {
      var n = history[1];
      var core = n > 0 && history[2] === n && history[3] === n * 3 && history[4] === n && history[5] === n;
      return (core && history[0] >= n * 4 && history[6] >= n ? 1 : 0) +
        (core && history[6] >= n * 4 && history[0] >= n ? 1 : 0);
    }

    function addHistory(runLen, history) {
      if (history[0] === 0) runLen += size;
      history.pop();
      history.unshift(runLen);
    }
  }

  root.QRCodeLocal = { encode: encode };
})(typeof globalThis !== 'undefined' ? globalThis : this);
