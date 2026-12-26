// ÜRETİLMİŞ DOSYA — elle düzenlemeyin.
// Kaynak: design/tokens/ritim.tokens.json (Ritim 1.0.0, 2026-12-25)
// Yeniden üretmek için: npm run theme -w @tempo/mobile

/** Anlamsal renk rolleri; tema başına aynı anahtarlar. */
export const colors = {
  "light": {
    "bg": {
      "canvas": "#F4F2F6",
      "surface": "#FFFFFF",
      "surfaceMuted": "#E9E4EC",
      "hero": "#2A1733",
      "accent": "#2A1733",
      "selected": "#2A1733",
      "highlight": "#DCEFF9",
      "dangerSoft": "#FFE2DC",
      "warningSoft": "#FFEFC6",
      "successSoft": "#D9F0E3",
      "disabled": "#E9E4EC",
      "nav": "#FFFFFF",
      "navActive": "#E9E4EC"
    },
    "pace": {
      "calm": "#A9DAF3",
      "fast": "#FFCF5C",
      "over": "#FF9484",
      "ink": "#2A1733",
      "inkMuted": "#4A3355",
      "fill": "#FFFFFF"
    },
    "text": {
      "primary": "#2A1733",
      "secondary": "#665870",
      "onHero": "#FBF8FC",
      "onHeroMuted": "#CDBBD6",
      "onAccent": "#FFFFFF",
      "onSelected": "#FFFFFF",
      "onHighlight": "#173B4E",
      "link": "#6B2C86",
      "danger": "#B3301F",
      "warning": "#7A5600",
      "success": "#14684A",
      "onDangerSoft": "#7C1F12",
      "onWarningSoft": "#5C4200",
      "onSuccessSoft": "#0F4A34",
      "disabled": "#74687C",
      "onNav": "#2A1733",
      "onNavMuted": "#665870"
    },
    "border": {
      "divider": "#E3DDE7",
      "control": "#857790",
      "focus": "#6B2C86",
      "focusOnHero": "#FFCF5C"
    },
    "chart": {
      "actual": "#2A1733",
      "plan": "#1F8FC2",
      "pace": "#7A3E93",
      "grid": "#E3DDE7",
      "barFill": "#7A3E93",
      "barTrack": "#E9E4EC",
      "fixed": "#7A3E93",
      "variable": "#C98500",
      "discretionary": "#1F8FC2",
      "goal": "#1F8FC2",
      "owed": "#1F8FC2",
      "owes": "#D9503F"
    },
    "calendar": {
      "cash": "#A9DAF3",
      "cashNext": "#D5CCDB",
      "selected": "#2A1733",
      "today": "#6B2C86"
    },
    "marker": {
      "bill": "#B3301F",
      "savings": "#1B6E96",
      "payday": "#14684A",
      "receivable": "#665870"
    }
  },
  "dark": {
    "bg": {
      "canvas": "#1A0F20",
      "surface": "#271930",
      "surfaceMuted": "#38274A",
      "hero": "#3B2449",
      "accent": "#F5F0F7",
      "selected": "#F5F0F7",
      "highlight": "#21384A",
      "dangerSoft": "#4F211F",
      "warningSoft": "#45350F",
      "successSoft": "#17402F",
      "disabled": "#38274A",
      "nav": "#271930",
      "navActive": "#38274A"
    },
    "pace": {
      "calm": "#A9DAF3",
      "fast": "#FFCF5C",
      "over": "#FF9484",
      "ink": "#2A1733",
      "inkMuted": "#4A3355",
      "fill": "#FFFFFF"
    },
    "text": {
      "primary": "#F5F0F7",
      "secondary": "#B9ABC1",
      "onHero": "#F5F0F7",
      "onHeroMuted": "#CDBBD6",
      "onAccent": "#2A1733",
      "onSelected": "#2A1733",
      "onHighlight": "#CFE9F7",
      "link": "#D5A9EA",
      "danger": "#FF9C8D",
      "warning": "#FFCF5C",
      "success": "#7FD6AC",
      "onDangerSoft": "#FFD5CD",
      "onWarningSoft": "#FFE4A6",
      "onSuccessSoft": "#C3ECD6",
      "disabled": "#A090AA",
      "onNav": "#F5F0F7",
      "onNavMuted": "#B9ABC1"
    },
    "border": {
      "divider": "#3A2945",
      "control": "#8C7A98",
      "focus": "#FFCF5C",
      "focusOnHero": "#FFCF5C"
    },
    "chart": {
      "actual": "#F5F0F7",
      "plan": "#5FB4E0",
      "pace": "#A86FC4",
      "grid": "#3A2945",
      "barFill": "#A86FC4",
      "barTrack": "#3E2D4A",
      "fixed": "#A86FC4",
      "variable": "#C48A1C",
      "discretionary": "#3E9BCB",
      "goal": "#5FB4E0",
      "owed": "#5FB4E0",
      "owes": "#F0806F"
    },
    "calendar": {
      "cash": "#2F5268",
      "cashNext": "#4A3857",
      "selected": "#F5F0F7",
      "today": "#FFCF5C"
    },
    "marker": {
      "bill": "#FF9C8D",
      "savings": "#5FB4E0",
      "payday": "#7FD6AC",
      "receivable": "#B9ABC1"
    }
  }
} as const;

/** Alt sayfa ve diyalog arkası. */
export const overlays = {
  "light": {
    "scrim": "rgba(42, 23, 51, 0.44)"
  },
  "dark": {
    "scrim": "rgba(0, 0, 0, 0.60)"
  }
} as const;

/** Yazı rolleri. fontFamily, yüklenen yazı yüzünün adıdır. */
export const typography = {
  "wordmark": {
    "fontFamily": "BarlowCondensed_700Bold",
    "fontSize": 116,
    "lineHeight": 120,
    "letterSpacing": -2
  },
  "hero": {
    "fontFamily": "BarlowCondensed_700Bold",
    "fontSize": 88,
    "lineHeight": 88,
    "letterSpacing": -1
  },
  "display": {
    "fontFamily": "BarlowCondensed_700Bold",
    "fontSize": 52,
    "lineHeight": 56,
    "letterSpacing": -0.5
  },
  "title": {
    "fontFamily": "BarlowCondensed_700Bold",
    "fontSize": 30,
    "lineHeight": 34,
    "letterSpacing": -0.2
  },
  "state": {
    "fontFamily": "BarlowCondensed_600SemiBold",
    "fontSize": 24,
    "lineHeight": 28,
    "letterSpacing": 0
  },
  "heading": {
    "fontFamily": "BarlowCondensed_600SemiBold",
    "fontSize": 22,
    "lineHeight": 26,
    "letterSpacing": 0
  },
  "amount": {
    "fontFamily": "BarlowCondensed_600SemiBold",
    "fontSize": 20,
    "lineHeight": 24,
    "letterSpacing": 0
  },
  "body": {
    "fontFamily": "Barlow_400Regular",
    "fontSize": 16,
    "lineHeight": 22,
    "letterSpacing": 0
  },
  "bodyStrong": {
    "fontFamily": "Barlow_600SemiBold",
    "fontSize": 16,
    "lineHeight": 22,
    "letterSpacing": 0
  },
  "label": {
    "fontFamily": "Barlow_500Medium",
    "fontSize": 15,
    "lineHeight": 20,
    "letterSpacing": 0
  },
  "caption": {
    "fontFamily": "Barlow_500Medium",
    "fontSize": 13,
    "lineHeight": 17,
    "letterSpacing": 0
  }
} as const;

/** Açılış ekranı kapanmadan yüklenmesi gereken yazı yüzleri. */
export const fontFaces = [
  "BarlowCondensed_600SemiBold",
  "BarlowCondensed_700Bold",
  "Barlow_400Regular",
  "Barlow_500Medium",
  "Barlow_600SemiBold"
] as const;

/** Sistem yazı ölçeği sınırları. */
export const textScaling = {
  "min": 0.85,
  "max": 2
} as const;

/** Boşluk ölçeği (pt). */
export const space = {
  "0": 0,
  "1": 2,
  "2": 4,
  "3": 8,
  "4": 12,
  "5": 16,
  "6": 20,
  "7": 24,
  "8": 32,
  "9": 40,
  "10": 48,
  "screenX": 20
} as const;

/** Köşe yarıçapları; öğe türüne göre değişir. */
export const radius = {
  "marker": 3,
  "chip": 8,
  "control": 12,
  "key": 14,
  "card": 20,
  "hero": 28,
  "sheet": 28,
  "pill": 999
} as const;

/** Kenar kalınlıkları (pt). */
export const borderWidth = {
  "hairline": 1,
  "control": 1.5,
  "focus": 2,
  "selected": 2
} as const;

/** Hareket süreleri (ms). */
export const duration = {
  "instant": 0,
  "quick": 120,
  "standard": 220,
  "beat": 420
} as const;

/** cubic-bezier katsayıları. */
export const easing = {
  "standard": [
    0.2,
    0,
    0,
    1
  ]
} as const;

/** Yerleşim ölçüleri. */
export const layout = {
  "referenceScreen": {
    "width": 390,
    "height": 844
  },
  "tabBar": {
    "height": 60,
    "plusWidth": 60,
    "plusHeight": 48
  },
  "scrollBottomInset": 24
} as const;

/** En küçük dokunma hedefi (pt / dp). */
export const minTarget = {
  "ios": 44,
  "android": 48
} as const;
