// ÜRETİLMİŞ DOSYA — elle düzenlemeyin.
// Kaynak: design/tokens/gelgit.tokens.json (Gelgit 1.0.0, 2026-12-04)
// Yeniden üretmek için: npm run theme -w @tempo/mobile

/** Anlamsal renk rolleri; tema başına aynı anahtarlar. */
export const colors = {
  "light": {
    "bg": {
      "canvas": "#F2E8D8",
      "surface": "#FBF7F0",
      "surfaceMuted": "#E9DFCF",
      "hero": "#0E4F4C",
      "accent": "#F29B6B",
      "selected": "#24705F",
      "highlight": "#F9D9C6",
      "dangerSoft": "#F6D5CF",
      "warningSoft": "#F6E7BF",
      "successSoft": "#D3EAE3",
      "disabled": "#E9DFCF",
      "nav": "#0E4F4C",
      "navActive": "#2F6663"
    },
    "text": {
      "primary": "#143533",
      "secondary": "#56645F",
      "onHero": "#FBF7F0",
      "onHeroMuted": "#CFE3DE",
      "onAccent": "#0B3D3B",
      "onSelected": "#FBF7F0",
      "onHighlight": "#5E2A12",
      "link": "#0E4F4C",
      "danger": "#A44A24",
      "warning": "#7D5D00",
      "success": "#1F6B5E",
      "onDangerSoft": "#7A2416",
      "onWarningSoft": "#5E4600",
      "onSuccessSoft": "#174F45",
      "disabled": "#6B7570",
      "onNav": "#FBF7F0",
      "onNavMuted": "#CFE3DE"
    },
    "border": {
      "divider": "#E2D6C3",
      "control": "#7C8A84",
      "focus": "#0E4F4C",
      "focusOnHero": "#F5A97F"
    },
    "chart": {
      "flow": "#6CC3B5",
      "plan": "#FBF7F0",
      "pace": "#F5A97F",
      "negative": "#FFC7A6",
      "barFill": "#C2602F",
      "barTrack": "#E9DFCF",
      "goalWater": "#2E8577",
      "goalVessel": "#0E4F4C"
    },
    "calendar": {
      "waterCycle": "#A9D8CE",
      "waterNext": "#CFE6E0",
      "selected": "#24705F",
      "today": "#0E4F4C"
    },
    "marker": {
      "bill": "#8E3B1A",
      "savings": "#0E4F4C",
      "payday": "#1F6B5E",
      "receivable": "#56645F"
    }
  },
  "dark": {
    "bg": {
      "canvas": "#0B2624",
      "surface": "#12332F",
      "surfaceMuted": "#1C403B",
      "hero": "#174B45",
      "accent": "#F5A97F",
      "selected": "#6CC3B5",
      "highlight": "#4A2A1C",
      "dangerSoft": "#4A2419",
      "warningSoft": "#3D2E12",
      "successSoft": "#163F38",
      "disabled": "#1C403B",
      "nav": "#174B45",
      "navActive": "#36625B"
    },
    "text": {
      "primary": "#F3EEE4",
      "secondary": "#A9B8B3",
      "onHero": "#F3EEE4",
      "onHeroMuted": "#C9DAD5",
      "onAccent": "#0B2624",
      "onSelected": "#0B2624",
      "onHighlight": "#F7D3C4",
      "link": "#6CC3B5",
      "danger": "#FF9B85",
      "warning": "#E8C27A",
      "success": "#86D6C7",
      "onDangerSoft": "#F7D3C4",
      "onWarningSoft": "#F3DDB4",
      "onSuccessSoft": "#CDEDE6",
      "disabled": "#8FA39E",
      "onNav": "#F3EEE4",
      "onNavMuted": "#C9DAD5"
    },
    "border": {
      "divider": "#24453F",
      "control": "#6E8A84",
      "focus": "#F5A97F",
      "focusOnHero": "#F5A97F"
    },
    "chart": {
      "flow": "#6CC3B5",
      "plan": "#F3EEE4",
      "pace": "#F5A97F",
      "negative": "#FFB896",
      "barFill": "#E08A5A",
      "barTrack": "#24453F",
      "goalWater": "#6CC3B5",
      "goalVessel": "#A9B8B3"
    },
    "calendar": {
      "waterCycle": "#1F5F56",
      "waterNext": "#183F3A",
      "selected": "#6CC3B5",
      "today": "#F5A97F"
    },
    "marker": {
      "bill": "#F5A97F",
      "savings": "#F3EEE4",
      "payday": "#86D6C7",
      "receivable": "#A9B8B3"
    }
  }
} as const;

/** Alt sayfa ve diyalog arkası. */
export const overlays = {
  "light": {
    "scrim": "rgba(20, 53, 51, 0.40)"
  },
  "dark": {
    "scrim": "rgba(0, 0, 0, 0.55)"
  }
} as const;

/** Yazı rolleri. fontFamily, yüklenen yazı yüzünün adıdır. */
export const typography = {
  "display": {
    "fontFamily": "Nunito_800ExtraBold",
    "fontSize": 40,
    "lineHeight": 44,
    "letterSpacing": -0.5
  },
  "title": {
    "fontFamily": "Nunito_800ExtraBold",
    "fontSize": 24,
    "lineHeight": 30,
    "letterSpacing": -0.2
  },
  "heading": {
    "fontFamily": "Nunito_700Bold",
    "fontSize": 18,
    "lineHeight": 24,
    "letterSpacing": 0
  },
  "amount": {
    "fontFamily": "Nunito_700Bold",
    "fontSize": 16,
    "lineHeight": 22,
    "letterSpacing": 0
  },
  "body": {
    "fontFamily": "Onest_400Regular",
    "fontSize": 16,
    "lineHeight": 22,
    "letterSpacing": 0
  },
  "bodyStrong": {
    "fontFamily": "Onest_600SemiBold",
    "fontSize": 16,
    "lineHeight": 22,
    "letterSpacing": 0
  },
  "label": {
    "fontFamily": "Onest_500Medium",
    "fontSize": 14,
    "lineHeight": 18,
    "letterSpacing": 0
  },
  "caption": {
    "fontFamily": "Onest_500Medium",
    "fontSize": 12,
    "lineHeight": 16,
    "letterSpacing": 0.1
  }
} as const;

/** Açılış ekranı kapanmadan yüklenmesi gereken yazı yüzleri. */
export const fontFaces = [
  "Nunito_700Bold",
  "Nunito_800ExtraBold",
  "Onest_400Regular",
  "Onest_500Medium",
  "Onest_600SemiBold"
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
  "card": 18,
  "hero": 24,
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
  "tide": 480
} as const;

/** cubic-bezier katsayıları. */
export const easing = {
  "standard": [
    0.2,
    0,
    0,
    1
  ],
  "tide": [
    0.45,
    0,
    0.55,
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
    "height": 64,
    "insetX": 16,
    "insetBottom": 20,
    "radius": "pill",
    "fabSize": 52,
    "fabHitSize": 56
  },
  "scrollBottomInset": "tabBar.height + tabBar.insetBottom + 16 + safeArea.bottom"
} as const;

/** En küçük dokunma hedefi (pt / dp). */
export const minTarget = {
  "ios": 44,
  "android": 48
} as const;
