/* mini-me widget, copied on 2026-12-05 from https://mini-me-teal.vercel.app/mini-me.js and reviewed:
 * no network requests, no cookies; it only uses sessionStorage to show its intro once per tab.
 * Served from Galini on purpose so visiting Home makes no third-party request.
 * Local adaptation: Galini supplies translated speech and labels through ui-copy. Re-review before updating. */
//#region src/character/look.ts
var e = (e) => e.map(([e, t]) => ({
	id: e,
	label: t
})), t = e([["f", "Female"], ["m", "Male"]]), n = e([
	["round", "Round"],
	["lashes", "Lashes"],
	["calm", "Calm"],
	["dot", "Dot"]
]), r = e([
	["none", "Bald"],
	["buzz", "Buzz cut"],
	["short", "Short crop"],
	["sidepart", "Side part"],
	["curly", "Short curls"],
	["curls-long", "Long curls"],
	["afro", "Afro"],
	["locs", "Locs"],
	["bob", "Bob"],
	["long", "Long"],
	["wavy", "Long waves"],
	["ponytail", "Ponytail"],
	["bun", "Top bun"],
	["braids", "Braids"]
]), i = e([
	["none", "No hijab"],
	["wrap", "Draped wrap"],
	["classic", "Classic"],
	["khimar", "Khimar"],
	["niqab", "Niqab"],
	["turban", "Turban wrap"]
]), a = e([
	["none", "None"],
	["stubble", "Stubble"],
	["mustache", "Mustache"],
	["goatee", "Goatee"],
	["short", "Short beard"],
	["full", "Full beard"]
]), o = e([
	["bodysuit", "Fitted top"],
	["tee", "T-shirt"],
	["sweater", "Sweater"],
	["hoodie", "Hoodie"],
	["shirt", "Shirt"],
	["dress", "Long dress"],
	["thobe", "Thobe"]
]), s = e([
	["baggy", "Baggy jeans"],
	["slim", "Slim pants"],
	["shorts", "Shorts"],
	["skirt", "Midi skirt"],
	["maxi", "Maxi skirt"]
]), c = e([
	["none", "None"],
	["abaya-roses", "Rose abaya"],
	["abaya", "Plain abaya"],
	["jacket", "Open jacket"],
	["coat", "Long coat"]
]), l = e([
	["sneakers", "Sneakers"],
	["boots", "Boots"],
	["flats", "Flats"],
	["sandals", "Sandals"]
]), u = e([
	["glasses-round", "Round glasses"],
	["glasses-square", "Square glasses"],
	["sunglasses", "Sunglasses"],
	["earrings-pearl", "Pearl earrings"],
	["earrings-hoop", "Gold hoops"],
	["headphones", "Headphones"],
	["headset", "Headset"],
	["beanie", "Beanie"],
	["cap", "Cap"],
	["necklace", "Necklace"],
	["tie", "Tie"],
	["freckles", "Freckles"]
]), d = ["beanie", "cap"], f = [
	"glasses-round",
	"glasses-square",
	"sunglasses"
], p = ["earrings-pearl", "earrings-hoop"], m = ["headphones", "headset"], h = {
	f: {
		eyes: [
			"lashes",
			"round",
			"calm",
			"dot"
		],
		hair: [
			"long",
			"wavy",
			"curls-long",
			"bob",
			"ponytail",
			"bun",
			"braids",
			"curly",
			"afro",
			"locs"
		],
		hijab: [
			"none",
			"wrap",
			"classic",
			"khimar",
			"niqab",
			"turban"
		],
		beard: ["none"],
		top: [
			"bodysuit",
			"tee",
			"sweater",
			"hoodie",
			"shirt",
			"dress"
		],
		bottom: [
			"baggy",
			"slim",
			"skirt",
			"maxi",
			"shorts"
		],
		outer: [
			"none",
			"abaya-roses",
			"abaya",
			"jacket",
			"coat"
		],
		shoes: [
			"sneakers",
			"flats",
			"boots",
			"sandals"
		],
		acc: [
			"glasses-round",
			"glasses-square",
			"sunglasses",
			"earrings-pearl",
			"earrings-hoop",
			"headphones",
			"headset",
			"beanie",
			"cap",
			"necklace",
			"freckles"
		]
	},
	m: {
		eyes: [
			"round",
			"calm",
			"dot"
		],
		hair: [
			"short",
			"none",
			"buzz",
			"sidepart",
			"curly",
			"afro",
			"locs"
		],
		hijab: ["none"],
		beard: [
			"none",
			"stubble",
			"mustache",
			"goatee",
			"short",
			"full"
		],
		top: [
			"tee",
			"sweater",
			"hoodie",
			"shirt",
			"thobe"
		],
		bottom: [
			"slim",
			"baggy",
			"shorts"
		],
		outer: [
			"none",
			"jacket",
			"coat"
		],
		shoes: [
			"sneakers",
			"boots",
			"sandals"
		],
		acc: [
			"glasses-round",
			"glasses-square",
			"sunglasses",
			"headphones",
			"headset",
			"beanie",
			"cap",
			"necklace",
			"tie",
			"freckles"
		]
	}
}, g = {
	body: "f",
	skin: "#b27b58",
	eyes: "lashes",
	eyeColor: "#1a1720",
	blush: !0,
	hair: "long",
	hairColor: "#1c1a1f",
	hijab: "wrap",
	hijabColor: "#ecd3d8",
	beard: "none",
	top: "bodysuit",
	topColor: "#ffffff",
	bottom: "baggy",
	bottomColor: "#25222c",
	outer: "abaya-roses",
	outerColor: "#fbf8f3",
	shoes: "sneakers",
	shoeColor: "#25222c",
	acc: ["earrings-pearl"],
	accColor: "#6f4f6b",
	hijab: "none",
	outer: "none",
	top: "tee",
	topColor: "#e8a3ae",
	bottom: "slim",
	acc: []
};
({ ...g }), { ...g }, { ...g }, { ...g }, { ...g }, { ...g }, { ...g }, { ...g };
function _(e) {
	let t = {
		...e,
		acc: [...new Set(e.acc)]
	}, n = h[t.body];
	for (let e of [
		"eyes",
		"hair",
		"hijab",
		"beard",
		"top",
		"bottom",
		"outer",
		"shoes"
	]) {
		let r = n[e];
		r.includes(t[e]) || (t[e] = r[0]);
	}
	t.acc = t.acc.filter((e) => n.acc.includes(e));
	let r = t.hijab !== "none", i = (e) => {
		let n = t.acc.filter((t) => e.includes(t));
		n.length > 1 && (t.acc = t.acc.filter((t) => !e.includes(t) || t === n[n.length - 1]));
	};
	return i(d), i(f), i(p), i(m), r && (t.acc = t.acc.filter((e) => !d.includes(e))), t.hijab === "niqab" && (t.acc = t.acc.filter((e) => !p.includes(e) && e !== "freckles")), t;
}
var v = /^#?([0-9a-f]{6})$/i, y = (e) => e.replace("#", "").toLowerCase();
function b(e) {
	let t = _(e);
	return [
		`b:${t.body}`,
		`s:${y(t.skin)}`,
		`e:${t.eyes}.${y(t.eyeColor)}`,
		`bl:${+!!t.blush}`,
		`h:${t.hair}.${y(t.hairColor)}`,
		`j:${t.hijab}.${y(t.hijabColor)}`,
		`br:${t.beard}`,
		`t:${t.top}.${y(t.topColor)}`,
		`p:${t.bottom}.${y(t.bottomColor)}`,
		`o:${t.outer}.${y(t.outerColor)}`,
		`f:${t.shoes}.${y(t.shoeColor)}`,
		`a:${t.acc.join(",")}.${y(t.accColor)}`
	].join(";");
}
function x(e) {
	let d = {
		...g,
		acc: [...g.acc]
	};
	if (!e) return d;
	let f = /* @__PURE__ */ new Map();
	for (let t of e.split(";")) {
		let e = t.indexOf(":");
		e > 0 && f.set(t.slice(0, e).trim(), t.slice(e + 1).trim());
	}
	let p = (e, t) => {
		let n = e ? v.exec(e) : null;
		return n ? `#${n[1].toLowerCase()}` : t;
	}, m = (e, t, n) => e.some((e) => e.id === t) ? t : n, h = (e) => {
		let t = f.get(e);
		if (t === void 0) return [void 0, void 0];
		let n = t.lastIndexOf(".");
		return n < 0 ? [t, void 0] : [t.slice(0, n), t.slice(n + 1)];
	};
	d.body = m(t, f.get("b"), d.body), d.skin = p(f.get("s"), d.skin);
	let [y, b] = h("e");
	d.eyes = m(n, y, d.eyes), d.eyeColor = p(b, d.eyeColor), f.has("bl") && (d.blush = f.get("bl") !== "0");
	let [x, S] = h("h");
	d.hair = m(r, x, d.hair), d.hairColor = p(S, d.hairColor);
	let [C, w] = h("j");
	d.hijab = m(i, C, d.hijab), d.hijabColor = p(w, d.hijabColor), d.beard = m(a, f.get("br"), d.beard);
	let [T, E] = h("t");
	d.top = m(o, T, d.top), d.topColor = p(E, d.topColor);
	let [D, O] = h("p");
	d.bottom = m(s, D, d.bottom), d.bottomColor = p(O, d.bottomColor);
	let [k, A] = h("o");
	d.outer = m(c, k, d.outer), d.outerColor = p(A, d.outerColor);
	let [ee, j] = h("f");
	if (d.shoes = m(l, ee, d.shoes), d.shoeColor = p(j, d.shoeColor), f.has("a")) {
		let [e, t] = h("a");
		d.acc = (e ?? "").split(",").map((e) => e.trim()).filter((e) => u.some((t) => t.id === e)), d.accColor = p(t, d.accColor);
	}
	return _(d);
}
//#endregion
//#region src/character/parts/common.ts
var S = "#1a1720", C = `stroke="${S}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`, w = (e) => `stroke="${S}" stroke-width="${e}" stroke-linejoin="round" stroke-linecap="round"`, T = (e) => `<g transform="matrix(-1 0 0 1 120 0)">${e}</g>`, E = (e, t, n, r = 2) => `<path d="${e}" class="${n}"/><path d="${t}" fill="none" ${w(r)}/>`;
function D(e) {
	let t = e;
	return () => (t = (t * 9301 + 49297) % 233280) / 233280;
}
var O = [
	"#e8a3ae",
	"#d97f90",
	"#c9707f",
	"#f2c4c4",
	"#d49c7d"
], k = "M0 0 C 3 -5.5 9 -5.5 11 0 C 9 5.5 3 5.5 0 0 Z", A = "#d8a93b";
function ee(e, t, n, r, i, a = 14) {
	let o = D(e), s = "";
	for (let e = 0; e < a; e++) {
		let e = t + o() * (n - t), a = r + o() * (i - r), c = o() * 360, l = O[Math.floor(o() * O.length)], u = .55 + o() * .5;
		s += `<path d="${k}" fill="${l}" transform="translate(${e.toFixed(1)} ${a.toFixed(1)}) rotate(${c.toFixed(0)}) scale(${u.toFixed(2)})"/>`;
	}
	return `<g opacity="0.95">${s}</g>`;
}
//#endregion
//#region src/character/parts/body.ts
function j(e, t, n = "L76.5 122 H43.5 Z") {
	let [r, i, a, o] = e === "m" ? [
		44.5,
		92.5,
		75.5,
		92.5
	] : [
		46,
		92,
		74,
		92
	], s = `M${r} ${i}`;
	if (t === "crew") return `${s} Q60 88 ${a} ${o} ${n}`;
	let c = t === "scoop" ? "Q60 96.5 66.5 89.6" : "L60 97.5 L66.5 89.6";
	return `${s} Q${r + 4.5} 90 53.5 89.6 ${c} Q${a - 4.5} 90 ${a} ${o} ${n}`;
}
var te = (e, t = 126) => e === "m" ? `L78 ${t} Q60 ${t + 2} 42 ${t} Z` : `L77.5 ${t} Q60 ${t + 2} 42.5 ${t} Z`, ne = "<path d=\"M52.6 90.3 Q60 93.4 67.4 90.3\" fill=\"none\" class=\"s-top2\" stroke-width=\"1.3\" stroke-linecap=\"round\"/>", re = {
	bodysuit: {
		sleeve: "long",
		torso: (e) => `<path d="${j(e, "scoop")}" class="f-top" ${C}/>`
	},
	tee: {
		sleeve: "short",
		untucked: !0,
		torso: (e) => `<path d="${j(e, "crew", te(e, 125))}" class="f-top" ${C}/>${ne}`
	},
	sweater: {
		sleeve: "long",
		cuff: !0,
		untucked: !0,
		torso: (e) => `<path d="${j(e, "crew", te(e))}" class="f-top" ${C}/>${ne}<path d="M${e === "m" ? 42.6 : 43} 120.5 Q60 122.4 ${e === "m" ? 77.4 : 77} 120.5" fill="none" class="s-top2" stroke-width="1.3" stroke-linecap="round"/><g class="s-top2" stroke-width="1" stroke-linecap="round" opacity="0.8"><path d="M48 121.5 V126"/><path d="M53 122 V126.8"/><path d="M58 122.3 V127"/><path d="M63 122.3 V127"/><path d="M68 122 V126.8"/><path d="M73 121.5 V126"/></g>`
	},
	hoodie: {
		sleeve: "long",
		cuff: !0,
		untucked: !0,
		behindNeck: `<path d="M45.5 94 C 45.5 86 51.5 82 60 82 C 68.5 82 74.5 86 74.5 94 Z" class="f-top2" ${C}/>`,
		torso: (e) => `<path d="${j(e, "crew", te(e))}" class="f-top" ${C}/><path d="M52.2 90.6 Q60 95.5 67.8 90.6" fill="none" ${w(1.4)}/><g fill="none" ${w(1.2)}><path d="M56 93.5 L55.2 104"/><path d="M64 93.5 L64.8 104"/></g><circle cx="55.2" cy="104.6" r="1" fill="#fff" ${w(.8)}/><circle cx="64.8" cy="104.6" r="1" fill="#fff" ${w(.8)}/><path d="M50.5 109.5 H69.5 L71.5 118 H48.5 Z" class="f-top2" ${w(1.3)}/><path d="M${e === "m" ? 42.6 : 43} 121 Q60 123 ${e === "m" ? 77.4 : 77} 121" fill="none" ${w(1.3)}/>`
	},
	shirt: {
		sleeve: "long",
		cuff: !0,
		torso: (e) => `<path d="${j(e, "v")}" class="f-top" ${C}/><path d="M60 97.5 V121" fill="none" class="s-top2" stroke-width="1.2"/><g fill="#fff" ${w(.7)}><circle cx="60" cy="103" r="0.95"/><circle cx="60" cy="109.5" r="0.95"/><circle cx="60" cy="116" r="0.95"/></g><path d="M53.8 88.8 L49.6 94.6 L56.8 99.8 L60 97.4 Z" class="f-top" ${w(1.4)}/><path d="M66.2 88.8 L70.4 94.6 L63.2 99.8 L60 97.4 Z" class="f-top" ${w(1.4)}/>`
	},
	dress: {
		sleeve: "long",
		coversBottom: !0,
		torso: (e) => {
			let [t, n] = e === "m" ? [44.5, 75.5] : [46, 74];
			return `<path d="${j(e, "scoop", `L${n + 2} 115 Q${n + 8} 131 86.5 148.5 Q60 153.5 33.5 148.5 Q${t - 8} 131 ${t - 2} 115 Z`)}" class="f-top" ${C}/><path d="M${t - 1.8} 115.5 Q60 118.5 ${n + 1.8} 115.5" fill="none" ${w(1.3)}/><g fill="none" class="s-top2" stroke-width="1.1" stroke-linecap="round"><path d="M50 122 Q47 135 44 149"/><path d="M60 122 V151"/><path d="M70 122 Q73 135 76 149"/></g>`;
		}
	},
	thobe: {
		sleeve: "long",
		coversBottom: !0,
		torso: (e) => {
			let [t, n] = e === "m" ? [40, 80] : [41, 79];
			return `<path d="${j(e, "crew", `L${n} 151 Q60 154 ${t} 151 Z`)}" class="f-top" ${C}/><path d="M53.4 90.4 Q60 92.4 66.6 90.4" fill="none" ${w(1.3)}/><path d="M60 91.6 V108" fill="none" class="s-top2" stroke-width="1.2"/><g fill="#fff" ${w(.7)}><circle cx="60" cy="96.5" r="0.9"/><circle cx="60" cy="102" r="0.9"/></g>`;
		}
	}
}, ie = (e) => {
	let [t, n] = e === "m" ? [43, 34] : [43.5, 33];
	return `<rect x="${t}" y="116.5" width="${n}" height="8.5" rx="2" class="f-bottom" ${C}/><circle cx="60" cy="120.8" r="1.9" fill="#c9a15b" ${w(.8)}/>`;
}, ae = `<path d="M46.4 126 H57.6 L56.9 154 Q51.6 155 47 154 Z" class="f-skin" ${C}/>`, oe = {
	baggy: {
		leg: `<path d="M44 121 H58.5 L59.5 153 Q50 155.5 39.5 153 Z" class="f-bottom" ${C}/><g fill="none" class="s-bottom2" stroke-width="1"><path d="M51.5 125 L50 150"/><path d="M40 148.5 Q50 150.5 59.3 148.5"/></g>`,
		waist: ie
	},
	slim: {
		leg: `<path d="M45 121 H58.8 L58 153 Q51.5 154.6 45.6 153 Z" class="f-bottom" ${C}/><path d="M52 125 L51.8 150" fill="none" class="s-bottom2" stroke-width="1"/>`,
		waist: ie
	},
	shorts: {
		leg: ae + `<path d="M44 121 H58.8 L59.3 137.5 Q51 139.6 42.7 137.5 Z" class="f-bottom" ${C}/><path d="M43.3 134.2 Q51 136.2 59 134.2" fill="none" class="s-bottom2" stroke-width="1"/>`,
		waist: ie
	},
	skirt: {
		leg: ae,
		skirt: !0,
		waist: (e) => `<path d="M${e === "m" ? 43 : 43.5} 118 H${e === "m" ? 77 : 76.5} L83.5 146 Q60 150.5 36.5 146 Z" class="f-bottom" ${C}/><g fill="none" class="s-bottom2" stroke-width="1.1" stroke-linecap="round"><path d="M52 124 L48.5 147.5"/><path d="M60 124 V149"/><path d="M68 124 L71.5 147.5"/></g><rect x="${e === "m" ? 43 : 43.5}" y="116.5" width="${e === "m" ? 34 : 33}" height="6" rx="2" class="f-bottom" ${C}/>`
	},
	maxi: {
		leg: ae,
		skirt: !0,
		waist: (e) => `<path d="M${e === "m" ? 43 : 43.5} 118 H${e === "m" ? 77 : 76.5} L86 152 Q60 156 34 152 Z" class="f-bottom" ${C}/><g fill="none" class="s-bottom2" stroke-width="1.1" stroke-linecap="round"><path d="M51 124 L46 152"/><path d="M60 124 V154"/><path d="M69 124 L74 152"/></g><rect x="${e === "m" ? 43 : 43.5}" y="116.5" width="${e === "m" ? 34 : 33}" height="6" rx="2" class="f-bottom" ${C}/>`
	}
}, se = {
	sneakers: `<ellipse cx="48.5" cy="157" rx="9.5" ry="4.2" class="f-shoe" ${C}/><path d="M41 158.6 Q48.5 161 56.3 158.6" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity="0.85"/>`,
	boots: `<path d="M41.8 143 H56 L56.6 155 H41.2 Z" class="f-shoe" ${C}/><ellipse cx="48.5" cy="157.2" rx="9.3" ry="4" class="f-shoe" ${C}/><path d="M42 147 H56.2" fill="none" class="s-shoe2" stroke-width="1.2"/>`,
	flats: `<ellipse cx="48.8" cy="157.6" rx="8.4" ry="3.6" class="f-shoe" ${w(1.8)}/><path d="M43.5 156.4 Q48.8 154.6 54.1 156.4" fill="none" class="s-shoe2" stroke-width="1.1" stroke-linecap="round"/>`,
	sandals: `<ellipse cx="48.8" cy="157.4" rx="8.2" ry="3.7" class="f-skin" ${w(1.8)}/><path d="M41.6 160.2 Q48.8 162.6 56 160.2" fill="none" class="s-shoe" stroke-width="2.2" stroke-linecap="round"/><path d="M42.8 156.6 Q48.8 153.4 54.8 156.6" fill="none" class="s-shoe" stroke-width="2.4" stroke-linecap="round"/>`
}, ce = "M46 92.5 Q 36.5 97 32.5 119 L 41.5 121.2 Q 43.5 108 50 99.5 Z", le = "M46 94 Q 37 98 33.2 119 L 41.2 121 Q 43.5 108 49.5 100 Z", ue = "M46 92.5 Q 38.5 95.5 36 107 L 44.8 109.2 Q 45.5 102 50 99.5 Z", de = "M45 93 Q 33 99 30 119 L 43 122 Q 45 108 50 99 Z", fe = `<circle cx="36.8" cy="123.6" r="4.6" class="f-skin" ${C}/>`;
function pe(e, t, n, r, i) {
	switch (e) {
		case "short": return `<path d="${le}" class="f-skin" ${C}/><path d="${ue}" class="${t}" ${C}/>${fe}`;
		case "long": return `<path d="${ce}" class="${t}" ${C}/>` + (n ? `<path d="M33.3 115.6 L 42 117.8" fill="none" class="${n}" stroke-width="1.3" stroke-linecap="round"/>` : "") + fe;
		case "wide":
		case "wide-roses": return `<path d="${de}" class="${t}" ${C}/>` + (e === "wide-roses" ? `<g clip-path="url(#${r.uid}-sl)">${ee(i, 26, 46, 108, 124)}</g>` : "") + `<path d="M30.5 116.5 L 43.3 119.3" stroke="#cfc8d6" stroke-width="1.4" stroke-dasharray="0.1 2.3" stroke-linecap="round" fill="none"/><path d="${de}" fill="none" ${C}/>` + fe;
	}
}
function me(e, t, n, r, i) {
	let a = i === "front" ? " style=\"display:none\"" : "";
	return `<g class="m-arm-l m-layer-${i}"${a}>${pe(e, t, n, r, 3)}</g><g class="m-arm-r m-layer-${i}"${a}>${T(pe(e, t, n, r, 19))}</g>`;
}
var he = {
	"abaya-roses": {
		sleeve: "wide-roses",
		length: 52,
		width: 1,
		roses: !0,
		rhinestones: !0
	},
	abaya: {
		sleeve: "wide",
		length: 52,
		width: 1,
		rhinestones: !0
	},
	jacket: {
		sleeve: "long",
		length: 27,
		width: .95
	},
	coat: {
		sleeve: "long",
		length: 45,
		width: 1
	}
}, M = {
	l: "M46 92 Q 38 96 37 110 L 34 147 Q 42 150 50 147 L 51 100 Z",
	r: "M74 92 Q 82 96 83 110 L 86 147 Q 78 150 70 147 L 69 100 Z"
};
function ge(e) {
	let t = D(e);
	return Array.from({ length: 14 }, () => ({
		s: (.6 + t() * .42).toFixed(3),
		u: (t() * 2 - 1).toFixed(3),
		r: Math.round(t() * 360),
		c: O[Math.floor(t() * O.length)],
		sc: (.55 + t() * .5).toFixed(2)
	}));
}
var _e = {
	l: ge(7),
	r: ge(31)
};
function N(e, t, n, r) {
	let i = n === "back" ? " style=\"display:none\"" : "", a = e.roses ? `<g clip-path="url(#${r.uid}-p${t})">` + _e[t].map((e) => `<path class="m-petal" d="${k}" fill="${e.c}" opacity="0.95" data-s="${e.s}" data-u="${e.u}" data-r="${e.r}" data-sc="${e.sc}" transform="scale(0)"/>`).join("") + "</g>" : "", o = e.rhinestones ? "<path class=\"m-cloth-trim\" fill=\"none\" stroke=\"#cfc8d6\" stroke-width=\"1.4\" stroke-dasharray=\"0.1 2.3\" stroke-linecap=\"round\"/>" : "<path class=\"m-cloth-trim s-outer2\" fill=\"none\" stroke-width=\"1.1\" stroke-linecap=\"round\"/>";
	return `<g class="m-panel-${t} m-layer-${n}"${i}><path class="m-cloth-fill f-outer" d="${M[t]}"/>` + a + o + `<path class="m-cloth-line" d="${M[t]}" fill="none" ${C}/></g>`;
}
//#endregion
//#region src/character/parts/head.ts
var P = (e, t) => `<g class="m-v" data-m="${e}">${t}</g>`, ve = "happy talk grin wow giggle dizzy", ye = `<ellipse cx="60" cy="56.5" rx="18" ry="20.5" class="f-skin" ${C}/>`, be = `<ellipse cx="77.6" cy="60.5" rx="3.6" ry="4.6" class="f-skin" ${C}/><path d="M78.4 58.4 Q79.8 60.5 78.2 62.8" fill="none" class="s-skin2" stroke-width="1.2" stroke-linecap="round"/>`, xe = be + T(be), Se = `<path d="M53 66 H 67 V 98 H 53 Z" class="f-skin"/><ellipse cx="60" cy="78" rx="5.5" ry="3" class="f-skin2"/><path d="M53 76 V 97 M67 76 V 97" fill="none" ${w(2)}/>`;
function Ce(e, t) {
	let n = t ? 1.12 : 1, r = (t) => {
		switch (e) {
			case "dot": return `<ellipse cx="${t}" cy="57.4" rx="${2.5 * n}" ry="${3.2 * n}" class="f-eye"/><circle cx="${t + .9}" cy="56.2" r="0.8" fill="#fff"/>`;
			case "calm": return `<ellipse cx="${t}" cy="57.4" rx="${3.6 * n}" ry="${4.4 * n}" class="f-eye"/><circle cx="${t + 1.2}" cy="57" r="1.2" fill="#fff"/><circle cx="${t - 1}" cy="59.6" r="0.55" fill="#fff"/><path d="M${t - 4.6} 55.4 Q${t} 52.4 ${t + 4.6} 55.4 L${t + 4.6} 51 L${t - 4.6} 51 Z" class="f-skin"/><path d="M${t - 4.1} 55.6 Q${t} 53.2 ${t + 4.1} 55.6" fill="none" ${w(1.5)}/>`;
			default: return `<ellipse cx="${t}" cy="57" rx="${3.8 * n}" ry="${4.8 * n}" class="f-eye"/><circle cx="${t + 1.3}" cy="55.1" r="1.35" fill="#fff"/><circle cx="${t - 1}" cy="59.2" r="0.6" fill="#fff"/>`;
		}
	};
	return `<g class="m-eyes">${r(52)}${r(68)}</g>`;
}
function we(e) {
	let t = `<g fill="none" stroke="${S}" stroke-width="1.9" stroke-linecap="round"><path d="M48.5 58 Q 52 53.5 55.5 58"/><path d="M64.5 58 Q 68 53.5 71.5 58"/></g>`, n = (e) => `M${e} 57 m0 -0.8 a0.8 0.8 0 1 1 -0.8 0.8 a1.8 1.8 0 1 1 1.8 1.8 a2.8 2.8 0 1 1 -2.8 -2.8`, r = `<g fill="none" stroke="${S}" stroke-width="1.2" stroke-linecap="round"><path d="${n(52)}"/><path d="${n(68)}"/></g>`;
	return P("happy talk grin angry", Ce(e, !1)) + P("wow", Ce(e, !0)) + P("giggle", t) + P("dizzy", r);
}
var Te = P("happy talk grin angry wow", `<g stroke="${S}" stroke-width="1.1" stroke-linecap="round"><path d="M48.3 54.2 l -2 -1.4"/><path d="M71.7 54.2 l 2 -1.4"/></g>`), Ee = P(ve, `<g fill="none" stroke="${S}" stroke-width="1.3" stroke-linecap="round"><path d="M48.3 49.4 Q 52 47.6 55.4 49"/><path d="M64.6 49 Q 68 47.6 71.7 49.4"/></g>`) + P("angry", `<g fill="none" stroke="${S}" stroke-width="1.7" stroke-linecap="round"><path d="M48 47.6 L 55.6 50.6"/><path d="M72 47.6 L 64.4 50.6"/></g>`), De = P(ve, "<ellipse cx=\"47.5\" cy=\"64\" rx=\"3.4\" ry=\"1.9\" class=\"f-blush\"/><ellipse cx=\"72.5\" cy=\"64\" rx=\"3.4\" ry=\"1.9\" class=\"f-blush\"/>"), Oe = P("angry", "<ellipse cx=\"47.5\" cy=\"64\" rx=\"3.4\" ry=\"1.9\" fill=\"#dd5f73\" opacity=\"0.8\"/><ellipse cx=\"72.5\" cy=\"64\" rx=\"3.4\" ry=\"1.9\" fill=\"#dd5f73\" opacity=\"0.8\"/>"), ke = `<path d="M59 62.3 q 1 1 2 0" fill="none" stroke="${S}" stroke-width="0.9" stroke-linecap="round" opacity="0.55"/>`, Ae = P("happy", "<path d=\"M55.8 67 Q 60 71.2 64.2 67\" fill=\"none\" class=\"s-lips\" stroke-width=\"1.7\" stroke-linecap=\"round\"/>") + P("talk", `<ellipse class="m-talk f-lips" cx="60" cy="68.3" rx="2.6" ry="2.4" stroke="${S}" stroke-width="0.9"/>`) + P("grin giggle", `<path d="M54.8 66.2 Q 60 74.5 65.2 66.2 Z" class="f-lips" stroke="${S}" stroke-width="1.1" stroke-linejoin="round"/><path d="M57.5 70.6 Q 60 72 62.5 70.6" fill="none" stroke="#e07d93" stroke-width="1.1" stroke-linecap="round"/>`) + P("angry", "<path d=\"M56 70.2 Q 60 66.4 64 70.2\" fill=\"none\" class=\"s-lips\" stroke-width=\"1.8\" stroke-linecap=\"round\"/>") + P("wow dizzy", `<ellipse cx="60" cy="68.6" rx="2" ry="2.6" class="f-lips" stroke="${S}" stroke-width="0.9"/>`), je = P("angry", "<g class=\"m-anger\" fill=\"none\" stroke=\"#d8434f\" stroke-width=\"2\" stroke-linecap=\"round\"><path d=\"M83 22 q 3 3 6 0\"/><path d=\"M83 32 q 3 -3 6 0\"/><path d=\"M81 24 q 3 3 0 6\"/><path d=\"M91 24 q -3 3 0 6\"/></g>"), Me = "L75.8 55 C 75 62 71 64.6 66.5 64.3 C 63.5 64.1 61.5 63.5 60 64.2 C 58.5 63.5 56.5 64.1 53.5 64.3 C 49 64.6 45 62 44.2 55 Z", F = "M53.2 66 C 55.4 63.2 58.4 63.4 60 64.9 C 61.6 63.4 64.6 63.2 66.8 66 C 64.2 65.8 62 66.3 60 66.7 C 58 66.3 55.8 65.8 53.2 66 Z", Ne = {
	stubble: `<path d="M42.05 55 A 18 20.5 0 1 0 77.95 55 ${Me}" class="f-hair" opacity="0.3"/>`,
	mustache: `<path d="${F}" class="f-hair" ${w(1.2)}/>`,
	goatee: `<path d="M54.2 69.6 C 54.4 74.5 56.5 78.8 60 79.4 C 63.5 78.8 65.6 74.5 65.8 69.6 C 64 71.6 62 72.4 60 72.4 C 58 72.4 56 71.6 54.2 69.6 Z" class="f-hair" ${w(1.3)}/><path d="${F}" class="f-hair" ${w(1.2)}/>`,
	short: `<path d="M42.2 55 A 18.4 19.5 0 1 0 77.8 55 ${Me}" class="f-hair" ${w(1.6)}/><path d="${F}" class="f-hair" ${w(1.2)}/>`,
	full: `<path d="M42.2 55 A 19 25 0 1 0 77.8 55 ${Me}" class="f-hair" ${w(1.7)}/><path d="M55 80 Q 60 83 65 80 M52 75 Q 54 79 53.5 83 M68 75 Q 66 79 66.5 83" fill="none" class="s-hair2" stroke-width="1" stroke-linecap="round"/><path d="${F}" class="f-hair" ${w(1.2)}/>`
}, I = (e) => +e.toFixed(2), Pe = (e) => `M${e.start[0]} ${e.start[1]} ` + e.segs.map((e) => `C${e.join(" ")}`).join(" "), Fe = (e) => [e.segs[e.segs.length - 1][4], e.segs[e.segs.length - 1][5]];
function Ie(e) {
	let t = [e.start, ...e.segs.map((e) => [e[4], e[5]])], n = "";
	for (let r = e.segs.length - 1; r >= 0; r--) {
		let i = e.segs[r];
		n += `C${i[2]} ${i[3]} ${i[0]} ${i[1]} ${t[r][0]} ${t[r][1]} `;
	}
	return n;
}
var L = (e) => E(`${Pe(e)} L60 58 Z`, Pe(e), "f-hair");
function R(e, t, n = !0) {
	let [r, i] = Fe(e), a = `M${e.start[0]} ${e.start[1]} ${t} L${r} ${i} ${Ie(e)}Z`, o = t.replace(/^\s*L/, "M");
	return `<path d="${a}" class="f-hair"/>` + (n ? `<path d="${o}" fill="none" ${w(1.8)}/>` : "") + `<path d="${Pe(e)}" fill="none" ${C}/>`;
}
function Le(e, t, n, r, i, a, o, s) {
	let c = [];
	for (let s = 0; s <= o; s++) {
		let l = (i + (a - i) * s / o) * Math.PI / 180;
		c.push([e + n * Math.cos(l), t + r * Math.sin(l)]);
	}
	let l = `M${I(c[0][0])} ${I(c[0][1])}`;
	for (let n = 1; n < c.length; n++) {
		let [r, i] = c[n - 1], [a, o] = c[n], u = (r + a) / 2, d = (i + o) / 2, f = Math.hypot(u - e, d - t) || 1;
		l += ` Q${I(u + (u - e) / f * s)} ${I(d + (d - t) / f * s)} ${I(a)} ${I(o)}`;
	}
	return {
		d: l,
		first: c[0],
		last: c[c.length - 1]
	};
}
function z(e, t, n, r, i, a, o, s) {
	let c = "", l = null;
	for (let u = 0; u <= o; u++) {
		let d = (i + (a - i) * u / o) * Math.PI / 180, f = [e + n * Math.cos(d), t + r * Math.sin(d)];
		if (!l) c += `L${I(f[0])} ${I(f[1])}`;
		else {
			let n = (l[0] + f[0]) / 2, r = (l[1] + f[1]) / 2, i = Math.hypot(n - e, r - t) || 1;
			c += ` Q${I(n - (n - e) / i * s)} ${I(r - (r - t) / i * s)} ${I(f[0])} ${I(f[1])}`;
		}
		l = f;
	}
	return c;
}
var B = {
	start: [41.4, 60],
	segs: [[
		39.2,
		45,
		45,
		30.6,
		60,
		30.4
	], [
		75,
		30.6,
		80.8,
		45,
		78.6,
		60
	]]
}, V = {
	start: [41.2, 60],
	segs: [[
		38.4,
		44,
		44.5,
		28.2,
		60,
		28
	], [
		75.5,
		28.2,
		81.6,
		44,
		78.8,
		60
	]]
}, Re = {
	start: [40.4, 66],
	segs: [[
		37.4,
		46,
		44.5,
		30.2,
		60,
		30
	], [
		75.5,
		30.2,
		82.6,
		46,
		79.6,
		66
	]]
}, ze = {
	start: [38.6, 77],
	segs: [[
		34.2,
		62,
		35.4,
		30,
		60,
		29.6
	], [
		84.6,
		30,
		85.8,
		62,
		81.4,
		77
	]]
}, H = {
	start: [38.2, 88],
	segs: [[
		33.8,
		64,
		35.4,
		29.6,
		60,
		29.2
	], [
		84.6,
		29.6,
		86.2,
		64,
		81.8,
		88
	]]
}, Be = "L43.4 57 C 44.2 47 50.2 40.8 60 40.2 C 69.8 40.8 75.8 47 76.6 57", Ve = "L43 62 C 43.4 50 48.8 41.4 58.6 37.6 L60 39.6 L61.4 37.6 C 71.2 41.4 76.6 50 77 62", U = (e) => `<path d="${e}" fill="none" stroke="${S}" stroke-width="6.4" stroke-linecap="round"/><path d="${e}" fill="none" class="s-hair" stroke-width="3.6" stroke-linecap="round"/>`;
function He() {
	let e = "";
	return [
		37,
		42,
		47.5,
		72.5,
		78,
		83
	].forEach((t, n) => {
		let r = 50 + Math.abs(t - 60) * .1, i = (t - 60) * .12, a = 44 + n % 2 * 6;
		e += U(`M${t} ${I(r)} Q${I(t + i + (n % 2 ? 2 : -2))} ${I(r + a * .55)} ${I(t + i)} ${I(r + a)}`);
	}), e;
}
function Ue() {
	let e = "", t = [
		99,
		93.5,
		88,
		82.5,
		77,
		71.5,
		66
	];
	return t.forEach((n, r) => {
		let i = 39.2 + (t.length - 1 - r) * .25;
		e += `<ellipse cx="${I(i)}" cy="${n}" rx="4.2" ry="3.4" class="f-hair" ${w(1.6)}/>`;
	}), e += `<path d="M36.4 104.5 Q39.2 111.5 42 104.5 Z" class="f-hair" ${w(1.4)}/>`, e += `<rect x="36.2" y="101.6" width="6" height="3" rx="1.3" class="f-acc" ${w(1.2)}/>`, e;
}
var W = Le(60, 43, 21, 18.5, 152, 388, 11, 3.6), G = Le(60, 42, 29, 27, 150, 390, 15, 4.6), We = Le(60, 70, 27.5, 45, 0, 360, 22, 3.4), Ge = {
	buzz: { front: `<path d="M42.93 50 A18 20.5 0 0 1 77.07 50 C73 44.6 67 42.6 60 42.6 C53 42.6 47 44.6 42.93 50 Z" class="f-hair" opacity="0.92"/><path d="M42.93 50 C47 44.6 53 42.6 60 42.6 C67 42.6 73 44.6 77.07 50" fill="none" class="s-hair2" stroke-width="1.1"/><path d="M42.93 50 A18 20.5 0 0 1 77.07 50" fill="none" ${C}/>` },
	short: {
		mid: L(B),
		front: R(B, "L43.2 53 C 44.5 47 47.8 43.6 51.5 42.4 L53.8 45 L56.8 41.6 L60.2 44.6 L63.4 41.4 L66.6 44.4 L68.8 42 C 72.5 43.4 75.5 47 76.8 53")
	},
	sidepart: {
		mid: L(V),
		front: R(V, "L43 54 C 43.6 46 46.4 40.6 50.6 37.8 C 53.4 42.6 61 45 70 45.2 C 73.8 45.8 76.2 49 77 54") + "<path d=\"M50.6 37.8 C 52 34.5 53.6 32.2 55.2 30.6\" fill=\"none\" class=\"s-hair2\" stroke-width=\"1.2\" stroke-linecap=\"round\"/><path d=\"M57 39.6 Q 64 42 71 41.6\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.4\" stroke-linecap=\"round\" opacity=\"0.35\"/>"
	},
	curly: {
		mid: E(`${W.d} L60 58 Z`, W.d, "f-hair"),
		front: `<path d="${W.d} ${z(60, 56.5, 16.4, 15.4, -12, -168, 7, 1.8)} Z" class="f-hair"/><path d="M${z(60, 56.5, 16.4, 15.4, -12, -168, 7, 1.8).slice(1)}" fill="none" ${w(1.7)}/><path d="${W.d}" fill="none" ${C}/>`
	},
	"curls-long": {
		coversEars: !0,
		back: `<path d="${We.d} Z" class="f-hair" ${C}/><g fill="none" class="s-hair2" stroke-width="1.2" stroke-linecap="round"><path d="M37.5 78 q 3 -2.5 4.5 1 q 1 3.5 -2.5 4"/><path d="M36 97 q 3 -2.5 4.5 1 q 1 3.5 -2.5 4"/><path d="M83.5 82 q -3 -2.5 -4.5 1 q -1 3.5 2.5 4"/><path d="M84 101 q -3 -2.5 -4.5 1 q -1 3.5 2.5 4"/></g>`,
		mid: E(`${W.d} L60 58 Z`, W.d, "f-hair"),
		front: `<path d="${W.d} ${z(60, 56.5, 16.4, 15.4, -12, -168, 7, 1.8)} Z" class="f-hair"/><path d="M${z(60, 56.5, 16.4, 15.4, -12, -168, 7, 1.8).slice(1)}" fill="none" ${w(1.7)}/><path d="${W.d}" fill="none" ${C}/>`
	},
	afro: {
		coversEars: !0,
		wide: !0,
		mid: E(`${G.d} L60 58 Z`, G.d, "f-hair"),
		front: `<path d="${G.d} L${I(G.last[0])} ${I(G.last[1])} ${z(60, 56.5, 16.6, 16, -8, -172, 8, 1.7)} L${I(G.first[0])} ${I(G.first[1])} Z" class="f-hair"/><path d="M${z(60, 56.5, 16.6, 16, -8, -172, 8, 1.7).slice(1)}" fill="none" ${w(1.7)}/><path d="${G.d}" fill="none" ${C}/>`
	},
	locs: {
		coversEars: !0,
		back: He(),
		mid: L(B) + U("M41 58 Q 38.5 72 39.5 88") + U("M44.5 60 Q 43 74 44.5 90") + T(U("M41 58 Q 38.5 72 39.5 88") + U("M44.5 60 Q 43 74 44.5 90")),
		front: R(B, "L43.2 56 C 43.8 49 46.8 45.2 50.6 44.6 Q 52.8 41.6 55.4 44.2 Q 57.8 41 60.2 43.8 Q 62.6 41 65 44.2 Q 67.4 41.6 69.6 44.6 C 73.4 45.2 76.2 49 76.8 56") + "<g fill=\"none\" class=\"s-hair2\" stroke-width=\"1.1\" stroke-linecap=\"round\"><path d=\"M50 34.5 Q 52 38 51.5 42\"/><path d=\"M60 32.4 V 40\"/><path d=\"M70 34.5 Q 68 38 68.5 42\"/></g>"
	},
	bob: {
		coversEars: !0,
		mid: L(ze),
		front: R(ze, "L42.4 53 Q 43.4 47 46.6 46.2 Q 60 47.8 73.4 46.2 Q 76.6 47 77.6 53")
	},
	long: {
		coversEars: !0,
		back: `<path d="M60 29 C 41 29 33.6 42 33.6 60 C 33.6 82 32 100 34.2 114 Q 60 120.5 85.8 114 C 88 100 86.4 82 86.4 60 C 86.4 42 79 29 60 29 Z" class="f-hair" ${C}/>`,
		mid: L(H),
		front: R(H, Ve)
	},
	wavy: {
		coversEars: !0,
		back: `<path d="M60 29 C 41 29 33.6 42 33.6 60 C 30.6 70 36 78 32.8 88 C 29.8 98 35.6 104 33 114 Q 60 121 87 114 C 84.4 104 90.2 98 87.2 88 C 84 78 89.4 70 86.4 60 C 86.4 42 79 29 60 29 Z" class="f-hair" ${C}/>`,
		mid: L(H),
		front: R(H, "L43 62 C 43.4 51 46.4 42 52.6 38.2 C 56.6 43.6 64 45.8 71.4 45.6 C 75 47.4 76.8 53 77 62") + "<path d=\"M57 40.6 Q 64 43.4 70.6 43\" fill=\"none\" stroke=\"#fff\" stroke-width=\"1.4\" stroke-linecap=\"round\" opacity=\"0.35\"/>"
	},
	ponytail: {
		back: `<path d="M45 35 C 34 35 24.5 45 25.5 61 C 26.3 73 31.5 83 28.2 95 C 36.6 89.5 39 79 38 68.5 C 37.2 58.5 40.6 48.6 47 44 Z" class="f-hair m-tail" ${C}/>`,
		mid: L(V),
		front: R(V, Be)
	},
	bun: {
		mid: `<circle cx="60" cy="24.6" r="8.6" class="f-hair" ${C}/><path d="M55.2 23.2 Q 60 18.6 65 23.8" fill="none" class="s-hair2" stroke-width="1.2" stroke-linecap="round"/>` + L(V),
		front: R(V, Be)
	},
	braids: {
		coversEars: !0,
		mid: L(Re) + Ue() + T(Ue()),
		front: R(Re, Ve)
	}
}, Ke = "M60 24.5 C 43.5 24.5 34.5 36.5 34.5 52 C 34.5 63 36.5 72 39.5 80", qe = "C 83.5 72 85.5 63 85.5 52 C 85.5 36.5 76.5 24.5 60 24.5 Z", Je = "<path d=\"M77 33 C 83.5 40 85 53 83.5 66 C 82.5 71 81 76 79 79.5 C 80.5 70 80.5 58 79.5 49 C 79 42 78.2 37 77 33 Z\" class=\"f-hijab2\"/>", Ye = "<path d=\"M43 36 Q 50 29 60 28.5\" fill=\"none\" stroke=\"#fff\" stroke-width=\"2.4\" stroke-linecap=\"round\" opacity=\"0.6\"/>", Xe = `<path d="M41.8 52.5 C 42 40.5 50 34.5 60 34.5 C 70 34.5 78 40.5 78.2 52.5 C 75.5 44.5 68.5 40.8 60 40.8 C 51.5 40.8 44.5 44.5 41.8 52.5 Z" class="f-hijab" stroke="${S}" stroke-width="1.8" stroke-linejoin="round"/>`, Ze = "<g fill=\"#fff\" opacity=\"0.95\"><circle cx=\"70\" cy=\"30\" r=\"0.8\"/><circle cx=\"38.5\" cy=\"60\" r=\"0.7\"/><circle cx=\"82\" cy=\"58\" r=\"0.7\"/></g>", Qe = "<path d=\"M48.6 80.4 Q 60 88.4 71.4 80.4\" fill=\"none\" class=\"s-hijab3\" stroke-width=\"1.3\" stroke-linecap=\"round\"/>", $e = `<g class="m-hijab-drape"><path class="m-drape-fill f-hijab" d="M81.5 69.5 C 80.5 77 70.5 80 58.5 80.5 C 48.5 81 41.5 86 38.5 95.5 C 36 101.5 35.5 110 37.5 117 L 41.5 123 C 43.5 117 45.5 110 48 104.5 C 51 98.5 57 95 64.5 94 C 75 93 83 88 85.5 79.5 C 86 76.5 84.5 73 81.5 69.5 Z" ${C}/><path d="M80 77.5 C 73.5 84 64.5 86.5 55 87" fill="none" class="s-hijab3" stroke-width="1.2" stroke-linecap="round"/><path d="M60 84 Q 68 83 74 79.5" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="0.55"/></g>`, et = {
	wrap: {
		wide: !0,
		drape: !0,
		mid: `<path d="${Ke} C 41.5 86 41.5 90.5 39.5 95.5 L 50.5 96.5 C 50.5 90 52.5 83 55.5 74 L 64.5 74 C 67.5 83 69.5 90 69.5 96.5 L 80.5 95.5 C 78.5 90.5 78.5 86 80.5 80 ${qe}" class="f-hijab" ${C}/>` + Je + Ye,
		band: Xe + Ze
	},
	classic: {
		wide: !0,
		mid: `<path d="${Ke} C 41.5 86 41.5 90.5 39.5 95.5 Q 60 104.5 80.5 95.5 C 78.5 90.5 78.5 86 80.5 80 ${qe}" class="f-hijab" ${C}/>` + Je + Ye + Qe + `<path d="M73 81.5 Q 67.5 91 57 99.5" fill="none" class="s-hijab3" stroke-width="1.3" stroke-linecap="round"/><circle cx="72.2" cy="82.2" r="1.5" fill="${A}" ${w(.8)}/>`,
		band: Xe + Ze
	},
	khimar: {
		wide: !0,
		mid: `<path d="${Ke.replace("36.5 72 39.5 80", "35.5 71 37.5 78")} C 32 89 28.5 101 27.5 113 Q 60 121 92.5 113 C 91.5 101 88 89 82.5 78 ${qe.replace("83.5 72", "84.5 71")}" class="f-hijab" ${C}/>` + Je + Ye + Qe + "<g fill=\"none\" class=\"s-hijab3\" stroke-width=\"1.3\" stroke-linecap=\"round\"><path d=\"M42 90 Q 39.5 101 38 113.5\"/><path d=\"M78 90 Q 80.5 101 82 113.5\"/><path d=\"M60 92 V 116\"/></g>",
		band: Xe + Ze
	},
	niqab: {
		wide: !0,
		coversFace: !0,
		mid: `<path d="${Ke} C 41.5 86 41.5 90.5 39.5 95.5 Q 60 104.5 80.5 95.5 C 78.5 90.5 78.5 86 80.5 80 ${qe}" class="f-hijab" ${C}/>` + Je + Ye,
		band: Xe + Ze,
		front: `<path d="M40.9 63.2 Q 60 65.4 79.1 63.2 C 80.6 74 79.6 85 76 93.5 Q 60 100.5 44 93.5 C 40.4 85 39.4 74 40.9 63.2 Z" class="f-hijab2" ${C}/><path d="M41.8 66.2 Q 60 68.4 78.2 66.2" fill="none" class="s-hijab3" stroke-width="1.1" stroke-linecap="round"/><g fill="none" class="s-hijab3" stroke-width="1.2" stroke-linecap="round"><path d="M50 73 Q 49 83 50.5 94"/><path d="M60 72 V 97"/><path d="M70 73 Q 71 83 69.5 94"/></g>`
	},
	turban: {
		showEars: !0,
		front: `<path d="M40.6 56 C 37.4 41 44.4 23.6 60 23.2 C 75.6 23.6 82.6 41 79.4 56 C 77 48 71 43.8 60 43.8 C 49 43.8 43 48 40.6 56 Z" class="f-hijab" ${C}/><path d="M77.6 34 C 81.6 41 81.6 48 79.4 56 C 78.6 50 77.6 44 75 39 Z" class="f-hijab2"/><g fill="none" class="s-hijab3" stroke-width="1.3" stroke-linecap="round"><path d="M60 43.6 C 55.4 38 51.8 31.6 51.4 25.4"/><path d="M60 43.6 C 64.6 38 68.2 31.6 68.6 25.4"/><path d="M43.4 45.6 C 47.4 39 53 36.4 57.4 38.2"/><path d="M76.6 45.6 C 72.6 39 67 36.4 62.6 38.2"/></g><path d="M45 34 Q 50 27.6 57 26.4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" opacity="0.55"/>`
	}
};
function tt(e, t, n) {
	let r = n ? 43.8 : 42.6, i = n ? 66.5 : 66.8;
	switch (e) {
		case "glasses-round": return {
			layer: "head",
			svg: `<g fill="none" ${w(1.5)}><circle cx="52" cy="57" r="5.8" fill="#fff" fill-opacity="0.18"/><circle cx="68" cy="57" r="5.8" fill="#fff" fill-opacity="0.18"/><path d="M57.7 56 Q 60 54.6 62.3 56"/><path d="M46.2 56 L 42.4 54.8"/><path d="M73.8 56 L 77.6 54.8"/></g>`
		};
		case "glasses-square": return {
			layer: "head",
			svg: `<g fill="none" ${w(1.5)}><rect x="45.6" y="52.2" width="12.6" height="9.6" rx="2.6" fill="#fff" fill-opacity="0.18"/><rect x="61.8" y="52.2" width="12.6" height="9.6" rx="2.6" fill="#fff" fill-opacity="0.18"/><path d="M58.2 55.6 Q 60 54.4 61.8 55.6"/><path d="M45.6 55 L 42.4 54"/><path d="M74.4 55 L 77.6 54"/></g>`
		};
		case "sunglasses": return {
			layer: "head",
			svg: `<g ${w(1.4)}><path d="M45 53 H 58.4 V 57 Q 58.4 62.6 52 62.6 Q 45.6 62.6 45 57 Z" fill="${S}"/><path d="M61.6 53 H 75 V 57 Q 74.4 62.6 68 62.6 Q 61.6 62.6 61.6 57 Z" fill="${S}"/><path d="M58.4 54.4 H 61.6 M45 54 L 42.4 53.4 M75 54 L 77.6 53.4" fill="none"/></g><path d="M47.6 55.4 L 50.4 58.2 M64.2 55.4 L 67 58.2" stroke="#fff" stroke-width="1.1" stroke-linecap="round" opacity="0.7"/>`
		};
		case "earrings-pearl": return {
			layer: "head",
			svg: `<circle cx="${r}" cy="${i}" r="2.2" fill="#f6eedd" ${w(1.1)}/><circle cx="${120 - r}" cy="${i}" r="2.2" fill="#f6eedd" ${w(1.1)}/><circle cx="${r - .6}" cy="${i - .7}" r="0.65" fill="#fff"/><circle cx="${120 - r - .6}" cy="${i - .7}" r="0.65" fill="#fff"/>`
		};
		case "earrings-hoop": return {
			layer: "head",
			svg: [r, 120 - r].map((e) => `<circle cx="${e}" cy="${i + 2}" r="2.8" fill="none" stroke="${S}" stroke-width="2.6"/><circle cx="${e}" cy="${i + 2}" r="2.8" fill="none" stroke="${A}" stroke-width="1.3"/>`).join("")
		};
		case "headphones": {
			let [e, n] = t ? [33.4, 20] : [39.4, 28], r = 120 - e;
			return {
				layer: "head",
				svg: `<path d="M${e + 1} 55 C ${e - 1} ${n} ${r + 1} ${n} ${r - 1} 55" fill="none" stroke="${S}" stroke-width="5.6" stroke-linecap="round"/><path d="M${e + 1} 55 C ${e - 1} ${n} ${r + 1} ${n} ${r - 1} 55" fill="none" class="s-acc" stroke-width="3" stroke-linecap="round"/><rect x="${e - 4}" y="52" width="8" height="14" rx="3.6" class="f-acc" ${w(1.8)}/><rect x="${r - 4}" y="52" width="8" height="14" rx="3.6" class="f-acc" ${w(1.8)}/>`
			};
		}
		case "headset": {
			let [e, n] = t ? [34.4, 21] : [40.2, 29], r = 120 - e, i = `M${e + .6} 56 C ${e - 1} ${n} ${r + 1} ${n} ${r - .6} 56`, a = `M${e + 1.6} 63 C ${e + 1.6} 70 ${e + 6} 71.6 51.4 70.8`;
			return {
				layer: "head",
				svg: `<path d="${i}" fill="none" stroke="${S}" stroke-width="4.2" stroke-linecap="round"/><path d="${i}" fill="none" class="s-acc" stroke-width="2" stroke-linecap="round"/><path d="${a}" fill="none" stroke="${S}" stroke-width="3.2" stroke-linecap="round"/><path d="${a}" fill="none" class="s-acc2" stroke-width="1.4" stroke-linecap="round"/><ellipse cx="51.6" cy="70.8" rx="2.4" ry="1.9" class="f-acc2" ${w(1.2)}/><circle cx="${e}" cy="59" r="5" class="f-acc" ${w(1.8)}/><circle cx="${e}" cy="59" r="2.2" class="f-acc2"/><circle cx="${r}" cy="59" r="5" class="f-acc" ${w(1.8)}/><circle cx="${r}" cy="59" r="2.2" class="f-acc2"/>`
			};
		}
		case "beanie": return {
			layer: "head",
			svg: `<path d="M40 52 C 38.6 36 47 26 60 26 C 73 26 81.4 36 80 52 Z" class="f-acc" ${C}/><path d="M39.2 45.4 Q 60 40.4 80.8 45.4 L 81 53.4 Q 60 48.4 39 53.4 Z" class="f-acc2" ${C}/><g class="s-acc" stroke-width="1" opacity="0.6"><path d="M47 30.6 Q 46 37 45.6 43"/><path d="M53.4 27.4 Q 53 35 52.8 42"/><path d="M60 26.4 V 41.6"/><path d="M66.6 27.4 Q 67 35 67.2 42"/><path d="M73 30.6 Q 74 37 74.4 43"/></g><circle cx="60" cy="23.6" r="4.4" class="f-acc2" ${C}/>`
		};
		case "cap": return {
			layer: "head",
			svg: `<path d="M40.6 49.6 C 39.6 35.6 47.6 27.8 60 27.8 C 72.4 27.8 80.4 35.6 79.4 49.6 Z" class="f-acc" ${C}/><path d="M60 28 V 47 M49.4 30.6 Q 47.4 39 47.4 47.8 M70.6 30.6 Q 72.6 39 72.6 47.8" fill="none" class="s-acc2" stroke-width="1.1"/><path d="M39.4 48.6 Q 60 42.6 80.6 48.6 Q 83 52.6 78.6 54 Q 60 49.2 41.4 54 Q 37 52.6 39.4 48.6 Z" class="f-acc2" ${C}/><circle cx="60" cy="28.4" r="1.5" class="f-acc2" ${w(1.1)}/>`
		};
		case "necklace": return {
			layer: "torso",
			svg: `<path d="M53 91.4 Q 60 99.6 67 91.4" fill="none" stroke="${A}" stroke-width="1.2"/><circle cx="60" cy="97.4" r="1.6" fill="${A}" ${w(.8)}/>`
		};
		case "tie": return {
			layer: "torso",
			svg: `<path d="M58.4 97.8 L 61.6 97.8 L 62.8 100 L 61.4 113 L 60 116 L 58.6 113 L 57.2 100 Z" class="f-acc" ${w(1.2)}/><path d="M58.2 96.2 H 61.8 L 62.6 99.6 H 57.4 Z" class="f-acc2" ${w(1.1)}/>`
		};
		case "freckles": return {
			layer: "face",
			svg: `<g class="f-freckle">${[
				[45.4, 61.4],
				[47.8, 62.8],
				[49.4, 61],
				[46.6, 64.6]
			].map(([e, t]) => `<circle cx="${e}" cy="${t}" r="0.6"/><circle cx="${I(120 - e)}" cy="${t}" r="0.6"/>`).join("")}</g>`
		};
	}
}
//#endregion
//#region src/character/compose.ts
function nt(e) {
	return {
		"--mm-skin": e.skin,
		"--mm-eyes": e.eyeColor,
		"--mm-hair": e.hairColor,
		"--mm-hijab": e.hijabColor,
		"--mm-top": e.topColor,
		"--mm-bottom": e.bottomColor,
		"--mm-outer": e.outerColor,
		"--mm-shoe": e.shoeColor,
		"--mm-acc": e.accColor
	};
}
function rt(e, t) {
	let n = _(e), r = { uid: t }, i = re[n.top], a = oe[n.bottom], o = n.outer === "none" ? null : he[n.outer], s = n.hijab === "none" ? null : et[n.hijab], c = s || n.hair === "none" ? null : Ge[n.hair], l = s ? !!s.showEars : !c?.coversEars, u = !!(s?.wide || c?.wide), d = {
		torso: "",
		face: "",
		head: ""
	};
	for (let e of n.acc) {
		let t = tt(e, u, !l);
		d[t.layer] += t.svg;
	}
	let f = i.sleeve, p = "f-top", m = i.cuff ? "s-top2" : null;
	o && (f = o.sleeve, p = "f-outer", m = o.sleeve === "long" ? "s-outer2" : null);
	let h = i.coversBottom ? "" : `<g class="${a.skirt ? "m-skirt" : ""}">${a.waist(n.body)}</g>`, g = i.coversBottom ? `<g class="m-skirt">${i.torso(n.body)}</g>` : i.torso(n.body), v = i.untucked || i.coversBottom ? h + g : g + h, y = a.leg + se[n.shoes], b = (e) => `<g class="m-head"><g class="m-head-sway">${e}</g></g>`, x = (s?.mid ?? c?.mid ?? "") + (l ? xe : "") + ye + (s?.band ?? "") + (s?.coversFace ? "" : d.face + (n.blush ? De : "") + Oe + (n.beard === "none" ? "" : Ne[n.beard]) + ke + Ae) + `<g class="m-look">${we(n.eyes)}${n.eyes === "lashes" ? Te : ""}</g>` + Ee + (c?.front ?? "") + (s?.front ?? "") + d.head + je;
	return {
		svg: `<svg viewBox="0 0 120 170" width="120" height="170" overflow="visible" aria-hidden="true" focusable="false"><defs><clipPath id="${t}-pl"><path class="m-clip-abaya-l" d="${M.l}"/></clipPath><clipPath id="${t}-pr"><path class="m-clip-abaya-r" d="${M.r}"/></clipPath><clipPath id="${t}-sl"><path d="${de}"/></clipPath></defs><ellipse class="m-shadow" cx="60" cy="164" rx="24" ry="3.6" fill="#1a1720" opacity="0.14"/><g class="m-speed" stroke="#1a1720" stroke-width="2.2" stroke-linecap="round"><path d="M-4 78 H 16"/><path d="M-14 100 H 12"/><path d="M-6 122 H 14"/><path d="M-18 142 H 2"/></g><g class="m-body"><g class="m-breathe">` + (o ? N(o, "l", "back", r) + N(o, "r", "back", r) : "") + (c?.back ? b(`<g class="m-hair-back">${c.back}</g>`) : "") + `<g class="m-leg-l">${y}</g><g class="m-leg-r">${T(y)}</g>` + (i.behindNeck ?? "") + Se + v + d.torso + (o ? N(o, "l", "front", r) + N(o, "r", "front", r) : "") + me(f, p, m, r, "back") + b(x) + (s?.drape ? $e : "") + me(f, p, m, r, "front") + "</g></g></svg>",
		cloth: {
			panel: o ? {
				length: o.length,
				width: o.width
			} : null,
			drape: !!s?.drape
		},
		skirt: !!(a.skirt || i.coversBottom)
	};
}
//#endregion
//#region src/engine/lines.ts
var it = "Welcome to my corner of the internet.", at = [
	"Hehe, hi!",
	"That tickles!",
	"Thanks for stopping by!",
	"Have a look around!",
	"Psst, check out my projects."
];
function ot(e) {
	let t = e.name.trim();
	return {
		intro: [
			"Hi there!",
			t ? `I'm ${t}. Well, the mini version.` : "I'm the mini version of the person who made this site.",
			...e.tagline.trim() ? [e.tagline.trim()] : [],
			"Have a look around! I'll tag along down here."
		],
		welcomeBack: "Welcome back!",
		click: e.click.length ? e.click : at,
		pickup: [
			"Whoa! Put me down!",
			"Hey! Where are we going?",
			"Wheee!",
			"I can walk, you know!"
		],
		angry: [
			"Hey! Rude!!",
			"Ouch! Gently next time!",
			"Hmph! I'm telling everyone.",
			e.covered ? "My hijab is all messed up now!" : e.hasHair ? "My hair is all messed up now!" : "That's going to leave a bump!"
		],
		softLanding: "Wheee! Again?",
		dizzy: "Whoa… so dizzy!",
		ouch: "Ouch!!",
		scoot: "Oops, am I in the way?"
	};
}
function st(e) {
	return (e ?? "").split("|").map((e) => e.trim()).filter(Boolean).slice(0, 20);
}
function K(e) {
	return e[Math.floor(Math.random() * e.length)];
}
//#endregion
//#region src/engine/character.css?inline
var ct = "svg{--detail:#8a8494}.f-skin{fill:var(--mm-skin)}.f-skin2{fill:color-mix(in oklab, var(--mm-skin) 80%, #3a1a0c)}.s-skin2{stroke:color-mix(in oklab, var(--mm-skin) 72%, #3a1a0c)}.f-blush{fill:color-mix(in oklab, var(--mm-skin) 30%, #ec7b93);opacity:.6}.f-lips{fill:color-mix(in oklab, var(--mm-skin) 35%, #8e2f4a)}.s-lips{stroke:color-mix(in oklab, var(--mm-skin) 35%, #8e2f4a)}.f-freckle{fill:color-mix(in oklab, var(--mm-skin) 50%, #4a2616)}.f-eye{fill:var(--mm-eyes)}.f-hair{fill:var(--mm-hair)}.s-hair{stroke:var(--mm-hair)}.s-hair2{stroke:color-mix(in oklab, var(--mm-hair) 68%, var(--detail))}.f-hijab{fill:var(--mm-hijab)}.f-hijab2{fill:color-mix(in oklab, var(--mm-hijab) 88%, #5a3446)}.s-hijab3{stroke:color-mix(in oklab, var(--mm-hijab) 76%, #4a2a38)}.f-top{fill:var(--mm-top)}.f-top2{fill:color-mix(in oklab, var(--mm-top) 84%, #1a1720)}.s-top2{stroke:color-mix(in oklab, var(--mm-top) 66%, var(--detail))}.f-bottom{fill:var(--mm-bottom)}.s-bottom2{stroke:color-mix(in oklab, var(--mm-bottom) 70%, var(--detail))}.f-outer{fill:var(--mm-outer)}.s-outer2{stroke:color-mix(in oklab, var(--mm-outer) 66%, var(--detail))}.f-shoe{fill:var(--mm-shoe)}.s-shoe{stroke:var(--mm-shoe)}.s-shoe2{stroke:color-mix(in oklab, var(--mm-shoe) 66%, var(--detail))}.f-acc{fill:var(--mm-acc)}.f-acc2{fill:color-mix(in oklab, var(--mm-acc) 80%, #1a1720)}.s-acc{stroke:var(--mm-acc)}.s-acc2{stroke:color-mix(in oklab, var(--mm-acc) 66%, var(--detail))}.m-v{display:none}[data-mood=happy] .m-v[data-m~=happy],[data-mood=talk] .m-v[data-m~=talk],[data-mood=grin] .m-v[data-m~=grin],[data-mood=wow] .m-v[data-m~=wow],[data-mood=giggle] .m-v[data-m~=giggle],[data-mood=dizzy] .m-v[data-m~=dizzy],[data-mood=angry] .m-v[data-m~=angry]{display:inline}.m-breathe,.m-head-sway,.m-hair-back,.m-tail,.m-skirt,.m-eyes,.m-talk,.m-anger,.m-speed path{transform-box:view-box}.m-breathe{transform-origin:60px 160px}.m-head-sway{transform-origin:60px 88px}.m-hair-back{transform-origin:60px 42px}.m-tail{transform-origin:44px 40px}.m-skirt{transform-origin:60px 118px}.m-eyes{transform-origin:60px 57px}.m-talk{transform-origin:60px 68px}.m-anger{transform-origin:86px 27px}.m-eyes{animation:4.6s infinite m-blink}.m-talk{animation:.2s ease-in-out infinite alternate m-talk}.m-anger{animation:.5s ease-in-out infinite alternate m-throb}.root[data-pose=idle] .m-breathe{animation:2.6s ease-in-out infinite m-breathe}.root[data-pose=idle] .m-head-sway{animation:3.4s ease-in-out infinite m-tilt}.m-hair-back{animation:3s ease-in-out infinite m-sway}.m-tail{animation:2.4s ease-in-out infinite m-tail}.root[data-pose=run] .m-skirt{animation:.34s ease-in-out infinite alternate m-skirt}.root[data-pose=run] .m-hair-back{animation:.34s ease-in-out infinite alternate m-hair-run}.root[data-pose=run] .m-tail{animation:.34s ease-in-out infinite alternate m-tail-run}.m-speed{display:none}.root[data-pose=dash] .m-speed{display:inline}.root[data-pose=dash] .m-speed path{animation:.3s linear infinite m-speed}.root[data-pose=dash] .m-speed path:nth-child(2){animation-delay:-.1s}.root[data-pose=dash] .m-speed path:nth-child(3){animation-delay:-.2s}.root[data-pose=dash] .m-speed path:nth-child(4){animation-delay:-.05s}.root[data-pose=dash] .m-hair-back{animation:.14s ease-in-out infinite alternate m-hair-dash}.root[data-pose=dash] .m-tail{animation:.14s ease-in-out infinite alternate m-tail-dash}.root[data-pose=dash] .m-skirt{animation:.14s ease-in-out infinite alternate m-skirt-dash}.root[data-pose=held] .m-shadow,.root[data-pose=fall] .m-shadow{opacity:0}.root[data-pose=fall] .m-hair-back{animation:.12s ease-in-out infinite alternate m-hair-fall}.root[data-pose=fall] .m-skirt{animation:.1s ease-in-out infinite alternate m-skirt-dash}@keyframes m-blink{0%,92%,to{transform:scaleY(1)}94%{transform:scaleY(.1)}96%{transform:scaleY(1)}}@keyframes m-talk{0%{transform:scaleY(.45)}to{transform:scaleY(1.1)}}@keyframes m-throb{0%{transform:scale(.85)}to{transform:scale(1.15)}}@keyframes m-breathe{50%{transform:translateY(.9px)scaleY(.99)}}@keyframes m-tilt{50%{transform:rotate(-3.5deg)}}@keyframes m-sway{50%{transform:rotate(2.5deg)}}@keyframes m-tail{50%{transform:rotate(6deg)}}@keyframes m-skirt{0%{transform:skew(-4deg)}to{transform:skew(4deg)}}@keyframes m-skirt-dash{0%{transform:skew(10deg)scaleY(.97)}to{transform:skew(16deg)scaleY(.95)}}@keyframes m-hair-run{0%{transform:rotate(4deg)}to{transform:rotate(9deg)}}@keyframes m-hair-dash{0%{transform:rotate(16deg)}to{transform:rotate(24deg)}}@keyframes m-hair-fall{0%{transform:scaleY(-.55)}to{transform:scaleY(-.7)}}@keyframes m-tail-run{0%{transform:rotate(4deg)}to{transform:rotate(16deg)}}@keyframes m-tail-dash{0%{transform:rotate(28deg)}to{transform:rotate(40deg)}}@keyframes m-speed{0%{opacity:0;transform:translate(8px)}30%{opacity:1}to{opacity:0;transform:translate(-14px)}}@media (prefers-reduced-motion:reduce){.m-breathe,.m-head-sway,.m-hair-back,.m-tail,.m-skirt,.m-talk,.m-anger,.m-speed path,.bubble,.heart{animation:none!important}}", lt = ":host{all:initial;--mm-ink:#1a1720;--mm-paper:#fffdf8;--mm-accent:#6f4f6b;--mm-font:ui-rounded, \"SF Pro Rounded\", \"Nunito\", \"Segoe UI\", system-ui, sans-serif;width:0;height:0;z-index:var(--mm-z,45);pointer-events:none;display:block;position:fixed;top:0;left:0}:host([static]){vertical-align:bottom;width:calc(var(--mm-scale,1) * 120px);height:calc(var(--mm-scale,1) * 176px);z-index:auto;display:inline-block;position:relative}.root{--s:1;pointer-events:none;will-change:transform;width:0;height:0;position:fixed;top:0;left:0}:host([static]) .root{position:absolute}.btn{pointer-events:auto;cursor:pointer;width:120px;height:170px;transform:scale(var(--s));transform-origin:50% 100%;-webkit-tap-highlight-color:transparent;touch-action:none;background:0 0;border:0;margin:0;padding:0;position:absolute;bottom:0;left:-60px}:host([static]) .btn{touch-action:auto}.btn:focus-visible{outline:3px solid var(--mm-accent);outline-offset:4px;border-radius:16px}.btn svg{display:block;overflow:visible}.hop{transform-origin:50% 100%}.flip{transform-origin:50%}.bubble{--tail:40px;left:0;bottom:calc(var(--s) * 146px + 16px);box-sizing:border-box;border:2.5px solid var(--mm-ink);background:var(--mm-paper);width:max-content;max-width:min(260px,100vw - 20px);box-shadow:4px 4px 0 0 var(--mm-ink);font:600 1rem/1.3 var(--mm-font);color:var(--mm-ink);text-align:left;pointer-events:auto;transform-origin:var(--tail) 100%;border-radius:16px;padding:.55rem .9rem .6rem;animation:.38s cubic-bezier(.34,1.56,.64,1) both bubble-pop;position:absolute}.bubble.is-intro{max-width:min(320px,100vw - 20px);padding:.75rem 1.1rem .5rem;font-size:1.2rem}.bubble .rest{visibility:hidden}.bubble[data-below=true]{transform-origin:var(--tail) 0;top:14px;bottom:auto}.bubble[data-below=true]:after{top:-9px;bottom:auto;transform:rotate(225deg)skew(10deg,10deg)}.bubble:after{content:\"\";bottom:-9px;left:calc(var(--tail) - 8px);background:var(--mm-paper);border-right:2.5px solid var(--mm-ink);border-bottom:2.5px solid var(--mm-ink);width:15px;height:15px;position:absolute;transform:rotate(45deg)skew(10deg,10deg)}.skip{font:700 .72rem/1 var(--mm-font);letter-spacing:.04em;color:#5e5866;cursor:pointer;background:0 0;border:0;margin:.2rem 0 0 auto;padding:.1rem 0;display:block}.skip:hover{color:var(--mm-accent)}@keyframes bubble-pop{0%{opacity:0;transform:scale(.5)rotate(-4deg)}to{opacity:1;transform:rotate(-1.2deg)}}.heart{left:calc(var(--dx) - 9px);bottom:calc(var(--s) * 120px);pointer-events:none;animation:1s ease-out forwards heart-float;position:absolute}@keyframes heart-float{0%{opacity:1;transform:translateY(0)scale(.4)}30%{transform:translateY(-20px)scale(1.15)}to{opacity:0;transform:translateY(-70px)scale(.9)rotate(12deg)}}", q = class {
	x;
	v = 0;
	constructor(e = 0) {
		this.x = e;
	}
	step(e, t, n, r = .75) {
		let i = 2 * Math.sqrt(n) * r;
		this.v += (n * (e - this.x) - i * this.v) * t, this.x += this.v * t;
	}
	snap(e) {
		this.x = e, this.v = 0;
	}
	resting(e) {
		return Math.abs(this.v) < .05 && Math.abs(e - this.x) < .05;
	}
}, ut = class {
	anchor;
	n;
	flare;
	drag;
	pts = [];
	prev = [];
	seg;
	constructor(e, t, n, r, i = {
		x: 0,
		y: 0
	}, a = .8) {
		this.anchor = e, this.n = n, this.flare = i, this.drag = a, this.seg = r / (n - 1);
		let o = Math.hypot(t.x, t.y);
		for (let r = 0; r < n; r++) {
			let n = {
				x: e.x + t.x / o * this.seg * r,
				y: e.y + t.y / o * this.seg * r
			};
			this.pts.push(n), this.prev.push({ ...n });
		}
	}
	step(e, t, n) {
		let { pts: r, prev: i } = this, a = 0;
		for (let a = 1; a < this.n; a++) {
			let o = r[a], s = i[a], c = (o.x - s.x) / e, l = (o.y - s.y) / e, u = t.x + this.flare.x + this.drag * (n.x - c), d = t.y + this.flare.y + this.drag * (n.y - l), f = o.x + (o.x - s.x) * .985 + u * e * e, p = o.y + (o.y - s.y) * .985 + d * e * e;
			s.x = o.x, s.y = o.y, o.x = f, o.y = p;
		}
		r[0].x = this.anchor.x, r[0].y = this.anchor.y;
		for (let e = 0; e < 8; e++) {
			for (let e = 1; e < this.n; e++) this.keep(e - 1, e, this.seg, 1);
			for (let e = 2; e < this.n; e++) this.keep(e - 2, e, this.seg * 1.96, .25);
		}
		for (let t = 1; t < this.n; t++) a = Math.max(a, (Math.abs(r[t].x - i[t].x) + Math.abs(r[t].y - i[t].y)) / e);
		return a;
	}
	keep(e, t, n, r) {
		let i = this.pts[e], a = this.pts[t], o = a.x - i.x, s = a.y - i.y, c = Math.hypot(o, s) || 1e-6;
		if (r < 1 && c > n) return;
		let l = (c - n) / c * r;
		e === 0 ? (a.x -= o * l, a.y -= s * l) : (i.x += o * l * .5, i.y += s * l * .5, a.x -= o * l * .5, a.y -= s * l * .5);
	}
	frame(e) {
		let t = Math.min(this.n - 1.001, Math.max(0, e * (this.n - 1))), n = Math.floor(t), r = t - n, i = this.pts[n], a = this.pts[n + 1], o = a.x - i.x, s = a.y - i.y, c = Math.hypot(o, s) || 1;
		return {
			x: i.x + o * r,
			y: i.y + s * r,
			tx: o / c,
			ty: s / c,
			nx: -s / c,
			ny: o / c
		};
	}
	normals() {
		return this.pts.map((e, t) => {
			let n = this.pts[Math.max(0, t - 1)], r = this.pts[Math.min(this.n - 1, t + 1)], i = r.x - n.x, a = r.y - n.y, o = Math.hypot(i, a) || 1;
			return {
				x: -a / o,
				y: i / o
			};
		});
	}
}, J = (e) => e.toFixed(1);
function Y(e) {
	if (e.length === 1) return `L${J(e[0].x)} ${J(e[0].y)}`;
	let t = "";
	for (let n = 0; n < e.length - 1; n++) {
		let r = e[n], i = e[n + 1];
		t += `Q${J(r.x)} ${J(r.y)} ${J((r.x + i.x) / 2)} ${J((r.y + i.y) / 2)}`;
	}
	let n = e[e.length - 1];
	return t + `L${J(n.x)} ${J(n.y)}`;
}
var dt = [
	5,
	5.6,
	6.4,
	7,
	7.6,
	8.2
], ft = [
	5,
	5.2,
	5.6,
	6.2,
	7,
	8
], X = {
	l: {
		anchor: {
			x: 45,
			y: 95
		},
		sign: 1,
		flare: {
			x: -55,
			y: 0
		}
	},
	r: {
		anchor: {
			x: 75,
			y: 95
		},
		sign: -1,
		flare: {
			x: 55,
			y: 0
		}
	}
}, pt = "M81.5 69.5C80.5 77 70.5 80 58.5 80.5C48.5 81 41.5 86 38.5 95.5", mt = "C51 98.5 57 95 64.5 94C75 93 83 88 85.5 79.5C86 76.5 84.5 73 81.5 69.5Z", ht = {
	x: 38.5,
	y: 95.5
}, gt = {
	x: 48,
	y: 104.5
}, _t = [
	6.5,
	5.4,
	4.2,
	2.8,
	.8
], vt = 620, yt = class {
	reduced;
	body = {
		lean: new q(),
		bob: new q(),
		swing: new q(),
		squash: new q(),
		splatY: new q()
	};
	head = new q();
	legs = {
		l: new q(),
		r: new q()
	};
	arms = {
		l: new q(),
		r: new q()
	};
	phase = 0;
	t = 0;
	acc = 0;
	panels = null;
	drape = null;
	widthOut;
	widthIn;
	panelBack = {
		l: !1,
		r: !1
	};
	el = {};
	settled = !1;
	constructor(e, t, n) {
		this.reduced = t;
		let r = n.panel?.width ?? 1;
		this.widthOut = dt.map((e) => e * r), this.widthIn = ft.map((e) => e * r), n.panel && (this.panels = {
			l: new ut(X.l.anchor, {
				x: -.06,
				y: 1
			}, 6, n.panel.length, X.l.flare),
			r: new ut(X.r.anchor, {
				x: .06,
				y: 1
			}, 6, n.panel.length, X.r.flare)
		}), n.drape && (this.drape = new ut({
			x: 43.3,
			y: 100
		}, {
			x: -.22,
			y: 1
		}, 5, 23, {
			x: -20,
			y: 0
		}, 1.1));
		let i = (t) => Array.from(e.querySelectorAll(t));
		for (let e of [
			"m-body",
			"m-head",
			"m-leg-l",
			"m-leg-r",
			"m-arm-l",
			"m-arm-r",
			"m-drape-fill",
			"m-shadow",
			"m-panel-l",
			"m-panel-r",
			"m-clip-abaya-l",
			"m-clip-abaya-r"
		]) this.el[e] = i(`.${e}`);
		for (let e = 0; e < 240; e++) this.stepCloth(1 / 120, {
			x: 0,
			y: vt
		}, {
			x: 0,
			y: 0
		});
		this.render();
	}
	land(e) {
		this.reduced || (this.body.squash.v -= Math.min(9, e / 260));
	}
	update(e, t) {
		this.t += e;
		let n = this.t, r = Math.max(.2, t.scale), i = Math.hypot(t.vx, t.vy), a = this.reduced ? 0 : Math.min(1, i / 380), o = t.pose;
		this.reduced || (this.phase += i / r * e * Math.PI * 2 / 44);
		let s = Math.sin(this.phase), c = 5 * a + (t.dashing ? 25 : 0), l = -Math.abs(s) * 2.6 * a, u = 26 * a + (t.dashing ? 14 : 0), d = s * u, f = -s * u, p = -s * 28 * a, m = s * 28 * a, h = t.dashing ? -8 : 0, g = 0, _ = 0;
		switch (t.dashing && (p = 64 + Math.sin(n * 40) * 4, m = 66 + Math.sin(n * 40 + 1) * 4), o) {
			case "wave":
				m = -126 + Math.sin(n * 15) * 14, h = -5;
				break;
			case "cheer":
				m = -128 + Math.sin(n * 20) * 10, p = 128 - Math.sin(n * 20) * 10, l = -Math.abs(Math.sin(n * 10)) * 2.5;
				break;
			case "held":
				g = Math.max(-32, Math.min(32, t.vx * t.dir / r * .035)) + Math.sin(n * 4) * 3, c = 0, l = 0, d = Math.sin(n * 26) * 20, f = -d, m = -128 + Math.sin(n * 30) * 14, p = 128 - Math.sin(n * 30 + 1) * 14;
				break;
			case "fall":
				c = 0, l = 0, d = 22 + Math.sin(n * 34) * 6, f = -22 - Math.sin(n * 34) * 6, m = -135 + Math.sin(n * 40) * 16, p = 135 - Math.sin(n * 40) * 16;
				break;
			case "splat":
				c = -90, _ = -24, d = 10, f = -6, p = 30, m = -20;
				break;
			case "stomp": c = Math.sin(n * 40) * 2.5, l = -Math.abs(Math.sin(n * 20)) * 1.5, p = 14, m = -14;
		}
		let v = Math.max(1, Math.ceil(e / (1 / 120))), y = e / v;
		for (let e = 0; e < v; e++) {
			if (this.reduced) {
				this.body.lean.snap(c), this.body.bob.snap(0), this.body.swing.snap(0), this.body.splatY.snap(_), this.head.snap(0), this.legs.l.snap(0), this.legs.r.snap(0), this.arms.l.snap(p), this.arms.r.snap(m), this.body.squash.snap(0);
				break;
			}
			this.body.lean.step(c, y, o === "splat" ? 90 : 160, .6), this.body.bob.step(l, y, 400, .8), this.body.swing.step(g, y, 28, .22), this.body.splatY.step(_, y, 120, .7), this.body.squash.step(0, y, 260, .28), this.head.step(h + this.body.lean.v * -.012, y, 140, .45), this.legs.l.step(d, y, 500, .7), this.legs.r.step(f, y, 500, .7), this.arms.l.step(p, y, 320, .55), this.arms.r.step(m, y, 320, .55);
		}
		let b = (this.body.lean.x + this.body.swing.x) * Math.PI / 180, x = (e, n) => {
			let i = e * t.dir / r, a = n / r, o = Math.cos(-b), s = Math.sin(-b);
			return {
				x: i * o - a * s,
				y: i * s + a * o
			};
		}, S = (e) => Math.max(-900, Math.min(900, e)) * .5, C = x(0, vt * r), w = x(S(t.ax), S(t.ay)), T = {
			x: C.x - w.x,
			y: C.y - w.y
		}, E = x(t.vx, t.vy), D = t.dashing ? 1.35 : 1, O = this.reduced ? {
			x: 0,
			y: 0
		} : {
			x: -E.x * D,
			y: -E.y * D
		};
		this.acc += e;
		let k = 0;
		for (; this.acc >= 1 / 120;) k = Math.max(k, this.stepCloth(1 / 120, T, O)), this.acc -= 1 / 120;
		return this.settled = (o === "idle" || o === "run") && i < 2 && k < 3 && this.body.lean.resting(c) && this.body.bob.resting(0) && this.body.squash.resting(0) && this.body.swing.resting(0) && this.head.resting(h) && this.arms.l.resting(p) && this.arms.r.resting(m) && this.legs.l.resting(d) && this.legs.r.resting(f), this.render(i), this.settled;
	}
	stepCloth(e, t, n) {
		let r = 0;
		return this.panels && (r = Math.max(this.panels.l.step(e, t, n), this.panels.r.step(e, t, n))), this.drape && (r = Math.max(r, this.drape.step(e, t, n))), r;
	}
	set(e, t, n) {
		for (let r of this.el[e] ?? []) r.setAttribute(t, n);
	}
	render(e = 0) {
		let t = this.body, n = t.squash.x * .06, r = 1 - n * .6, i = 1 + n;
		this.set("m-body", "transform", `translate(0 ${J(t.bob.x + t.splatY.x)}) rotate(${J(t.swing.x)} 60 28) rotate(${J(t.lean.x)} 60 160) translate(60 160) scale(${r.toFixed(3)} ${i.toFixed(3)}) translate(-60 -160)`), this.set("m-head", "transform", `rotate(${J(this.head.x)} 60 88)`), this.set("m-leg-l", "transform", `rotate(${J(this.legs.l.x)} 51 121)`), this.set("m-leg-r", "transform", `rotate(${J(this.legs.r.x)} 69 121)`), this.set("m-arm-l", "transform", `rotate(${J(this.arms.l.x)} 47 96)`), this.set("m-arm-r", "transform", `rotate(${J(this.arms.r.x)} 73 96)`), this.toggleLayer("m-arm-l", this.arms.l.x > 95), this.toggleLayer("m-arm-r", this.arms.r.x < -95);
		let a = 1 + Math.min(.5, e / 1600);
		if (this.set("m-shadow", "transform", `translate(60 164) scale(${a.toFixed(2)} 1) translate(-60 -164)`), this.panels) for (let e of ["l", "r"]) this.renderPanel(this.panels[e], e);
		this.drape && this.renderDrape(this.drape);
	}
	toggleLayer(e, t) {
		for (let n of this.el[e] ?? []) {
			let e = n.classList.contains("m-layer-front");
			n.style.display = e === t ? "" : "none";
		}
	}
	renderPanel(e, t) {
		let n = X[t], r = e.normals(), i = this.widthOut, a = this.widthIn, o = e.pts.map((e, t) => ({
			x: e.x + r[t].x * i[t] * n.sign,
			y: e.y + r[t].y * i[t] * n.sign
		})), s = e.pts.map((e, t) => ({
			x: e.x - r[t].x * a[t] * n.sign,
			y: e.y - r[t].y * a[t] * n.sign
		})), c = e.pts[e.n - 1], l = e.pts[e.n - 2], u = {
			x: c.x + (c.x - l.x) * .25,
			y: c.y + (c.y - l.y) * .25
		}, d = `M${J(s[0].x)} ${J(s[0].y)}` + Y(s.slice(1)) + `Q${J(u.x)} ${J(u.y)} ${J(o[e.n - 1].x)} ${J(o[e.n - 1].y)}` + Y(o.slice(0, -1).reverse()) + "Z", f = `M${J(s[1].x)} ${J(s[1].y)}` + Y(s.slice(2)), p = e.anchor.x - c.x, m = this.panelBack[t] ? p > 12 : p > 20;
		this.panelBack[t] = m, this.set(`m-clip-abaya-${t}`, "d", d);
		for (let r of this.el[`m-panel-${t}`] ?? []) {
			let t = r.classList.contains("m-layer-back");
			if (r.style.display = t === m ? "" : "none", t === m) {
				r.querySelector(".m-cloth-fill")?.setAttribute("d", d), r.querySelector(".m-cloth-line")?.setAttribute("d", d), r.querySelector(".m-cloth-trim")?.setAttribute("d", f);
				for (let t of Array.from(r.querySelectorAll(".m-petal"))) {
					let r = Number(t.dataset.s), o = Number(t.dataset.u), s = e.frame(r), c = i[Math.round(r * (e.n - 1))], l = a[Math.round(r * (e.n - 1))], u = o >= 0 ? o * c * n.sign : o * l * n.sign, d = s.x + s.nx * u, f = s.y + s.ny * u, p = Math.atan2(s.ty, s.tx) * 180 / Math.PI - 90 + Number(t.dataset.r);
					t.setAttribute("transform", `translate(${J(d)} ${J(f)}) rotate(${J(p)}) scale(${t.dataset.sc})`);
				}
			}
		}
	}
	renderDrape(e) {
		let t = e.normals(), n = [], r = [];
		for (let i = 1; i < e.n; i++) {
			let a = e.pts[i], o = _t[i];
			n.push({
				x: a.x + t[i].x * o,
				y: a.y + t[i].y * o
			}), r.push({
				x: a.x - t[i].x * o,
				y: a.y - t[i].y * o
			});
		}
		let i = e.pts[e.n - 1], a = pt + Y([
			ht,
			...n,
			i
		]) + Y([
			i,
			...r.reverse(),
			gt
		]) + mt;
		this.set("m-drape-fill", "d", a);
	}
}, bt = 170, xt = 64, Z = 146, St = 380, Ct = 980, wt = 1800, Tt = 1700, Et = 1900, Dt = 2600, Ot = 140, kt = "a, button, input, textarea, select, label, summary, [role='tab'], [role='button']", At = "h1, h2, h3, h4, h5, p, li, dt, dd, img, video, figure, pre, table, blockquote, [data-mm-avoid]", Q = (e, t, n) => Math.min(n, Math.max(t, e)), $ = (e, t) => Math.hypot(e.x - t.x, e.y - t.y), jt = 0, Mt = class extends HTMLElement {
	static observedAttributes = [
		"look",
		"name",
		"tagline",
		"lines",
		"ui-copy",
		"size",
		"static"
	];
	ui = null;
	lookEl = null;
	rig = null;
	look = x(null);
	lines = ot({
		name: "",
		tagline: "",
		click: [],
		covered: !1,
		hasHair: !1
	});
	uid = `mm${++jt}`;
	bubble = null;
	bubbleEl = null;
	typed = 0;
	walkPose = "idle";
	emotePose = null;
	emoteMood = null;
	pose = "idle";
	timers = /* @__PURE__ */ new Map();
	intervals = [];
	unbind = [];
	introStep = 0;
	clicks = [];
	hover = {
		el: null,
		until: 0
	};
	m = {
		mode: "wait",
		x: -200,
		y: 0,
		tx: -200,
		ty: 0,
		s: 1,
		targetS: 1,
		dir: 1,
		freezeUntil: 0,
		dashUntil: 0,
		runUntil: 0,
		pointer: null,
		pointerAt: 0,
		pointerSpeed: 0,
		pointerAngle: null,
		lastPick: 0,
		lastAnchor: null,
		scrollY: 0,
		scrollAt: 0,
		scrollSpeed: 0,
		reduced: !1,
		overHer: !1,
		holdUntil: 0,
		raf: 0,
		last: 0,
		walkPose: "idle",
		px: 0,
		py: 0,
		speed: 0,
		rvx: 0,
		rvy: 0,
		rax: 0,
		ray: 0,
		dashDir: 1,
		vx: 0,
		vy: 0,
		dropY: 0,
		press: null,
		dragged: !1
	};
	connectedCallback() {
		this.ui || this.build(), this.start();
	}
	disconnectedCallback() {
		this.stop();
	}
	attributeChangedCallback(e, t, n) {
		this.ui && this.isConnected && t !== n && (e === "static" ? (this.stop(), this.start()) : e === "look" ? (this.renderCharacter(), this.readLines()) : e === "size" ? this.applySize() : this.readLines());
	}
	get isStatic() {
		return this.hasAttribute("static");
	}
	get sizeMul() {
		let e = Number(this.getAttribute("size"));
		return Number.isFinite(e) && e > 0 ? Q(e, .3, 6) : 1;
	}
	smallScale() {
		return (window.innerWidth < 640 ? .7 : .9) * this.sizeMul;
	}
	build() {
		let e = this.attachShadow({ mode: "open" }), t = document.createElement("style");
		t.textContent = lt + ct;
		let n = document.createElement("div");
		n.className = "root", n.dataset.pose = "idle", n.dataset.mood = "happy", n.style.transform = "translate3d(-200px,0,0)";
		let r = document.createElement("button");
		r.type = "button", r.className = "btn";
		let i = document.createElement("div");
		i.className = "hop";
		let a = document.createElement("div");
		a.className = "flip", i.append(a), r.append(i), n.append(r), e.append(t, n), this.ui = {
			root: n,
			btn: r,
			hop: i,
			flip: a
		}, r.addEventListener("pointerenter", this.onEnterHer), r.addEventListener("pointerleave", this.onLeaveHer), r.addEventListener("pointerdown", this.onDownHer), r.addEventListener("pointermove", this.onDragHer), r.addEventListener("pointerup", this.onReleaseHer), r.addEventListener("pointercancel", this.onReleaseHer), r.addEventListener("click", this.onClickHer);
	}
	renderCharacter() {
		if (!this.ui) return;
		this.look = x(this.getAttribute("look"));
		let e = rt(this.look, this.uid), t = nt(this.look);
		for (let e in t) this.ui.root.style.setProperty(e, t[e]);
		this.ui.flip.innerHTML = e.svg;
		let n = this.ui.flip.querySelector("svg");
		this.lookEl = this.ui.flip.querySelector(".m-look"), this.rig = n ? new yt(n, this.m.reduced, e.cloth) : null, this.kick();
	}
	readLines() {
		let e = (this.getAttribute("name") ?? "").trim().slice(0, 40), t = this.hasAttribute("tagline") ? (this.getAttribute("tagline") ?? "").slice(0, 140) : it;
		this.lines = ot({
			name: e,
			tagline: t,
			click: st(this.getAttribute("lines")).map((e) => e.slice(0, 140)),
			covered: this.look.hijab !== "none" && this.look.hijab !== "turban",
			hasHair: this.look.hair !== "none" && this.look.hijab === "none"
		});
		let label = `${e || "Mini me"}. Click to say hi`;
		try {
			const copy = JSON.parse(this.getAttribute("ui-copy") || "{}");
			const strings = ["welcomeBack", "softLanding", "dizzy", "ouch", "scoot"];
			for (const key of strings) if (typeof copy[key] === "string" && copy[key]) this.lines[key] = copy[key];
			for (const key of ["intro", "pickup", "angry"]) {
				if (Array.isArray(copy[key]) && copy[key].length && copy[key].every(line => typeof line === "string" && line)) this.lines[key] = copy[key];
			}
			if (typeof copy.label === "string" && copy.label) label = copy.label;
		} catch { /* keep the widget defaults if localized copy is missing or invalid */ }
		this.ui?.btn.setAttribute("aria-label", label);
	}
	applySize() {
		let e = this.m;
		this.isStatic ? (e.s = e.targetS = this.sizeMul, this.style.setProperty("--mm-scale", String(this.sizeMul))) : (e.mode === "follow" || e.mode === "held" || e.mode === "falling") && (e.targetS = this.smallScale()), this.kick();
	}
	start() {
		let e = this.m;
		e.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches, this.renderCharacter(), this.readLines(), e.scrollY = window.scrollY;
		let t = (e, t, n, r) => {
			e.addEventListener(t, n, r), this.unbind.push(() => e.removeEventListener(t, n, r));
		};
		if (this.isStatic) {
			e.mode = "static", e.dir = 1, this.applySize(), t(window, "pointermove", (t) => {
				e.pointer = {
					x: t.clientX,
					y: t.clientY
				}, e.pointerAt = performance.now(), this.kick();
			}, { passive: !0 }), this.kick();
			return;
		}
		this.style.removeProperty("--mm-scale");
		let n = this.getAttribute("intro") ?? "once", r = `mini-me-intro:${this.getAttribute("name") ?? ""}`, i = n === "off";
		if (n === "once") try {
			i = sessionStorage.getItem(r) === "1";
		} catch {}
		this.later("start", 650, () => {
			let t = window.innerWidth, r = window.innerHeight - 6;
			if (e.y = e.ty = r, i) e.s = e.targetS = this.smallScale(), e.x = -120, e.tx = 90, e.ty = r - 4, e.mode = "follow", n !== "off" && this.later("welcome", 700, () => this.say(this.lines.welcomeBack, 2200));
			else {
				let n = Q(window.innerHeight * .36 / bt, .9, 1.7);
				e.s = e.targetS = n, e.x = -120 * n, e.tx = Math.round(t >= 1024 ? t * .56 : t / 2), e.mode = "intro-run";
			}
			this.kick();
		});
		let a = (t = !1) => {
			if (e.mode !== "follow" || e.reduced || !e.pointer) return;
			let n = performance.now();
			if (e.overHer || n < e.holdUntil) return;
			let r = Z * e.s, i = {
				x: e.x,
				y: e.y - r / 2
			}, a = 70 + r * .55;
			if (e.pointerSpeed < 600 && e.pointerAngle !== null && $(e.pointer, i) < a * 1.6) {
				let t = Math.atan2(i.y - e.pointer.y, i.x - e.pointer.x);
				if (Math.cos(t - e.pointerAngle) > .5) return;
			}
			!t && n - e.lastPick < 140 || !t && e.lastAnchor && $(e.pointer, e.lastAnchor) < 36 || (this.pickSpot(e.pointer), this.kick());
		};
		t(window, "pointermove", (t) => {
			if (t.pointerType !== "mouse") return;
			let n = performance.now(), r = {
				x: t.clientX,
				y: t.clientY
			};
			if (e.pointer) {
				let t = Math.max(8, n - e.pointerAt), i = $(r, e.pointer);
				if (e.pointerSpeed = e.pointerSpeed * .7 + i / t * 1e3 * .3, i > 2 && (e.pointerAngle = Math.atan2(r.y - e.pointer.y, r.x - e.pointer.x)), e.pointerSpeed > Tt && e.mode === "follow") {
					e.dashUntil = n + 650;
					let t = Math.cos(e.pointerAngle ?? 0);
					Math.abs(t) > .3 ? e.dashDir = t > 0 ? 1 : -1 : Math.abs(r.x - e.x) > 20 && (e.dashDir = r.x > e.x ? 1 : -1);
				}
			}
			e.pointer = r, e.pointerAt = n, a(), this.later("rest", 260, () => {
				e.pointerSpeed = 0, a(!0);
			}), this.kick();
		}, { passive: !0 }), t(window, "scroll", () => {
			let t = performance.now(), n = window.scrollY - e.scrollY, r = Math.max(8, t - e.scrollAt);
			e.scrollSpeed = e.scrollSpeed * .6 + Math.abs(n) / r * 1e3 * .4, e.scrollY = window.scrollY, e.scrollAt = t, e.mode === "follow" && (e.scrollSpeed > Et && (e.dashUntil = t + 700, e.dashDir = e.dir), this.later("rescroll", 180, () => {
				if (e.pointer) a(!0);
				else {
					let t = this.clampSpot(e.x, e.y);
					this.coverage(t.x, t.y) > .5 && this.pickSpot({
						x: t.x,
						y: t.y - Z * e.s * 1.2
					}, 1, !1);
				}
				this.kick();
			}), this.kick());
		}, { passive: !0 }), t(window, "pointerdown", (t) => {
			t.composedPath().includes(this) || e.mode === "follow" && (t.pointerType !== "mouse" && (e.pointer = {
				x: t.clientX,
				y: t.clientY
			}, e.pointerAngle = null, e.reduced || this.pickSpot(e.pointer, 1, !1)), this.hop(12), this.emote(null, "wow", 500));
		}, { passive: !0 }), t(document, "pointerover", (t) => {
			if (t.pointerType !== "mouse" || e.mode !== "follow") return;
			let n = t.target?.closest?.("[data-mm-say]") ?? null;
			if (n === this.hover.el) return;
			this.hover.el = n;
			let r = performance.now();
			if (!n || r < this.hover.until) return;
			let i = st(n.getAttribute("data-mm-say"));
			i.length && (this.hover.until = r + 3500, this.say(K(i), 2400), this.emote(null, Math.random() > .5 ? "wow" : "grin", 1200));
		}, { passive: !0 }), t(window, "keydown", (t) => {
			t.key === "Escape" && e.mode.startsWith("intro") && this.finishIntro();
		}), t(window, "resize", () => {
			if (e.mode !== "follow") return;
			e.targetS = this.smallScale();
			let t = this.clampSpot(e.tx, e.ty);
			e.tx = t.x, e.ty = t.y, this.kick();
		});
	}
	stop() {
		let e = this.m;
		cancelAnimationFrame(e.raf), e.raf = 0, this.timers.forEach(clearTimeout), this.timers.clear(), this.intervals.forEach(clearInterval), this.intervals = [], this.unbind.forEach((e) => e()), this.unbind = [], e.mode = "wait", e.x = e.tx = -200, e.dashUntil = e.runUntil = e.freezeUntil = e.holdUntil = 0, e.pointer = null, e.press = null, this.bubble = null, this.bubbleEl?.remove(), this.bubbleEl = null, this.emotePose = this.emoteMood = null, this.walkPose = e.walkPose = "idle", this.ui?.root.querySelectorAll(".heart").forEach((e) => e.remove()), this.ui && (this.ui.root.style.transform = "translate3d(-200px,0,0)");
	}
	later(e, t, n) {
		clearTimeout(this.timers.get(e)), this.timers.set(e, setTimeout(() => {
			this.timers.delete(e), n();
		}, t));
	}
	cancel(e) {
		clearTimeout(this.timers.get(e)), this.timers.delete(e);
	}
	navBottom() {
		let e = this.getAttribute("avoid") ?? "header", t = 0;
		try {
			let n = e ? document.querySelector(e) : null;
			if (n) {
				let e = n.getBoundingClientRect();
				e.top <= 1 && (t = Math.max(0, e.bottom));
			}
		} catch {}
		return t + 8;
	}
	clampSpot(e, t) {
		let n = this.m, r = xt * n.s, i = Z * n.s;
		return {
			x: Q(e, r / 2 + 8, window.innerWidth - r / 2 - 8),
			y: Q(t, this.navBottom() + i, window.innerHeight - 8)
		};
	}
	coverage(e, t) {
		let n = this.m, r = xt * n.s, i = Z * n.s, a = 0;
		for (let n of [
			e - r * .35,
			e,
			e + r * .35
		]) for (let e of [
			t - i * .82,
			t - i * .45,
			t - i * .1
		]) {
			let t = document.elementsFromPoint(n, e).find((e) => e !== this && !this.contains(e));
			t && (t.closest(kt) ? a += 3 : t.closest(At) && (a += 1));
		}
		return a / 9;
	}
	pickSpot(e, t = 1, n = !0) {
		let r = this.m, i = Z * r.s, a = (70 + i * .55) * t, o = {
			x: r.x,
			y: r.y
		}, s = (t, n) => {
			let s = {
				x: t.x,
				y: t.y - i / 2
			}, c = this.coverage(t.x, t.y) + $(t, o) * .0025;
			return $(s, e) < a * .7 && (c += 3), n !== null && (r.pointerAngle === null ? c += (1 - Math.cos(n - Math.PI / 4)) * .15 : c += (1 + Math.cos(n - r.pointerAngle)) * .5), c;
		}, c = {
			x: r.tx,
			y: r.ty
		}, l = Infinity;
		if (n) {
			let t = {
				x: r.tx,
				y: r.ty
			}, n = $({
				x: t.x,
				y: t.y - i / 2
			}, e);
			n > a * .75 && n < a * 1.3 && (l = s(t, null) - .35);
		}
		for (let t = 0; t < 12; t++) {
			let n = t * Math.PI / 6, r = this.clampSpot(e.x + Math.cos(n) * a, e.y + Math.sin(n) * a + i / 2), o = s(r, n);
			o < l && (l = o, c = r);
		}
		r.tx = c.x, r.ty = c.y, r.lastPick = performance.now(), r.lastAnchor = e;
	}
	tick = (e) => {
		let t = this.m, n = this.ui;
		if (!n) return;
		let r = n.root, i = Math.min(.05, (e - (t.last || e)) / 1e3);
		t.last = e;
		let a = !1;
		Math.abs(t.targetS - t.s) > .002 ? (t.s += (t.targetS - t.s) * Math.min(1, i * 7), a = !0) : t.s = t.targetS, r.style.setProperty("--s", t.s.toFixed(4));
		let o = t.mode === "static", s = e < t.dashUntil && !t.reduced, c = s && (t.mode === "follow" || o) ? "dash" : "idle", l = 0;
		if (o) t.x = this.clientWidth / 2, t.y = this.clientHeight - 3 * t.s, t.speed = 0, s ? (l = Ct, a = !0) : e < t.runUntil && !t.reduced && (c = "run", l = St, a = !0);
		else {
			let n = t.mode === "intro-run" || t.mode === "follow", r = t.tx - t.x, o = t.ty - t.y, l = Math.hypot(r, o), u = !1;
			if (t.mode === "held" || t.mode === "falling") {
				if (t.speed = 0, t.mode === "falling") {
					t.vy += Dt * i, t.vx *= Math.max(0, 1 - 1.2 * i), t.x += t.vx * i, t.y += t.vy * i;
					let e = xt * t.s / 2;
					t.x < e ? (t.x = e, t.vx = Math.abs(t.vx) * .5) : t.x > window.innerWidth - e && (t.x = window.innerWidth - e, t.vx = -Math.abs(t.vx) * .5), Math.abs(t.vx) > 40 && (t.dir = t.vx > 0 ? 1 : -1);
					let n = window.innerHeight - 8;
					t.y >= n && (t.y = n, this.land());
				}
				c = t.mode === "held" ? "held" : t.mode === "falling" ? "fall" : c, a = !0;
			} else if (n && e >= t.freezeUntil && l > (t.mode === "intro-run" ? 1 : 5)) {
				if (t.reduced) t.x = t.tx, t.y = t.ty;
				else {
					let e = Math.min(s ? Ct : St, Math.sqrt(2 * wt * l));
					t.speed += Q(e - t.speed, -3600 * i, wt * i);
					let n = Math.min(l, t.speed * i);
					t.x += r / l * n, t.y += o / l * n, u = !0, Math.abs(r) > 2 && (t.dir = r > 0 ? 1 : -1), c = s ? "dash" : "run";
				}
				a = !0;
			} else t.mode === "intro-run" ? (t.speed = 0, t.mode = "intro-talk", this.showIntroLine(0)) : s ? t.dir = t.dashDir : t.pointer && t.mode === "follow" && Math.abs(t.pointer.x - t.x) > 24 && (t.dir = t.pointer.x > t.x ? 1 : -1);
			u || (t.speed = 0), s && (a = !0);
		}
		r.style.transform = `translate3d(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px,0)`, n.flip.style.transform = `scaleX(${t.dir})`, c !== t.walkPose && (t.walkPose = c, this.walkPose = c, this.refresh());
		let u = this.rig;
		if (u && i > 0) {
			let e = (e) => Q(e, -3e3, 3e3), n = o ? l * t.dir : e((t.x - t.px) / i), r = o ? 0 : e((t.y - t.py) / i), c = Math.min(1, i * 25);
			t.rax += ((n - t.rvx) / i - t.rax) * c, t.ray += ((r - t.rvy) / i - t.ray) * c, t.rvx += (n - t.rvx) * c, t.rvy += (r - t.rvy) * c, u.update(i, {
				vx: t.rvx,
				vy: t.rvy,
				ax: t.rax,
				ay: t.ray,
				dir: t.dir,
				scale: t.s,
				pose: this.pose,
				dashing: s && (t.mode === "follow" || o)
			}) || (a = !0);
		}
		t.px = t.x, t.py = t.y;
		let d = o ? this.getBoundingClientRect() : {
			left: 0,
			top: 0
		};
		if (t.pointer && this.lookEl) {
			let n = (t.pointer.x - (d.left + t.x)) * t.dir, r = t.pointer.y - (d.top + t.y - 113 * t.s), i = Math.hypot(n, r) || 1, o = Math.min(1, i / 160);
			this.lookEl.setAttribute("transform", `translate(${(n / i * 1.9 * o).toFixed(2)} ${(r / i * 1.5 * o).toFixed(2)})`), e - t.pointerAt < 400 && (a = !0);
		}
		let f = this.bubbleEl;
		if (f) {
			let e = document.documentElement.clientWidth || window.innerWidth, n = f.offsetWidth, r = d.left + t.x, i = Q(r - 46, 10, Math.max(10, e - n - 10));
			f.style.left = `${(i - r).toFixed(1)}px`, f.style.setProperty("--tail", `${Q(r - i, 20, Math.max(20, n - 20)).toFixed(1)}px`);
			let s = o ? 8 : this.navBottom(), c = d.top + t.y - Z * t.s - 16 - f.offsetHeight < s;
			f.dataset.below !== String(c) && (f.dataset.below = String(c)), a = !0;
		}
		t.raf = a && this.isConnected ? requestAnimationFrame(this.tick) : 0;
	};
	kick() {
		let e = this.m;
		!e.raf && this.isConnected && (e.last = 0, e.raf = requestAnimationFrame(this.tick));
	}
	refresh() {
		let e = this.ui;
		if (!e) return;
		let t = this.emotePose ?? this.walkPose, n = this.bubble !== null && this.typed < this.bubble.text.length, r = this.emoteMood ?? (t === "dash" ? "grin" : n ? "talk" : "happy");
		t !== this.pose && (this.pose = t, this.kick()), e.root.dataset.pose !== t && (e.root.dataset.pose = t), e.root.dataset.mood !== r && (e.root.dataset.mood = r);
	}
	say(e, t, n = !1) {
		let r = this.ui;
		if (!r) return;
		this.intervals.forEach(clearInterval), this.intervals = [], this.bubbleEl?.remove(), this.bubble = {
			text: e,
			intro: n
		};
		let i = document.createElement("div");
		i.className = `bubble${n ? " is-intro" : ""}`, i.setAttribute("aria-hidden", "true");
		let a = document.createElement("span"), o = document.createElement("span");
		if (o.className = "rest", i.append(a, o), n) {
			let e = document.createElement("button");
			e.type = "button", e.className = "skip", e.textContent = "skip ›", e.addEventListener("click", () => this.finishIntro()), i.append(e);
		}
		r.root.prepend(i), this.bubbleEl = i;
		let s = (t) => {
			this.typed = t, a.textContent = e.slice(0, t), o.textContent = e.slice(t);
		};
		if (this.m.reduced) s(e.length);
		else {
			s(0);
			let t = 0, n = setInterval(() => {
				t++, s(t), t >= e.length && (clearInterval(n), this.refresh());
			}, 30);
			this.intervals.push(n);
		}
		this.refresh(), t ? this.later("bubble", t, () => this.hideBubble()) : this.cancel("bubble"), this.kick();
	}
	hideBubble() {
		this.intervals.forEach(clearInterval), this.intervals = [], this.bubble = null, this.bubbleEl?.remove(), this.bubbleEl = null, this.refresh();
	}
	emote(e, t, n) {
		e && (this.emotePose = e, this.m.freezeUntil = performance.now() + n, this.later("pose", n, () => {
			this.emotePose = null, this.refresh();
		})), t && (this.emoteMood = t, this.later("mood", n, () => {
			this.emoteMood = null, this.refresh();
		})), this.refresh(), this.kick();
	}
	play(e) {
		let t = performance.now();
		switch (e) {
			case "wave":
				this.emote("wave", "grin", 1800);
				break;
			case "cheer":
				this.emote("cheer", "giggle", 1400), this.hop(24);
				break;
			case "run":
				this.m.runUntil = t + 1600, this.m.dashUntil = 0;
				break;
			case "dash":
				this.m.dashUntil = t + 1400, this.m.runUntil = 0;
				break;
			case "giggle":
				this.emote(null, "giggle", 1200), this.burstHearts();
				break;
			case "dizzy":
				this.hop(0, !0), this.emote("idle", "dizzy", 2e3), this.say(this.lines.dizzy, 2e3);
				break;
			case "angry":
				this.emote("stomp", "angry", 2400), this.say(K(this.lines.angry), 2400), this.hop(8), this.later("stomp2", 330, () => this.hop(8)), this.later("stomp3", 660, () => this.hop(8));
				break;
			case "talk": this.say(K(this.lines.click), 2600);
		}
		this.kick();
	}
	hop(e, t = !1) {
		let n = this.ui?.hop;
		if (this.m.reduced || !n) return;
		let r = t ? [
			{ transform: "rotate(0)" },
			{ transform: "translateY(-10px) rotate(360deg)" },
			{ transform: "rotate(720deg)" }
		] : [
			{ transform: "none" },
			{
				transform: "scale(1.08, 0.9)",
				offset: .15
			},
			{
				transform: `translateY(-${e}px) scale(0.95, 1.07)`,
				offset: .45
			},
			{
				transform: "scale(1.06, 0.94)",
				offset: .8
			},
			{ transform: "none" }
		];
		n.animate(r, {
			duration: t ? 900 : 620,
			easing: "ease-out"
		});
	}
	burstHearts() {
		let e = this.ui?.root;
		if (e) for (let t = 0; t < 3; t++) {
			let n = document.createElement("span");
			n.className = "heart", n.setAttribute("aria-hidden", "true"), n.style.setProperty("--dx", `${(t - 1) * 22 + Math.random() * 10 - 5}px`), n.innerHTML = "<svg viewBox=\"0 0 24 22\" width=\"18\" height=\"17\"><path d=\"M12 21 C 5 15 1 11.5 1 7 A 5.5 5.5 0 0 1 12 4.5 A 5.5 5.5 0 0 1 23 7 C 23 11.5 19 15 12 21 Z\" fill=\"#d97f90\" stroke=\"#1a1720\" stroke-width=\"2\" stroke-linejoin=\"round\"/></svg>", e.append(n), setTimeout(() => n.remove(), 1100);
		}
	}
	finishIntro() {
		let e = this.m;
		if (e.mode.startsWith("intro")) {
			for (let e of [...this.timers.keys()]) e.startsWith("intro") && this.cancel(e);
			try {
				sessionStorage.setItem(`mini-me-intro:${this.getAttribute("name") ?? ""}`, "1");
			} catch {}
			this.hideBubble(), this.emotePose = null, e.mode = "follow", e.targetS = this.smallScale(), e.tx = e.x, e.ty = e.y, this.emote(null, "giggle", 900), this.later("settle", 700, () => {
				if (e.pointer && !e.reduced) this.pickSpot(e.pointer, 1, !1);
				else {
					let t = this.clampSpot(e.x, e.y);
					e.tx = t.x, e.ty = t.y;
				}
				this.kick();
			}), this.kick();
		}
	}
	showIntroLine(e) {
		let t = this.lines.intro;
		if (e >= t.length) return this.finishIntro();
		this.introStep = e;
		let n = t[e];
		this.say(n, void 0, !0), e === 0 && this.emote("wave", null, 1800), e === t.length - 1 && this.emote("cheer", null, 1400), this.later("intro-next", 1100 + n.length * 45, () => this.showIntroLine(e + 1));
	}
	land() {
		let e = this.m, t = e.y - e.dropY;
		this.rig?.land(e.vy), e.mode = "follow", e.tx = e.x, e.ty = e.y, e.vx = e.vy = 0, this.emoteMood = null, this.ui?.hop.animate([
			{ transform: "scale(1.25, 0.7)" },
			{
				transform: "scale(0.95, 1.05)",
				offset: .5
			},
			{ transform: "none" }
		], {
			duration: 380,
			easing: "ease-out"
		}), t > Ot ? (e.holdUntil = performance.now() + 4200, this.emote("splat", "dizzy", 1100), this.say(this.lines.ouch, 1e3), this.later("angry", 1100, () => {
			this.emote("stomp", "angry", 2800), this.say(K(this.lines.angry), 2800), this.hop(8), this.later("stomp2", 330, () => this.hop(8)), this.later("stomp3", 660, () => this.hop(8));
		})) : (e.holdUntil = performance.now() + 1200, this.emote("cheer", "giggle", 900), this.say(this.lines.softLanding, 1800)), this.refresh(), this.kick();
	}
	onDownHer = (e) => {
		let t = this.m;
		t.dragged = !1, t.mode === "follow" && (t.press = {
			x: e.clientX,
			y: e.clientY,
			id: e.pointerId,
			t: performance.now()
		}, this.ui?.btn.setPointerCapture(e.pointerId));
	};
	onDragHer = (e) => {
		let t = this.m;
		if (!t.press || e.pointerId !== t.press.id) return;
		let n = performance.now();
		if (t.mode !== "held") {
			if (Math.hypot(e.clientX - t.press.x, e.clientY - t.press.y) < 6) return;
			t.mode = "held", t.dragged = !0, t.overHer = !1, this.cancel("scoot"), this.cancel("mood"), this.cancel("pose"), this.emotePose = null, this.emoteMood = "wow", this.say(K(this.lines.pickup), 1800);
		}
		let r = e.clientX, i = e.clientY + Z * t.s * .92, a = Math.max(8, n - t.press.t);
		t.vx = t.vx * .5 + (r - t.x) / a * 1e3 * .5, t.vy = t.vy * .5 + (i - t.y) / a * 1e3 * .5, t.x = r, t.y = i, t.press.t = n, this.kick();
	};
	onReleaseHer = () => {
		let e = this.m, t = e.press?.t ?? 0;
		e.press = null, e.mode === "held" && (performance.now() - t > 90 && (e.vx = e.vy = 0), e.dropY = e.y, e.vx = Q(e.vx, -1400, 1400), e.vy = Q(e.vy, -900, 600), e.mode = "falling", e.reduced && (e.y = window.innerHeight - 8, this.land()), this.kick());
	};
	scootLater(e = 1600) {
		this.later("scoot", e, () => {
			let e = this.m;
			if (e.overHer && e.mode === "follow" && e.pointer) {
				if (performance.now() < e.holdUntil) return this.scootLater(e.holdUntil - performance.now() + 600);
				e.overHer = !1, this.pickSpot(e.pointer, 1.5, !1), e.holdUntil = performance.now() + 2500, this.say(this.lines.scoot, 1800), this.emote(null, "wow", 900), this.kick();
			}
		});
	}
	onEnterHer = (e) => {
		let t = this.m;
		e.pointerType === "mouse" && t.mode === "follow" && (t.overHer = !0, t.tx = t.x, t.ty = t.y, this.scootLater());
	};
	onLeaveHer = () => {
		this.m.overHer = !1, this.cancel("scoot");
	};
	onClickHer = () => {
		let e = this.m;
		if (e.dragged) {
			e.dragged = !1;
			return;
		}
		if (e.mode === "intro-talk") return this.showIntroLine(this.introStep + 1);
		if (e.mode !== "follow" && e.mode !== "static") return;
		e.overHer && this.scootLater(3200);
		let t = performance.now();
		if (this.clicks = [...this.clicks.filter((e) => t - e < 2200), t], this.clicks.length >= 5) {
			this.clicks = [], this.hop(0, !0), this.emote("idle", "dizzy", 2e3), this.say(this.lines.dizzy, 2e3);
			return;
		}
		this.hop(30), this.burstHearts(), this.emote("cheer", "giggle", 900), this.say(K(this.lines.click), 2400);
	};
}, Nt = "mini-me";
function Pt(e = Nt) {
	typeof window < "u" && !customElements.get(e) && customElements.define(e, Mt);
}
//#endregion
//#region src/lib.ts
Pt();
//#endregion
export { Mt as MiniMeElement, rt as composeSvg, x as decodeLook, Pt as define, b as encodeLook, nt as lookVars };
