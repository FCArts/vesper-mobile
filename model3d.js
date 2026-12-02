(function(root) {
  "use strict";
  var MAX_TRIS = 4e6;
  function text(buf) {
    return new TextDecoder("utf-8").decode(new Uint8Array(buf));
  }
  function finish(format, pos, nor, col, groups) {
    for (var n = pos.length / 3, positions = pos instanceof Float32Array ? pos : new Float32Array(pos), normals = nor && nor.length === pos.length ? nor instanceof Float32Array ? nor : new Float32Array(nor) : faceNormals(positions), colors = col && col.length === pos.length ? col instanceof Float32Array ? col : new Float32Array(col) : null, min = [1 / 0, 1 / 0, 1 / 0], max = [-1 / 0, -1 / 0, -1 / 0], i = 0; i < positions.length; i += 3)
      for (var k = 0; k < 3; k++) {
        var v = positions[i + k];
        v < min[k] && (min[k] = v), v > max[k] && (max[k] = v);
      }
    if (!n) throw new Error("This file has no triangles I can show.");
    return groups = (groups || []).filter(function(g) {
      return g.count > 0;
    }), groups.length || (groups = [{ name: "model", start: 0, count: n }]), {
      format,
      positions,
      normals,
      colors,
      groups,
      stats: { vertices: n, triangles: Math.floor(n / 3), meshes: groups.length, min, max, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]] }
    };
  }
  function faceNormals(p) {
    for (var out = new Float32Array(p.length), i = 0; i + 8 < p.length; i += 9)
      for (var ax = p[i + 3] - p[i], ay = p[i + 4] - p[i + 1], az = p[i + 5] - p[i + 2], bx = p[i + 6] - p[i], by = p[i + 7] - p[i + 1], bz = p[i + 8] - p[i + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1, k = 0; k < 9; k += 3)
        out[i + k] = nx / l, out[i + k + 1] = ny / l, out[i + k + 2] = nz / l;
    return out;
  }
  function smoothIndexed(vp, idx) {
    for (var acc = new Float32Array(vp.length), i = 0; i + 2 < idx.length; i += 3) {
      var a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ax = vp[b] - vp[a], ay = vp[b + 1] - vp[a + 1], az = vp[b + 2] - vp[a + 2], bx = vp[c] - vp[a], by = vp[c + 1] - vp[a + 1], bz = vp[c + 2] - vp[a + 2], nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      [a, b, c].forEach(function(j2) {
        acc[j2] += nx, acc[j2 + 1] += ny, acc[j2 + 2] += nz;
      });
    }
    for (var j = 0; j < acc.length; j += 3) {
      var l = Math.sqrt(acc[j] * acc[j] + acc[j + 1] * acc[j + 1] + acc[j + 2] * acc[j + 2]) || 1;
      acc[j] /= l, acc[j + 1] /= l, acc[j + 2] /= l;
    }
    return acc;
  }
  function parseObj(src) {
    var v = [], vn = [], pos = [], nor = [], groups = [], cur = null, hasN = !0;
    function group(name) {
      if (cur && cur.count === 0 && !cur.named) {
        cur.name = name, cur.named = !0;
        return;
      }
      cur = { name, start: pos.length / 3, count: 0, named: !0 }, groups.push(cur);
    }
    cur = { name: "model", start: 0, count: 0, named: !1 }, groups.push(cur);
    for (var lines = src.split(`
`), li = 0; li < lines.length; li++) {
      var line = lines[li].trim();
      if (!(!line || line[0] === "#")) {
        var parts = line.split(/\s+/), t = parts[0];
        if (t === "v") v.push(+parts[1], +parts[2], +parts[3]);
        else if (t === "vn") vn.push(+parts[1], +parts[2], +parts[3]);
        else if (t === "o" || t === "g") group(parts.slice(1).join(" ") || "part");
        else if (t === "f") {
          for (var face = [], k = 1; k < parts.length; k++) {
            var s = parts[k].split("/"), vi = parseInt(s[0], 10), ni = s[2] ? parseInt(s[2], 10) : NaN;
            vi < 0 ? vi = v.length / 3 + vi : vi -= 1, ni < 0 ? ni = vn.length / 3 + ni : ni -= 1, face.push([vi, ni]);
          }
          for (var f = 1; f + 1 < face.length; f++)
            if ([face[0], face[f], face[f + 1]].forEach(function(c) {
              pos.push(v[c[0] * 3], v[c[0] * 3 + 1], v[c[0] * 3 + 2]), !isNaN(c[1]) && vn.length ? nor.push(vn[c[1] * 3], vn[c[1] * 3 + 1], vn[c[1] * 3 + 2]) : hasN = !1;
            }), cur.count += 3, pos.length / 9 > MAX_TRIS) {
              li = lines.length;
              break;
            }
        }
      }
    }
    return finish("OBJ", pos, hasN ? nor : null, null, groups);
  }
  function parseStl(buf) {
    var dv = new DataView(buf), isBinary = buf.byteLength >= 84 && 84 + dv.getUint32(80, !0) * 50 === buf.byteLength;
    if (!isBinary) {
      for (var src = text(buf), pos = [], re = /vertex\s+([-\d.eE+]+)\s+([-\d.eE+]+)\s+([-\d.eE+]+)/g, m; m = re.exec(src); ) pos.push(+m[1], +m[2], +m[3]);
      return finish("STL", pos, null, null, null);
    }
    for (var n = Math.min(dv.getUint32(80, !0), MAX_TRIS), out = new Float32Array(n * 9), o = 0, i = 0; i < n; i++)
      for (var p = 84 + i * 50 + 12, k = 0; k < 9; k++) out[o++] = dv.getFloat32(p + k * 4, !0);
    return finish("STL", out, null, null, null);
  }
  function parsePly(buf) {
    var u8 = new Uint8Array(buf), headEnd = -1, head = new TextDecoder("ascii").decode(u8.subarray(0, Math.min(u8.length, 8192))), he = head.indexOf("end_header");
    if (he < 0) throw new Error("Not a PLY file.");
    headEnd = head.indexOf(`
`, he) + 1;
    var lines = head.slice(0, he).split(/\r?\n/), format = "ascii", elements = [], el = null;
    if (lines.forEach(function(l) {
      var p = l.trim().split(/\s+/);
      p[0] === "format" ? format = p[1] : p[0] === "element" ? (el = { name: p[1], count: +p[2], props: [] }, elements.push(el)) : p[0] === "property" && el && el.props.push(p[1] === "list" ? { name: p[4], list: !0, ct: p[2], it: p[3] } : { name: p[2], t: p[1] });
    }), format === "binary_big_endian") throw new Error("Big-endian PLY files are not supported.");
    var SIZES = { char: 1, uchar: 1, int8: 1, uint8: 1, short: 2, ushort: 2, int16: 2, uint16: 2, int: 4, uint: 4, int32: 4, uint32: 4, float: 4, float32: 4, double: 8, float64: 8 }, verts = [], cols = [], faces = [], dv = new DataView(buf), off = headEnd, tokens = null, ti = 0;
    format === "ascii" && (tokens = text(buf.slice(headEnd)).split(/\s+/).filter(Boolean));
    function read(t) {
      if (tokens) return +tokens[ti++];
      var v;
      switch (t) {
        case "char":
        case "int8":
          v = dv.getInt8(off);
          break;
        case "uchar":
        case "uint8":
          v = dv.getUint8(off);
          break;
        case "short":
        case "int16":
          v = dv.getInt16(off, !0);
          break;
        case "ushort":
        case "uint16":
          v = dv.getUint16(off, !0);
          break;
        case "int":
        case "int32":
          v = dv.getInt32(off, !0);
          break;
        case "uint":
        case "uint32":
          v = dv.getUint32(off, !0);
          break;
        case "float":
        case "float32":
          v = dv.getFloat32(off, !0);
          break;
        default:
          v = dv.getFloat64(off, !0);
      }
      return off += SIZES[t] || 4, v;
    }
    elements.forEach(function(e) {
      for (var i = 0; i < e.count; i++) {
        var rec = {};
        e.props.forEach(function(p) {
          if (p.list) {
            for (var c = read(p.ct), arr = [], k = 0; k < c; k++) arr.push(read(p.it));
            rec[p.name] = arr;
          } else rec[p.name] = read(p.t);
        }), e.name === "vertex" ? (verts.push(rec.x, rec.y, rec.z), rec.red != null && cols.push(rec.red / 255, rec.green / 255, rec.blue / 255)) : e.name === "face" && faces.push(rec.vertex_indices || rec.vertex_index || []);
      }
    });
    var pos = [], col = [];
    if (faces.forEach(function(f) {
      for (var k = 1; k + 1 < f.length; k++) [f[0], f[k], f[k + 1]].forEach(function(i) {
        pos.push(verts[i * 3], verts[i * 3 + 1], verts[i * 3 + 2]), cols.length && col.push(cols[i * 3], cols[i * 3 + 1], cols[i * 3 + 2]);
      });
    }), !faces.length) throw new Error("This PLY file is a point cloud without faces.");
    return finish("PLY", pos, null, cols.length ? col : null, null);
  }
  function mat4Mul(a, b) {
    for (var o = new Array(16), c = 0; c < 4; c++) for (var r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  }
  function trs(n) {
    if (n.matrix) return n.matrix.slice();
    var t = n.translation || [0, 0, 0], q = n.rotation || [0, 0, 0, 1], s = n.scale || [1, 1, 1], x = q[0], y = q[1], z = q[2], w = q[3];
    return [
      (1 - 2 * (y * y + z * z)) * s[0],
      2 * (x * y + z * w) * s[0],
      2 * (x * z - y * w) * s[0],
      0,
      2 * (x * y - z * w) * s[1],
      (1 - 2 * (x * x + z * z)) * s[1],
      2 * (y * z + x * w) * s[1],
      0,
      2 * (x * z + y * w) * s[2],
      2 * (y * z - x * w) * s[2],
      (1 - 2 * (x * x + y * y)) * s[2],
      0,
      t[0],
      t[1],
      t[2],
      1
    ];
  }
  function parseGltf(json, bin, fmt) {
    var buffers = (json.buffers || []).map(function(b, i) {
      if (i === 0 && bin && !b.uri) return bin;
      if (b.uri && /^data:/.test(b.uri)) {
        for (var s = atob(b.uri.slice(b.uri.indexOf(",") + 1)), u = new Uint8Array(s.length), k = 0; k < s.length; k++) u[k] = s.charCodeAt(k);
        return u.buffer;
      }
      throw new Error("This .gltf uses a separate .bin file. Export it as .glb (one file) and try again.");
    }), COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] }, NUM = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
    function acc(i) {
      for (var a = json.accessors[i], bv = json.bufferViews[a.bufferView], C = COMP[a.componentType], n = NUM[a.type], stride = bv.byteStride || n * C[1], base = (bv.byteOffset || 0) + (a.byteOffset || 0), out = new Float32Array(a.count * n), dv = new DataView(buffers[bv.buffer]), get = { 5120: "getInt8", 5121: "getUint8", 5122: "getInt16", 5123: "getUint16", 5125: "getUint32", 5126: "getFloat32" }[a.componentType], e = 0; e < a.count; e++) for (var k = 0; k < n; k++) {
        var v = dv[get](base + e * stride + k * C[1], !0);
        a.normalized && (v = a.componentType === 5121 ? v / 255 : a.componentType === 5123 ? v / 65535 : a.componentType === 5120 ? Math.max(v / 127, -1) : Math.max(v / 32767, -1)), out[e * n + k] = v;
      }
      return out;
    }
    var pos = [], nor = [], col = [], groups = [], anyColor = !1;
    function prim(p, m, name) {
      if (!(p.mode != null && p.mode !== 4) && p.attributes.POSITION != null) {
        var vp = acc(p.attributes.POSITION), vn = p.attributes.NORMAL != null ? acc(p.attributes.NORMAL) : null, idx = p.indices != null ? acc(p.indices) : null;
        if (!idx) {
          idx = new Float32Array(vp.length / 3);
          for (var i = 0; i < idx.length; i++) idx[i] = i;
        }
        vn || (vn = smoothIndexed(vp, idx));
        var mat = json.materials && p.material != null ? json.materials[p.material] : null, bc = mat && mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorFactor || null;
        bc && (anyColor = !0);
        for (var c = bc || [0.84, 0.81, 0.78, 1], start = pos.length / 3, j = 0; j < idx.length; j++) {
          var q = idx[j] * 3, x = vp[q], y = vp[q + 1], z = vp[q + 2];
          pos.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
          var nx = vn[q], ny = vn[q + 1], nz = vn[q + 2], tx = m[0] * nx + m[4] * ny + m[8] * nz, ty = m[1] * nx + m[5] * ny + m[9] * nz, tz = m[2] * nx + m[6] * ny + m[10] * nz, l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
          if (nor.push(tx / l, ty / l, tz / l), col.push(c[0], c[1], c[2]), pos.length / 9 > MAX_TRIS) break;
        }
        groups.push({ name, start, count: pos.length / 3 - start });
      }
    }
    function walk(ni, parent) {
      var n = json.nodes[ni], m = mat4Mul(parent, trs(n));
      if (n.mesh != null) {
        var mesh = json.meshes[n.mesh];
        (mesh.primitives || []).forEach(function(p, k) {
          prim(p, m, (mesh.name || n.name || "mesh " + n.mesh) + (mesh.primitives.length > 1 ? " \xB7 " + (k + 1) : ""));
        });
      }
      (n.children || []).forEach(function(c) {
        walk(c, m);
      });
    }
    var I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], scene = json.scenes && json.scenes[json.scene || 0];
    return scene ? scene.nodes.forEach(function(n) {
      walk(n, I);
    }) : (json.meshes || []).forEach(function(mesh, i) {
      (mesh.primitives || []).forEach(function(p) {
        prim(p, I, mesh.name || "mesh " + i);
      });
    }), finish(fmt, pos, nor, anyColor ? col : null, groups);
  }
  function parseGlb(buf) {
    var dv = new DataView(buf);
    if (dv.getUint32(0, !0) !== 1179937895) throw new Error("Not a GLB file.");
    for (var off = 12, json = null, bin = null; off < buf.byteLength; ) {
      var len = dv.getUint32(off, !0), type = dv.getUint32(off + 4, !0);
      type === 1313821514 ? json = JSON.parse(text(buf.slice(off + 8, off + 8 + len))) : type === 5130562 && (bin = buf.slice(off + 8, off + 8 + len)), off += 8 + len;
    }
    return parseGltf(json, bin, "GLB");
  }
  function parse(buf, name) {
    var n = String(name || "").toLowerCase();
    if (/\.obj$/.test(n)) return parseObj(text(buf));
    if (/\.stl$/.test(n)) return parseStl(buf);
    if (/\.ply$/.test(n)) return parsePly(buf);
    if (/\.glb$/.test(n)) return parseGlb(buf);
    if (/\.gltf$/.test(n)) return parseGltf(JSON.parse(text(buf)), null, "glTF");
    throw new Error("Unknown 3D format. I can open OBJ, STL, PLY, GLB and glTF.");
  }
  var EXT = /\.(obj|stl|ply|glb|gltf)$/i, VS = [
    "attribute vec3 aPos; attribute vec3 aNor; attribute vec3 aCol; attribute vec3 aBary;",
    "uniform mat4 uMVP; uniform mat4 uModel;",
    "varying vec3 vNor; varying vec3 vCol; varying vec3 vBary; varying vec3 vPos;",
    "void main() { vNor = mat3(uModel) * aNor; vCol = aCol; vBary = aBary; vPos = (uModel * vec4(aPos, 1.0)).xyz; gl_Position = uMVP * vec4(aPos, 1.0); }"
  ].join(`
`), FS = [
    "#extension GL_OES_standard_derivatives : enable",
    "precision mediump float;",
    "varying vec3 vNor; varying vec3 vCol; varying vec3 vBary; varying vec3 vPos;",
    "uniform vec3 uEye; uniform float uMode; uniform vec3 uAmber; uniform float uHasDeriv;",
    "void main() {",
    "  vec3 n = normalize(vNor); vec3 v = normalize(uEye - vPos); if (dot(n, v) < 0.0) n = -n;",
    "  vec3 key = normalize(vec3(0.5, 0.8, 0.6)); vec3 fill = normalize(vec3(-0.6, 0.2, -0.4));",
    "  float hemi = 0.5 + 0.5 * n.y;",
    "  float d = max(dot(n, key), 0.0) * 0.75 + max(dot(n, fill), 0.0) * 0.18;",
    "  float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);",
    "  vec3 base = vCol;",
    "  vec3 c = base * (0.18 + 0.22 * hemi + d) + uAmber * rim * 0.35;",
    "  float edge = 0.0;",
    "  if (uHasDeriv > 0.5) { vec3 w = fwidth(vBary); vec3 a = smoothstep(vec3(0.0), w * 1.2, vBary); edge = 1.0 - min(min(a.x, a.y), a.z); }",
    "  if (uMode > 1.5) { float x = 0.15 + 0.6 * rim; gl_FragColor = vec4(mix(uAmber * x, uAmber, edge * 0.6), 0.25 + 0.5 * max(rim, edge * 0.8)); return; }",
    "  if (uMode > 0.5) { if (edge < 0.08) discard; gl_FragColor = vec4(uAmber, edge); return; }",
    "  gl_FragColor = vec4(c, 1.0);",
    "}"
  ].join(`
`), GVS = "attribute vec3 aPos; uniform mat4 uMVP; void main(){ gl_Position = uMVP * vec4(aPos,1.0); }", GFS = "precision mediump float; uniform vec4 uColor; void main(){ gl_FragColor = uColor; }";
  function persp(fov, aspect, near, far) {
    var f = 1 / Math.tan(fov / 2), nf = 1 / (near - far);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  }
  function lookAt(e, t, u) {
    var zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2], l = Math.hypot(zx, zy, zz);
    zx /= l, zy /= l, zz /= l;
    var xx = u[1] * zz - u[2] * zy, xy = u[2] * zx - u[0] * zz, xz = u[0] * zy - u[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1, xx /= l, xy /= l, xz /= l;
    var yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
  }
  function cssColor(name, fallback) {
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      if (!v) return fallback;
      var c = document.createElement("canvas").getContext("2d");
      c.fillStyle = v;
      var s = c.fillStyle;
      if (/^#[0-9a-f]{6}$/i.test(s)) return [parseInt(s.slice(1, 3), 16) / 255, parseInt(s.slice(3, 5), 16) / 255, parseInt(s.slice(5, 7), 16) / 255];
      var m = /rgba?\(([^)]+)\)/.exec(s);
      if (m) {
        var p = m[1].split(",").map(Number);
        return [p[0] / 255, p[1] / 255, p[2] / 255];
      }
    } catch {
    }
    return fallback;
  }
  function view(canvas, model, opts) {
    opts = opts || {};
    var gl = canvas.getContext("webgl", { antialias: !0, preserveDrawingBuffer: !!opts.snapshots, premultipliedAlpha: !1, alpha: !1 });
    if (!gl) throw new Error("3D view is not available on this device (no WebGL).");
    var deriv = gl.getExtension("OES_standard_derivatives"), AMBER = cssColor("--amber", [0.97, 0.67, 0.3]), BASE = cssColor("--base", [0.07, 0.063, 0.063]), INK = cssColor("--soft", [0.84, 0.81, 0.78]), LINE = cssColor("--line", [0.17, 0.15, 0.145]);
    function shader(type, src) {
      var s = gl.createShader(type);
      if (gl.shaderSource(s, src), gl.compileShader(s), !gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    function program(vs, fs) {
      var p = gl.createProgram();
      return gl.attachShader(p, shader(gl.VERTEX_SHADER, vs)), gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs)), gl.linkProgram(p), p;
    }
    for (var prog = program(VS, deriv ? FS : FS.replace("#extension GL_OES_standard_derivatives : enable", "").replace("fwidth(vBary)", "vec3(0.02)")), gprog = program(GVS, GFS), st = model.stats, cx = (st.min[0] + st.max[0]) / 2, cy = (st.min[1] + st.max[1]) / 2, cz = (st.min[2] + st.max[2]) / 2, radius = Math.max(st.size[0], st.size[1], st.size[2]) / 2 || 1, sc = 1 / radius, n = model.positions.length / 3, P = new Float32Array(model.positions.length), B = new Float32Array(n * 3), C = new Float32Array(n * 3), i = 0; i < n; i++)
      P[i * 3] = (model.positions[i * 3] - cx) * sc, P[i * 3 + 1] = (model.positions[i * 3 + 1] - cy) * sc, P[i * 3 + 2] = (model.positions[i * 3 + 2] - cz) * sc, B[i * 3 + i % 3] = 1, model.colors ? (C[i * 3] = model.colors[i * 3], C[i * 3 + 1] = model.colors[i * 3 + 1], C[i * 3 + 2] = model.colors[i * 3 + 2]) : (C[i * 3] = INK[0], C[i * 3 + 1] = INK[1], C[i * 3 + 2] = INK[2]);
    function buf(data) {
      var b = gl.createBuffer();
      return gl.bindBuffer(gl.ARRAY_BUFFER, b), gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW), b;
    }
    for (var bufs = { pos: buf(P), nor: buf(model.normals), col: buf(C), bary: buf(B) }, floorY = (st.min[1] - cy) * sc, g = [], steps = 10, k = -steps; k <= steps; k++) {
      var t = k / steps * 1.6;
      g.push(-1.6, floorY, t, 1.6, floorY, t, t, floorY, -1.6, t, floorY, 1.6);
    }
    var gbuf = buf(new Float32Array(g)), gcount = g.length / 3, cam = { yaw: opts.yaw != null ? opts.yaw : 0.7, pitch: opts.pitch != null ? opts.pitch : 0.35, dist: 3.1, tx: 0, ty: 0, tz: 0 }, home = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist }, mode = 0, auto = !!opts.autoRotate, raf = 0, dead = !1, last = 0;
    function eye() {
      return [cam.tx + cam.dist * Math.cos(cam.pitch) * Math.sin(cam.yaw), cam.ty + cam.dist * Math.sin(cam.pitch), cam.tz + cam.dist * Math.cos(cam.pitch) * Math.cos(cam.yaw)];
    }
    function attrib(p, name, b, size) {
      var loc = gl.getAttribLocation(p, name);
      loc < 0 || (gl.bindBuffer(gl.ARRAY_BUFFER, b), gl.enableVertexAttribArray(loc), gl.vertexAttribPointer(loc, size, gl.FLOAT, !1, 0, 0));
    }
    function draw() {
      var w = canvas.width, h = canvas.height;
      gl.viewport(0, 0, w, h), gl.clearColor(BASE[0], BASE[1], BASE[2], 1), gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      var e = eye(), V = lookAt(e, [cam.tx, cam.ty, cam.tz], [0, 1, 0]), Pm = persp(0.75, w / Math.max(1, h), 0.02, 50), MVP = mul(Pm, V);
      gl.useProgram(gprog), gl.disable(gl.BLEND), gl.enable(gl.DEPTH_TEST), attrib(gprog, "aPos", gbuf, 3), gl.uniformMatrix4fv(gl.getUniformLocation(gprog, "uMVP"), !1, MVP), gl.uniform4f(gl.getUniformLocation(gprog, "uColor"), LINE[0] * 1.25, LINE[1] * 1.25, LINE[2] * 1.25, 1), gl.drawArrays(gl.LINES, 0, gcount), gl.useProgram(prog), attrib(prog, "aPos", bufs.pos, 3), attrib(prog, "aNor", bufs.nor, 3), attrib(prog, "aCol", bufs.col, 3), attrib(prog, "aBary", bufs.bary, 3), gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uMVP"), !1, MVP), gl.uniformMatrix4fv(gl.getUniformLocation(prog, "uModel"), !1, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), gl.uniform3fv(gl.getUniformLocation(prog, "uEye"), e), gl.uniform3fv(gl.getUniformLocation(prog, "uAmber"), AMBER), gl.uniform1f(gl.getUniformLocation(prog, "uMode"), mode), gl.uniform1f(gl.getUniformLocation(prog, "uHasDeriv"), deriv ? 1 : 0), mode === 2 ? (gl.enable(gl.BLEND), gl.blendFunc(gl.SRC_ALPHA, gl.ONE), gl.depthMask(!1), gl.disable(gl.DEPTH_TEST)) : mode === 1 && (gl.enable(gl.BLEND), gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)), gl.drawArrays(gl.TRIANGLES, 0, n), gl.depthMask(!0), gl.enable(gl.DEPTH_TEST), gl.disable(gl.BLEND);
    }
    function mul(a, b) {
      return mat4Mul(a, b);
    }
    function frame(ts) {
      raf = 0, !dead && (auto ? (cam.yaw += Math.min(0.05, (ts - (last || ts)) / 1e3) * 0.5, last = ts, schedule()) : last = 0, draw());
    }
    function schedule() {
      !raf && !dead && (raf = requestAnimationFrame(frame));
    }
    function resize() {
      var r = canvas.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
      (canvas.width !== w || canvas.height !== h) && (canvas.width = w, canvas.height = h), schedule();
    }
    var pointers = {}, lastPinch = 0;
    function onDown(e) {
      canvas.setPointerCapture(e.pointerId), pointers[e.pointerId] = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey }, auto = !1;
    }
    function onMove(e) {
      var p = pointers[e.pointerId];
      if (p) {
        var ids = Object.keys(pointers);
        if (ids.length === 2) {
          p.x2 = e.clientX, p.y2 = e.clientY;
          var a = pointers[ids[0]], b = pointers[ids[1]], ax = a === p ? e.clientX : a.x, ay = a === p ? e.clientY : a.y, bx = b === p ? e.clientX : b.x, by = b === p ? e.clientY : b.y, d = Math.hypot(ax - bx, ay - by);
          lastPinch && (cam.dist = Math.max(0.4, Math.min(20, cam.dist * lastPinch / d))), lastPinch = d;
        } else {
          var dx = e.clientX - p.x, dy = e.clientY - p.y;
          if (p.pan) {
            var s = cam.dist * 18e-4;
            cam.tx -= Math.cos(cam.yaw) * dx * s, cam.tz += Math.sin(cam.yaw) * dx * s, cam.ty += dy * s;
          } else
            cam.yaw -= dx * 8e-3, cam.pitch = Math.max(-1.5, Math.min(1.5, cam.pitch + dy * 8e-3));
        }
        p.x = e.clientX, p.y = e.clientY, schedule();
      }
    }
    function onUp(e) {
      delete pointers[e.pointerId], Object.keys(pointers).length < 2 && (lastPinch = 0);
    }
    function onWheel(e) {
      e.preventDefault(), cam.dist = Math.max(0.4, Math.min(20, cam.dist * Math.exp(e.deltaY * 12e-4))), schedule();
    }
    function reset() {
      cam.yaw = home.yaw, cam.pitch = home.pitch, cam.dist = home.dist, cam.tx = cam.ty = cam.tz = 0, schedule();
    }
    function noMenu(e) {
      e.preventDefault();
    }
    opts.static || (canvas.addEventListener("pointerdown", onDown), canvas.addEventListener("pointermove", onMove), canvas.addEventListener("pointerup", onUp), canvas.addEventListener("pointercancel", onUp), canvas.addEventListener("wheel", onWheel, { passive: !1 }), canvas.addEventListener("dblclick", reset), canvas.addEventListener("contextmenu", noMenu), canvas.style.touchAction = "none");
    var ro = typeof ResizeObserver < "u" ? new ResizeObserver(resize) : null;
    return ro && ro.observe(canvas), resize(), {
      setMode: function(m) {
        mode = m === "wire" ? 1 : m === "xray" ? 2 : 0, schedule();
      },
      setAutoRotate: function(b) {
        auto = !!b, schedule();
      },
      reset,
      resize,
      // Render one view and return it as a JPEG data URL (needs opts.snapshots).
      snapshot: function(w, h, yaw, pitch) {
        var keep = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, tx: cam.tx, ty: cam.ty, tz: cam.tz, cw: canvas.width, ch: canvas.height };
        canvas.width = w, canvas.height = h, yaw != null && (cam.yaw = yaw, cam.pitch = pitch || 0, cam.dist = home.dist, cam.tx = cam.ty = cam.tz = 0), draw();
        var url = canvas.toDataURL("image/jpeg", 0.85);
        return cam.yaw = keep.yaw, cam.pitch = keep.pitch, cam.dist = keep.dist, cam.tx = keep.tx, cam.ty = keep.ty, cam.tz = keep.tz, canvas.width = keep.cw, canvas.height = keep.ch, schedule(), url;
      },
      destroy: function() {
        dead = !0, raf && cancelAnimationFrame(raf), ro && ro.disconnect(), Object.keys(bufs).forEach(function(k2) {
          gl.deleteBuffer(bufs[k2]);
        }), gl.deleteBuffer(gbuf);
        var lose = gl.getExtension("WEBGL_lose_context");
        lose && lose.loseContext();
      }
    };
  }
  var VIEWS = [["3/4", 0.7, 0.35], ["front", 0, 0.05], ["side", Math.PI / 2, 0.05], ["top", 0, 1.45]];
  function snapshots(model, size, which) {
    var c = document.createElement("canvas");
    c.width = size, c.height = size, c.style.cssText = "position:fixed;left:-9999px;top:0;width:" + size + "px;height:" + size + "px", document.body.appendChild(c);
    var v = view(c, model, { snapshots: !0, static: !0 }), out = (which || VIEWS).map(function(w) {
      return { name: w[0], url: v.snapshot(size, size, w[1], w[2]) };
    });
    return v.destroy(), c.remove(), out;
  }
  function fmtNum(n) {
    return n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e4 ? Math.round(n / 1e3) + "k" : String(n);
  }
  function fmtSize(s) {
    function f(x) {
      return x >= 100 ? Math.round(x) : x >= 1 ? +x.toFixed(2) : +x.toPrecision(2);
    }
    return f(s[0]) + " \xD7 " + f(s[1]) + " \xD7 " + f(s[2]);
  }
  function describe(model, name) {
    var st = model.stats;
    return '3D model "' + name + '" (' + model.format + "): " + st.triangles.toLocaleString("en") + " triangles, " + st.meshes + " part" + (st.meshes === 1 ? "" : "s") + (st.meshes > 1 ? " (" + model.groups.slice(0, 12).map(function(g) {
      return g.name;
    }).join(", ") + (model.groups.length > 12 ? ", \u2026" : "") + ")" : "") + ", size " + fmtSize(st.size) + " (file units; Y is up)" + (model.colors ? ", with colours" : "") + ".";
  }
  root.RoxyModel = { parse, view, snapshots, describe, fmtNum, fmtSize, EXT, VIEWS };
})(typeof window < "u" ? window : globalThis);
