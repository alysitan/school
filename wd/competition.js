(function () {
    "use strict";

    var VERSION = 4;
    var SIZE = 17 + VERSION * 4;
    var DATA_CODEWORDS = 80;
    var EC_CODEWORDS = 20;
    var MASK_PATTERN = 0;

    function getTargetUrl() {
        var params = new URLSearchParams(window.location.search);
        var requested = params.get("url");
        if (requested) return requested;
        return window.location.origin + window.location.pathname.replace(/competition\.html$/, "index.html");
    }

    function toBytes(text) {
        var encoded = unescape(encodeURIComponent(text));
        var bytes = [];
        for (var i = 0; i < encoded.length; i++) bytes.push(encoded.charCodeAt(i));
        return bytes;
    }

    function appendBits(out, val, len) {
        for (var i = len - 1; i >= 0; i--) out.push((val >>> i) & 1);
    }

    function gfTables() {
        var exp = new Array(512);
        var log = new Array(256);
        var x = 1;
        for (var i = 0; i < 255; i++) {
            exp[i] = x;
            log[x] = i;
            x <<= 1;
            if (x & 0x100) x ^= 0x11d;
        }
        for (var j = 255; j < 512; j++) exp[j] = exp[j - 255];
        return { exp: exp, log: log };
    }

    var GF = gfTables();

    function gfMul(x, y) {
        if (x === 0 || y === 0) return 0;
        return GF.exp[GF.log[x] + GF.log[y]];
    }

    function rsGenerator(degree) {
        var poly = [1];
        for (var i = 0; i < degree; i++) {
            var next = new Array(poly.length + 1).fill(0);
            for (var j = 0; j < poly.length; j++) {
                next[j] ^= poly[j];
                next[j + 1] ^= gfMul(poly[j], GF.exp[i]);
            }
            poly = next;
        }
        return poly;
    }

    function rsRemainder(data, degree) {
        var gen = rsGenerator(degree);
        var rem = new Array(degree).fill(0);
        for (var i = 0; i < data.length; i++) {
            var factor = data[i] ^ rem[0];
            rem.shift();
            rem.push(0);
            for (var j = 0; j < degree; j++) rem[j] ^= gfMul(gen[j + 1], factor);
        }
        return rem;
    }

    function makeCodewords(text) {
        var bytes = toBytes(text);
        if (bytes.length > 78) {
            throw new Error("URL too long for the built-in QR encoder.");
        }

        var bits = [];
        appendBits(bits, 0x4, 4);
        appendBits(bits, bytes.length, 8);
        for (var i = 0; i < bytes.length; i++) appendBits(bits, bytes[i], 8);

        var maxBits = DATA_CODEWORDS * 8;
        appendBits(bits, 0, Math.min(4, maxBits - bits.length));
        while (bits.length % 8 !== 0) bits.push(0);

        var data = [];
        for (var b = 0; b < bits.length; b += 8) {
            var value = 0;
            for (var k = 0; k < 8; k++) value = (value << 1) | bits[b + k];
            data.push(value);
        }
        for (var pad = 0; data.length < DATA_CODEWORDS; pad++) {
            data.push(pad % 2 === 0 ? 0xec : 0x11);
        }
        return data.concat(rsRemainder(data, EC_CODEWORDS));
    }

    function blankMatrix() {
        var modules = [];
        var reserved = [];
        for (var r = 0; r < SIZE; r++) {
            modules.push(new Array(SIZE).fill(false));
            reserved.push(new Array(SIZE).fill(false));
        }
        return { modules: modules, reserved: reserved };
    }

    function setFunction(matrix, row, col, dark) {
        if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) return;
        matrix.modules[row][col] = !!dark;
        matrix.reserved[row][col] = true;
    }

    function drawFinder(matrix, row, col) {
        for (var r = -1; r <= 7; r++) {
            for (var c = -1; c <= 7; c++) {
                var rr = row + r;
                var cc = col + c;
                var dark = r >= 0 && r <= 6 && c >= 0 && c <= 6 &&
                    (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
                setFunction(matrix, rr, cc, dark);
            }
        }
    }

    function drawAlignment(matrix, centerRow, centerCol) {
        for (var r = -2; r <= 2; r++) {
            for (var c = -2; c <= 2; c++) {
                var dist = Math.max(Math.abs(r), Math.abs(c));
                setFunction(matrix, centerRow + r, centerCol + c, dist === 2 || dist === 0);
            }
        }
    }

    function formatBits(mask) {
        var data = (1 << 3) | mask;
        var rem = data;
        for (var i = 0; i < 10; i++) rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
        return ((data << 10) | (rem & 0x3ff)) ^ 0x5412;
    }

    function getBit(val, i) {
        return ((val >>> i) & 1) !== 0;
    }

    function drawFormat(matrix, mask) {
        var bits = formatBits(mask);
        for (var i = 0; i <= 5; i++) setFunction(matrix, 8, i, getBit(bits, i));
        setFunction(matrix, 8, 7, getBit(bits, 6));
        setFunction(matrix, 8, 8, getBit(bits, 7));
        setFunction(matrix, 7, 8, getBit(bits, 8));
        for (var j = 9; j < 15; j++) setFunction(matrix, 14 - j, 8, getBit(bits, j));

        for (var k = 0; k < 8; k++) setFunction(matrix, SIZE - 1 - k, 8, getBit(bits, k));
        for (var m = 8; m < 15; m++) setFunction(matrix, 8, SIZE - 15 + m, getBit(bits, m));
        setFunction(matrix, 8, SIZE - 8, true);
    }

    function drawFunctionPatterns(matrix) {
        drawFinder(matrix, 0, 0);
        drawFinder(matrix, 0, SIZE - 7);
        drawFinder(matrix, SIZE - 7, 0);
        drawAlignment(matrix, 26, 26);

        for (var i = 8; i < SIZE - 8; i++) {
            setFunction(matrix, 6, i, i % 2 === 0);
            setFunction(matrix, i, 6, i % 2 === 0);
        }
        drawFormat(matrix, MASK_PATTERN);
    }

    function shouldMask(row, col) {
        return (row + col) % 2 === 0;
    }

    function makeMatrix(text) {
        var codewords = makeCodewords(text);
        var matrix = blankMatrix();
        drawFunctionPatterns(matrix);

        var bitIndex = 0;
        var upward = true;
        for (var right = SIZE - 1; right >= 1; right -= 2) {
            if (right === 6) right--;
            for (var vert = 0; vert < SIZE; vert++) {
                var row = upward ? SIZE - 1 - vert : vert;
                for (var j = 0; j < 2; j++) {
                    var col = right - j;
                    if (!matrix.reserved[row][col]) {
                        var bit = false;
                        if (bitIndex < codewords.length * 8) {
                            bit = ((codewords[Math.floor(bitIndex / 8)] >>> (7 - (bitIndex % 8))) & 1) !== 0;
                        }
                        if (shouldMask(row, col)) bit = !bit;
                        matrix.modules[row][col] = bit;
                        bitIndex++;
                    }
                }
            }
            upward = !upward;
        }

        drawFormat(matrix, MASK_PATTERN);
        return matrix.modules;
    }

    function drawQr(canvas, text) {
        var modules = makeMatrix(text);
        var ctx = canvas.getContext("2d");
        var quiet = 4;
        var cells = SIZE + quiet * 2;
        var scale = Math.floor(Math.min(canvas.width, canvas.height) / cells);
        var offset = Math.floor((canvas.width - cells * scale) / 2);

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = "#111111";

        for (var row = 0; row < SIZE; row++) {
            for (var col = 0; col < SIZE; col++) {
                if (modules[row][col]) {
                    ctx.fillRect(offset + (col + quiet) * scale, offset + (row + quiet) * scale, scale, scale);
                }
            }
        }
    }

    function boot() {
        var target = getTargetUrl();
        var canvas = document.getElementById("qr-canvas");
        var urlBox = document.getElementById("target-url");
        var openCourse = document.getElementById("open-course");
        var copyButton = document.getElementById("copy-url");
        var refreshButton = document.getElementById("refresh-qr");
        var hint = document.getElementById("network-hint");

        urlBox.textContent = target;
        openCourse.href = target;
        drawQr(canvas, target);

        if (/^https?:\/\/(127\.0\.0\.1|localhost)/i.test(target)) {
            hint.textContent = "当前二维码是本机地址，手机无法使用。请从一键启动脚本打开这个页面。";
            hint.className = "hint warning";
        }

        copyButton.addEventListener("click", function () {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(target).then(function () {
                    copyButton.textContent = "已复制";
                    setTimeout(function () { copyButton.textContent = "复制地址"; }, 1400);
                });
            }
        });

        refreshButton.addEventListener("click", function () {
            drawQr(canvas, target);
        });
    }

    document.addEventListener("DOMContentLoaded", boot);
})();
