/* Üretilmiş dosya — kaynak: design/tools/preview-data.test.ts. Elle düzenlemeyin: npm run preview:build */
window.TEMPO_PREVIEW = {
 "meta": {
  "note": "Sentetik veri. Tüm tutarlar @tempo/financial-engine çıktısıdır; elle düzenlemeyin (npm run preview:build).",
  "scenario": "homeScenario + tripExpenses + prototypeGoals + prototypePlannedItems (packages/financial-engine/test/fixtures.ts)",
  "today": "2026-12-03"
 },
 "today": {
  "date": "2026-12-03",
  "cycle": {
   "start": "2026-11-22",
   "lastDay": "2026-12-21",
   "lengthDays": 30
  },
  "dayOfCycle": 12,
  "daysToPayday": 19,
  "elapsedPercent": 40,
  "leftToday": {
   "minor": 19263,
   "text": "₺192,63"
  },
  "dailyAllowance": {
   "minor": 37263,
   "text": "₺372,63"
  },
  "dailyFromTomorrow": {
   "minor": 38333,
   "text": "₺383,33"
  },
  "spentToday": {
   "minor": 18000,
   "text": "₺180,00"
  },
  "freeNow": {
   "minor": 814000,
   "text": "₺8.140,00"
  },
  "spendableCash": {
   "minor": 1424000,
   "text": "₺14.240,00"
  },
  "pace": {
   "state": "above",
   "expectedByNow": {
    "minor": 520000,
    "text": "₺5.200"
   },
   "actual": {
    "minor": 610000,
    "text": "₺6.100"
   },
   "recoveryDaily": {
    "minor": 38333,
    "text": "₺383,33"
   }
  },
  "projection": {
   "atPlan": {
    "minor": 124000,
    "text": "+₺1.240,00"
   },
   "atCurrentPace": {
    "minor": -100994,
    "text": "−₺1.009,94"
   },
   "averageDailySpend": {
    "minor": 50833,
    "text": "₺508,33"
   },
   "receivablesExpected": {
    "minor": 250000,
    "text": "₺2.500"
   }
  },
  "insights": [
   {
    "code": "pace.above",
    "tone": "neutral",
    "text": "Tempon biraz hızlandı. Yarından itibaren günlük ₺383,33 ile planında kalırsın."
   },
   {
    "code": "category.warning",
    "tone": "neutral",
    "text": "Yeme-içme: bütçenin %91 kısmı kullanıldı. Kalan: ₺95."
   }
  ],
  "series": {
   "opening": 1424000,
   "min": -100994,
   "max": 1424000,
   "planEnd": {
    "minor": 124000,
    "text": "+₺1.240,00"
   },
   "paceEnd": {
    "minor": -100994,
    "text": "−₺1.009,94"
   },
   "points": [
    {
     "date": "2026-11-22",
     "phase": "past",
     "actual": 1424000,
     "plan": 1380667,
     "pace": null,
     "actualText": "₺14.240,00",
     "planText": "₺13.806,67",
     "paceText": null
    },
    {
     "date": "2026-11-23",
     "phase": "past",
     "actual": 1279000,
     "plan": 1337333,
     "pace": null,
     "actualText": "₺12.790,00",
     "planText": "₺13.373,33",
     "paceText": null
    },
    {
     "date": "2026-11-24",
     "phase": "past",
     "actual": 1279000,
     "plan": 1294000,
     "pace": null,
     "actualText": "₺12.790,00",
     "planText": "₺12.940,00",
     "paceText": null
    },
    {
     "date": "2026-11-25",
     "phase": "past",
     "actual": 1279000,
     "plan": 1250667,
     "pace": null,
     "actualText": "₺12.790,00",
     "planText": "₺12.506,67",
     "paceText": null
    },
    {
     "date": "2026-11-26",
     "phase": "past",
     "actual": 1197000,
     "plan": 1207333,
     "pace": null,
     "actualText": "₺11.970,00",
     "planText": "₺12.073,33",
     "paceText": null
    },
    {
     "date": "2026-11-27",
     "phase": "past",
     "actual": 1197000,
     "plan": 1164000,
     "pace": null,
     "actualText": "₺11.970,00",
     "planText": "₺11.640,00",
     "paceText": null
    },
    {
     "date": "2026-11-28",
     "phase": "past",
     "actual": 1197000,
     "plan": 1120667,
     "pace": null,
     "actualText": "₺11.970,00",
     "planText": "₺11.206,67",
     "paceText": null
    },
    {
     "date": "2026-11-29",
     "phase": "past",
     "actual": 1077000,
     "plan": 1077333,
     "pace": null,
     "actualText": "₺10.770,00",
     "planText": "₺10.773,33",
     "paceText": null
    },
    {
     "date": "2026-11-30",
     "phase": "past",
     "actual": 1077000,
     "plan": 1034000,
     "pace": null,
     "actualText": "₺10.770,00",
     "planText": "₺10.340,00",
     "paceText": null
    },
    {
     "date": "2026-12-01",
     "phase": "past",
     "actual": 912000,
     "plan": 990667,
     "pace": null,
     "actualText": "₺9.120,00",
     "planText": "₺9.906,67",
     "paceText": null
    },
    {
     "date": "2026-12-02",
     "phase": "past",
     "actual": 832000,
     "plan": 947333,
     "pace": null,
     "actualText": "₺8.320,00",
     "planText": "₺9.473,33",
     "paceText": null
    },
    {
     "date": "2026-12-03",
     "phase": "today",
     "actual": 814000,
     "plan": 904000,
     "pace": 814000,
     "actualText": "₺8.140,00",
     "planText": "₺9.040,00",
     "paceText": "₺8.140,00"
    },
    {
     "date": "2026-12-04",
     "phase": "future",
     "actual": null,
     "plan": 860667,
     "pace": 763167,
     "actualText": null,
     "planText": "₺8.606,67",
     "paceText": "₺7.631,67"
    },
    {
     "date": "2026-12-05",
     "phase": "future",
     "actual": null,
     "plan": 817333,
     "pace": 712334,
     "actualText": null,
     "planText": "₺8.173,33",
     "paceText": "₺7.123,34"
    },
    {
     "date": "2026-12-06",
     "phase": "future",
     "actual": null,
     "plan": 774000,
     "pace": 661501,
     "actualText": null,
     "planText": "₺7.740,00",
     "paceText": "₺6.615,01"
    },
    {
     "date": "2026-12-07",
     "phase": "future",
     "actual": null,
     "plan": 730667,
     "pace": 610668,
     "actualText": null,
     "planText": "₺7.306,67",
     "paceText": "₺6.106,68"
    },
    {
     "date": "2026-12-08",
     "phase": "future",
     "actual": null,
     "plan": 687333,
     "pace": 559835,
     "actualText": null,
     "planText": "₺6.873,33",
     "paceText": "₺5.598,35"
    },
    {
     "date": "2026-12-09",
     "phase": "future",
     "actual": null,
     "plan": 644000,
     "pace": 509002,
     "actualText": null,
     "planText": "₺6.440,00",
     "paceText": "₺5.090,02"
    },
    {
     "date": "2026-12-10",
     "phase": "future",
     "actual": null,
     "plan": 600667,
     "pace": 458169,
     "actualText": null,
     "planText": "₺6.006,67",
     "paceText": "₺4.581,69"
    },
    {
     "date": "2026-12-11",
     "phase": "future",
     "actual": null,
     "plan": 557333,
     "pace": 407336,
     "actualText": null,
     "planText": "₺5.573,33",
     "paceText": "₺4.073,36"
    },
    {
     "date": "2026-12-12",
     "phase": "future",
     "actual": null,
     "plan": 514000,
     "pace": 356503,
     "actualText": null,
     "planText": "₺5.140,00",
     "paceText": "₺3.565,03"
    },
    {
     "date": "2026-12-13",
     "phase": "future",
     "actual": null,
     "plan": 470667,
     "pace": 305670,
     "actualText": null,
     "planText": "₺4.706,67",
     "paceText": "₺3.056,70"
    },
    {
     "date": "2026-12-14",
     "phase": "future",
     "actual": null,
     "plan": 427333,
     "pace": 254837,
     "actualText": null,
     "planText": "₺4.273,33",
     "paceText": "₺2.548,37"
    },
    {
     "date": "2026-12-15",
     "phase": "future",
     "actual": null,
     "plan": 384000,
     "pace": 204004,
     "actualText": null,
     "planText": "₺3.840,00",
     "paceText": "₺2.040,04"
    },
    {
     "date": "2026-12-16",
     "phase": "future",
     "actual": null,
     "plan": 340667,
     "pace": 153171,
     "actualText": null,
     "planText": "₺3.406,67",
     "paceText": "₺1.531,71"
    },
    {
     "date": "2026-12-17",
     "phase": "future",
     "actual": null,
     "plan": 297333,
     "pace": 102338,
     "actualText": null,
     "planText": "₺2.973,33",
     "paceText": "₺1.023,38"
    },
    {
     "date": "2026-12-18",
     "phase": "future",
     "actual": null,
     "plan": 254000,
     "pace": 51505,
     "actualText": null,
     "planText": "₺2.540,00",
     "paceText": "₺515,05"
    },
    {
     "date": "2026-12-19",
     "phase": "future",
     "actual": null,
     "plan": 210667,
     "pace": 672,
     "actualText": null,
     "planText": "₺2.106,67",
     "paceText": "₺6,72"
    },
    {
     "date": "2026-12-20",
     "phase": "future",
     "actual": null,
     "plan": 167333,
     "pace": -50161,
     "actualText": null,
     "planText": "₺1.673,33",
     "paceText": "−₺501,61"
    },
    {
     "date": "2026-12-21",
     "phase": "future",
     "actual": null,
     "plan": 124000,
     "pace": -100994,
     "actualText": null,
     "planText": "₺1.240,00",
     "paceText": "−₺1.009,94"
    }
   ]
  },
  "watch": {
   "categoryId": "dining",
   "percent": 91,
   "remaining": {
    "minor": 9500,
    "text": "₺95"
   },
   "limit": {
    "minor": 100000,
    "text": "₺1.000"
   },
   "spent": {
    "minor": 90500,
    "text": "₺905"
   },
   "state": "warning"
  },
  "upcoming": [
   {
    "id": "aidat",
    "date": "2026-12-05",
    "kind": "bill",
    "amount": {
     "minor": 120000,
     "text": "₺1.200"
    }
   },
   {
    "id": "electricity",
    "date": "2026-12-08",
    "kind": "bill",
    "amount": {
     "minor": 65000,
     "text": "₺650"
    }
   },
   {
    "id": "water",
    "date": "2026-12-10",
    "kind": "bill",
    "amount": {
     "minor": 25000,
     "text": "₺250"
    }
   }
  ]
 },
 "stress": {
  "leftToday": {
   "minor": 1926315789,
   "text": "₺19.263.157,89"
  },
  "dailyFromTomorrow": {
   "minor": 3833333333,
   "text": "₺38.333.333,33"
  },
  "spendableCash": {
   "minor": 142400000000,
   "text": "₺1.424.000.000,00"
  },
  "freeNow": {
   "minor": 81400000000,
   "text": "₺814.000.000,00"
  },
  "projection": {
   "atPlan": {
    "minor": 12400000000,
    "text": "+₺124.000.000,00"
   },
   "atCurrentPace": {
    "minor": -10099999994,
    "text": "−₺100.999.999,94"
   },
   "averageDailySpend": {
    "minor": 5083333333,
    "text": "₺50.833.333,33"
   },
   "receivablesExpected": {
    "minor": 25000000000,
    "text": "₺250.000.000"
   }
  },
  "series": {
   "opening": 142400000000,
   "min": -10099999994,
   "max": 142400000000,
   "planEnd": {
    "minor": 12400000000,
    "text": "+₺124.000.000,00"
   },
   "paceEnd": {
    "minor": -10099999994,
    "text": "−₺100.999.999,94"
   },
   "points": [
    {
     "date": "2026-11-22",
     "phase": "past",
     "actual": 142400000000,
     "plan": 138066666667,
     "pace": null,
     "actualText": "₺1.424.000.000,00",
     "planText": "₺1.380.666.666,67",
     "paceText": null
    },
    {
     "date": "2026-11-23",
     "phase": "past",
     "actual": 127900000000,
     "plan": 133733333333,
     "pace": null,
     "actualText": "₺1.279.000.000,00",
     "planText": "₺1.337.333.333,33",
     "paceText": null
    },
    {
     "date": "2026-11-24",
     "phase": "past",
     "actual": 127900000000,
     "plan": 129400000000,
     "pace": null,
     "actualText": "₺1.279.000.000,00",
     "planText": "₺1.294.000.000,00",
     "paceText": null
    },
    {
     "date": "2026-11-25",
     "phase": "past",
     "actual": 127900000000,
     "plan": 125066666667,
     "pace": null,
     "actualText": "₺1.279.000.000,00",
     "planText": "₺1.250.666.666,67",
     "paceText": null
    },
    {
     "date": "2026-11-26",
     "phase": "past",
     "actual": 119700000000,
     "plan": 120733333333,
     "pace": null,
     "actualText": "₺1.197.000.000,00",
     "planText": "₺1.207.333.333,33",
     "paceText": null
    },
    {
     "date": "2026-11-27",
     "phase": "past",
     "actual": 119700000000,
     "plan": 116400000000,
     "pace": null,
     "actualText": "₺1.197.000.000,00",
     "planText": "₺1.164.000.000,00",
     "paceText": null
    },
    {
     "date": "2026-11-28",
     "phase": "past",
     "actual": 119700000000,
     "plan": 112066666667,
     "pace": null,
     "actualText": "₺1.197.000.000,00",
     "planText": "₺1.120.666.666,67",
     "paceText": null
    },
    {
     "date": "2026-11-29",
     "phase": "past",
     "actual": 107700000000,
     "plan": 107733333333,
     "pace": null,
     "actualText": "₺1.077.000.000,00",
     "planText": "₺1.077.333.333,33",
     "paceText": null
    },
    {
     "date": "2026-11-30",
     "phase": "past",
     "actual": 107700000000,
     "plan": 103400000000,
     "pace": null,
     "actualText": "₺1.077.000.000,00",
     "planText": "₺1.034.000.000,00",
     "paceText": null
    },
    {
     "date": "2026-12-01",
     "phase": "past",
     "actual": 91200000000,
     "plan": 99066666667,
     "pace": null,
     "actualText": "₺912.000.000,00",
     "planText": "₺990.666.666,67",
     "paceText": null
    },
    {
     "date": "2026-12-02",
     "phase": "past",
     "actual": 83200000000,
     "plan": 94733333333,
     "pace": null,
     "actualText": "₺832.000.000,00",
     "planText": "₺947.333.333,33",
     "paceText": null
    },
    {
     "date": "2026-12-03",
     "phase": "today",
     "actual": 81400000000,
     "plan": 90400000000,
     "pace": 81400000000,
     "actualText": "₺814.000.000,00",
     "planText": "₺904.000.000,00",
     "paceText": "₺814.000.000,00"
    },
    {
     "date": "2026-12-04",
     "phase": "future",
     "actual": null,
     "plan": 86066666667,
     "pace": 76316666667,
     "actualText": null,
     "planText": "₺860.666.666,67",
     "paceText": "₺763.166.666,67"
    },
    {
     "date": "2026-12-05",
     "phase": "future",
     "actual": null,
     "plan": 81733333333,
     "pace": 71233333334,
     "actualText": null,
     "planText": "₺817.333.333,33",
     "paceText": "₺712.333.333,34"
    },
    {
     "date": "2026-12-06",
     "phase": "future",
     "actual": null,
     "plan": 77400000000,
     "pace": 66150000001,
     "actualText": null,
     "planText": "₺774.000.000,00",
     "paceText": "₺661.500.000,01"
    },
    {
     "date": "2026-12-07",
     "phase": "future",
     "actual": null,
     "plan": 73066666667,
     "pace": 61066666668,
     "actualText": null,
     "planText": "₺730.666.666,67",
     "paceText": "₺610.666.666,68"
    },
    {
     "date": "2026-12-08",
     "phase": "future",
     "actual": null,
     "plan": 68733333333,
     "pace": 55983333335,
     "actualText": null,
     "planText": "₺687.333.333,33",
     "paceText": "₺559.833.333,35"
    },
    {
     "date": "2026-12-09",
     "phase": "future",
     "actual": null,
     "plan": 64400000000,
     "pace": 50900000002,
     "actualText": null,
     "planText": "₺644.000.000,00",
     "paceText": "₺509.000.000,02"
    },
    {
     "date": "2026-12-10",
     "phase": "future",
     "actual": null,
     "plan": 60066666667,
     "pace": 45816666669,
     "actualText": null,
     "planText": "₺600.666.666,67",
     "paceText": "₺458.166.666,69"
    },
    {
     "date": "2026-12-11",
     "phase": "future",
     "actual": null,
     "plan": 55733333333,
     "pace": 40733333336,
     "actualText": null,
     "planText": "₺557.333.333,33",
     "paceText": "₺407.333.333,36"
    },
    {
     "date": "2026-12-12",
     "phase": "future",
     "actual": null,
     "plan": 51400000000,
     "pace": 35650000003,
     "actualText": null,
     "planText": "₺514.000.000,00",
     "paceText": "₺356.500.000,03"
    },
    {
     "date": "2026-12-13",
     "phase": "future",
     "actual": null,
     "plan": 47066666667,
     "pace": 30566666670,
     "actualText": null,
     "planText": "₺470.666.666,67",
     "paceText": "₺305.666.666,70"
    },
    {
     "date": "2026-12-14",
     "phase": "future",
     "actual": null,
     "plan": 42733333333,
     "pace": 25483333337,
     "actualText": null,
     "planText": "₺427.333.333,33",
     "paceText": "₺254.833.333,37"
    },
    {
     "date": "2026-12-15",
     "phase": "future",
     "actual": null,
     "plan": 38400000000,
     "pace": 20400000004,
     "actualText": null,
     "planText": "₺384.000.000,00",
     "paceText": "₺204.000.000,04"
    },
    {
     "date": "2026-12-16",
     "phase": "future",
     "actual": null,
     "plan": 34066666667,
     "pace": 15316666671,
     "actualText": null,
     "planText": "₺340.666.666,67",
     "paceText": "₺153.166.666,71"
    },
    {
     "date": "2026-12-17",
     "phase": "future",
     "actual": null,
     "plan": 29733333333,
     "pace": 10233333338,
     "actualText": null,
     "planText": "₺297.333.333,33",
     "paceText": "₺102.333.333,38"
    },
    {
     "date": "2026-12-18",
     "phase": "future",
     "actual": null,
     "plan": 25400000000,
     "pace": 5150000005,
     "actualText": null,
     "planText": "₺254.000.000,00",
     "paceText": "₺51.500.000,05"
    },
    {
     "date": "2026-12-19",
     "phase": "future",
     "actual": null,
     "plan": 21066666667,
     "pace": 66666672,
     "actualText": null,
     "planText": "₺210.666.666,67",
     "paceText": "₺666.666,72"
    },
    {
     "date": "2026-12-20",
     "phase": "future",
     "actual": null,
     "plan": 16733333333,
     "pace": -5016666661,
     "actualText": null,
     "planText": "₺167.333.333,33",
     "paceText": "−₺50.166.666,61"
    },
    {
     "date": "2026-12-21",
     "phase": "future",
     "actual": null,
     "plan": 12400000000,
     "pace": -10099999994,
     "actualText": null,
     "planText": "₺124.000.000,00",
     "paceText": "−₺100.999.999,94"
    }
   ]
  }
 },
 "wallets": {
  "items": [
   {
    "id": "bank",
    "kind": "bank",
    "currency": "TRY",
    "balance": 1337500,
    "spendable": true,
    "balanceText": "₺13.375,00"
   },
   {
    "id": "cash",
    "kind": "cash",
    "currency": "TRY",
    "balance": 86500,
    "spendable": true,
    "balanceText": "₺865,00"
   },
   {
    "id": "savings",
    "kind": "savings",
    "currency": "TRY",
    "balance": 7000000,
    "spendable": false,
    "balanceText": "₺70.000,00"
   },
   {
    "id": "usd",
    "kind": "fx",
    "currency": "USD",
    "balance": 150000,
    "spendable": false,
    "balanceText": "$1.500,00"
   }
  ],
  "totalsByCurrency": [
   {
    "currency": "TRY",
    "total": {
     "minor": 8424000,
     "text": "₺84.240,00"
    }
   },
   {
    "currency": "USD",
    "total": {
     "minor": 150000,
     "text": "$1.500,00"
    }
   }
  ],
  "spendable": {
   "minor": 1424000,
   "text": "₺14.240,00"
  },
  "reserved": {
   "commitments": {
    "minor": 310000,
    "text": "₺3.100,00"
   },
   "savings": {
    "minor": 300000,
    "text": "₺3.000,00"
   }
  },
  "freeNow": {
   "minor": 814000,
   "text": "₺8.140,00"
  },
  "rate": {
   "base": "USD",
   "quote": "TRY",
   "rate": "42.5",
   "source": "manual",
   "asOf": "2026-12-03",
   "synthetic": true
  },
  "usdInTry": {
   "minor": 6375000,
   "text": "₺63.750,00"
  },
  "indicativeTotal": {
   "minor": 14799000,
   "text": "₺147.990,00"
  },
  "earmarks": [
   {
    "goalId": "emergency",
    "amount": {
     "minor": 2200000,
     "text": "₺22.000"
    }
   },
   {
    "goalId": "motorcycle",
    "amount": {
     "minor": 4800000,
     "text": "₺48.000"
    }
   }
  ]
 },
 "month": {
  "income": {
   "minor": 3000000,
   "text": "₺30.000"
  },
  "expectedIncomeRemaining": {
   "minor": 0,
   "text": "₺0"
  },
  "rows": [
   {
    "id": "fixed",
    "done": {
     "minor": 890000,
     "text": "₺8.900"
    },
    "planned": {
     "minor": 1200000,
     "text": "₺12.000"
    },
    "percent": 74
   },
   {
    "id": "savings",
    "done": {
     "minor": 200000,
     "text": "₺2.000"
    },
    "planned": {
     "minor": 500000,
     "text": "₺5.000"
    },
    "percent": 40
   },
   {
    "id": "free",
    "done": {
     "minor": 610000,
     "text": "₺6.100"
    },
    "planned": {
     "minor": 1300000,
     "text": "₺13.000"
    },
    "percent": 46
   }
  ],
  "split": {
   "variable": {
    "minor": 345000,
    "text": "₺3.450"
   },
   "discretionary": {
    "minor": 265000,
    "text": "₺2.650"
   },
   "exempt": {
    "minor": 0,
    "text": "₺0"
   }
  },
  "kept": {
   "minor": 1300000,
   "text": "₺13.000"
  },
  "carried": {
   "minor": 124000,
   "text": "₺1.240"
  },
  "remaining": {
   "commitments": {
    "minor": 310000,
    "text": "₺3.100"
   },
   "savings": {
    "minor": 300000,
    "text": "₺3.000"
   },
   "free": {
    "minor": 690000,
    "text": "₺6.900,00"
   }
  }
 },
 "categories": {
  "total": {
   "minor": 610000,
   "text": "₺6.100"
  },
  "rows": [
   {
    "id": "groceries",
    "spent": {
     "minor": 225000,
     "text": "₺2.250"
    },
    "shareBp": 3688,
    "budget": null
   },
   {
    "id": "shopping",
    "spent": {
     "minor": 165000,
     "text": "₺1.650"
    },
    "shareBp": 2705,
    "budget": null
   },
   {
    "id": "fuel",
    "spent": {
     "minor": 120000,
     "text": "₺1.200"
    },
    "shareBp": 1967,
    "budget": null
   },
   {
    "id": "dining",
    "spent": {
     "minor": 90500,
     "text": "₺905"
    },
    "shareBp": 1484,
    "budget": {
     "limit": {
      "minor": 100000,
      "text": "₺1.000"
     },
     "remaining": {
      "minor": 9500,
      "text": "₺95"
     },
     "state": "warning",
     "percent": 91
    }
   },
   {
    "id": "coffee",
    "spent": {
     "minor": 9500,
     "text": "₺95"
    },
    "shareBp": 156,
    "budget": {
     "limit": {
      "minor": 60000,
      "text": "₺600"
     },
     "remaining": {
      "minor": 50500,
      "text": "₺505"
     },
     "state": "ok",
     "percent": 16
    }
   }
  ],
  "fixed": [
   {
    "id": "phone",
    "spent": {
     "minor": 40000,
     "text": "₺400"
    }
   },
   {
    "id": "rent",
    "spent": {
     "minor": 850000,
     "text": "₺8.500"
    }
   }
  ]
 },
 "quickAdd": {
  "amount": {
   "minor": 15000,
   "text": "₺150"
  },
  "categoryId": "dining",
  "leftToday": {
   "before": {
    "minor": 19263,
    "text": "₺192,63"
   },
   "after": {
    "minor": 4263,
    "text": "₺42,63"
   }
  },
  "dailyFromTomorrow": {
   "before": {
    "minor": 38333,
    "text": "₺383,33"
   },
   "after": {
    "minor": 37500,
    "text": "₺375,00"
   }
  },
  "category": {
   "state": "exceeded",
   "over": {
    "minor": 5500,
    "text": "₺55"
   }
  },
  "projectedEnd": {
   "before": {
    "minor": -100994,
    "text": "−₺1.009,94"
   },
   "after": {
    "minor": -115994,
    "text": "−₺1.159,94"
   }
  },
  "verdict": "comfortable"
 },
 "group": {
  "id": "trip",
  "dates": {
   "start": "2026-11-28",
   "end": "2026-11-30"
  },
  "members": [
   "me",
   "m2",
   "m3",
   "m4"
  ],
  "myBalance": {
   "minor": 628416,
   "text": "+₺6.284,16"
  },
  "paidByMe": {
   "minor": 1105000,
   "text": "₺11.050"
  },
  "myShare": {
   "minor": 476584,
   "text": "₺4.765,84"
  },
  "budget": {
   "spent": {
    "minor": 1867000,
    "text": "₺18.670"
   },
   "limit": {
    "minor": 2000000,
    "text": "₺20.000"
   },
   "remaining": {
    "minor": 133000,
    "text": "₺1.330"
   },
   "percent": 93
  },
  "transfers": [
   {
    "from": "m4",
    "to": "me",
    "amount": {
     "minor": 358583,
     "text": "₺3.585,83"
    }
   },
   {
    "from": "m2",
    "to": "me",
    "amount": {
     "minor": 192583,
     "text": "₺1.925,83"
    }
   },
   {
    "from": "m3",
    "to": "me",
    "amount": {
     "minor": 77250,
     "text": "₺772,50"
    }
   }
  ],
  "naiveTransferCount": 6,
  "expenses": [
   {
    "id": "lodging",
    "payer": "me",
    "total": {
     "minor": 960000,
     "text": "₺9.600"
    },
    "method": "equal",
    "memberCount": 4,
    "myShare": {
     "minor": 240000,
     "text": "₺2.400,00"
    }
   },
   {
    "id": "car",
    "payer": "m3",
    "total": {
     "minor": 360000,
     "text": "₺3.600"
    },
    "method": "equal",
    "memberCount": 4,
    "myShare": {
     "minor": 90000,
     "text": "₺900,00"
    }
   },
   {
    "id": "dinner",
    "payer": "m2",
    "total": {
     "minor": 284000,
     "text": "₺2.840"
    },
    "method": "equal",
    "memberCount": 4,
    "myShare": {
     "minor": 71000,
     "text": "₺710,00"
    }
   },
   {
    "id": "fuel",
    "payer": "me",
    "total": {
     "minor": 145000,
     "text": "₺1.450"
    },
    "method": "equal",
    "memberCount": 4,
    "myShare": {
     "minor": 36250,
     "text": "₺362,50"
    }
   },
   {
    "id": "market",
    "payer": "m4",
    "total": {
     "minor": 118000,
     "text": "₺1.180"
    },
    "method": "equal",
    "memberCount": 3,
    "myShare": {
     "minor": 39334,
     "text": "₺393,34"
    }
   }
  ]
 },
 "goals": {
  "contributedThisCycle": {
   "minor": 200000,
   "text": "₺2.000"
  },
  "plannedThisCycle": {
   "minor": 500000,
   "text": "₺5.000"
  },
  "capacity": {
   "minor": 500000,
   "text": "₺5.000"
  },
  "feasible": false,
  "items": [
   {
    "id": "emergency",
    "target": {
     "minor": 4000000,
     "text": "₺40.000"
    },
    "saved": {
     "minor": 2200000,
     "text": "₺22.000"
    },
    "percent": 55,
    "deadline": "2027-06-30",
    "status": "on_track",
    "allocatedMonthly": {
     "minor": 262136,
     "text": "₺2.621,36"
    },
    "requiredMonthly": {
     "minor": 262136,
     "text": "₺2.621,36"
    },
    "projectedCompletion": "2027-06-30",
    "delayDays": 0,
    "extraMonthlyNeeded": null
   },
   {
    "id": "motorcycle",
    "target": {
     "minor": 9000000,
     "text": "₺90.000"
    },
    "saved": {
     "minor": 4800000,
     "text": "₺48.000"
    },
    "percent": 53,
    "deadline": "2028-03-01",
    "status": "at_risk",
    "allocatedMonthly": {
     "minor": 237864,
     "text": "₺2.378,64"
    },
    "requiredMonthly": {
     "minor": 281575,
     "text": "₺2.815,75"
    },
    "projectedCompletion": "2028-05-24",
    "delayDays": 84,
    "extraMonthlyNeeded": {
     "minor": 43711,
     "text": "₺437,11"
    }
   }
  ]
 },
 "calendar": {
  "month": "2026-12",
  "estimate": {
   "minor": 38333,
   "text": "₺383,33"
  },
  "scaleMax": 1424000,
  "cycleEnd": {
   "date": "2026-12-21",
   "cash": {
    "minor": 124006,
    "text": "₺1.240,06"
   }
  },
  "billsRemaining": {
   "minor": 310000,
   "text": "₺3.100"
  },
  "days": [
   {
    "date": "2026-12-01",
    "phase": "past",
    "nextCycle": false,
    "cash": null,
    "cashText": null,
    "actualNet": "−₺10.150,00",
    "actual": [
     {
      "category": "rent",
      "amount": "−₺8.500,00"
     },
     {
      "category": "shopping",
      "amount": "−₺1.650,00"
     }
    ],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-02",
    "phase": "past",
    "nextCycle": false,
    "cash": null,
    "cashText": null,
    "actualNet": "−₺800,00",
    "actual": [
     {
      "category": "groceries",
      "amount": "−₺800,00"
     }
    ],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-03",
    "phase": "today",
    "nextCycle": false,
    "cash": 1424000,
    "cashText": "₺14.240,00",
    "actualNet": "−₺180,00",
    "actual": [
     {
      "category": "coffee",
      "amount": "−₺95,00"
     },
     {
      "category": "dining",
      "amount": "−₺85,00"
     }
    ],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-04",
    "phase": "future",
    "nextCycle": false,
    "cash": 1385667,
    "cashText": "₺13.856,67",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-05",
    "phase": "future",
    "nextCycle": false,
    "cash": 1227334,
    "cashText": "₺12.273,34",
    "actualNet": null,
    "actual": [],
    "planned": [
     {
      "id": "aidat",
      "kind": "bill",
      "certain": true,
      "direction": "out",
      "amount": "−₺1.200,00"
     }
    ],
    "markers": [
     "bill"
    ]
   },
   {
    "date": "2026-12-06",
    "phase": "future",
    "nextCycle": false,
    "cash": 1189001,
    "cashText": "₺11.890,01",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-07",
    "phase": "future",
    "nextCycle": false,
    "cash": 1150668,
    "cashText": "₺11.506,68",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-08",
    "phase": "future",
    "nextCycle": false,
    "cash": 1047335,
    "cashText": "₺10.473,35",
    "actualNet": null,
    "actual": [],
    "planned": [
     {
      "id": "electricity",
      "kind": "bill",
      "certain": true,
      "direction": "out",
      "amount": "−₺650,00"
     }
    ],
    "markers": [
     "bill"
    ]
   },
   {
    "date": "2026-12-09",
    "phase": "future",
    "nextCycle": false,
    "cash": 1009002,
    "cashText": "₺10.090,02",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-10",
    "phase": "future",
    "nextCycle": false,
    "cash": 945669,
    "cashText": "₺9.456,69",
    "actualNet": null,
    "actual": [],
    "planned": [
     {
      "id": "water",
      "kind": "bill",
      "certain": true,
      "direction": "out",
      "amount": "−₺250,00"
     }
    ],
    "markers": [
     "bill"
    ]
   },
   {
    "date": "2026-12-11",
    "phase": "future",
    "nextCycle": false,
    "cash": 907336,
    "cashText": "₺9.073,36",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-12",
    "phase": "future",
    "nextCycle": false,
    "cash": 809003,
    "cashText": "₺8.090,03",
    "actualNet": null,
    "actual": [],
    "planned": [
     {
      "id": "gas",
      "kind": "bill",
      "certain": true,
      "direction": "out",
      "amount": "−₺600,00"
     }
    ],
    "markers": [
     "bill"
    ]
   },
   {
    "date": "2026-12-13",
    "phase": "future",
    "nextCycle": false,
    "cash": 770670,
    "cashText": "₺7.706,70",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-14",
    "phase": "future",
    "nextCycle": false,
    "cash": 732337,
    "cashText": "₺7.323,37",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-15",
    "phase": "future",
    "nextCycle": false,
    "cash": 554004,
    "cashText": "₺5.540,04",
    "actualNet": null,
    "actual": [],
    "planned": [
     {
      "id": "internet",
      "kind": "subscription",
      "certain": true,
      "direction": "out",
      "amount": "−₺400,00"
     },
     {
      "id": "emergency",
      "kind": "savings",
      "certain": true,
      "direction": "out",
      "amount": "−₺1.000,00"
     }
    ],
    "markers": [
     "subscription",
     "savings"
    ]
   },
   {
    "date": "2026-12-16",
    "phase": "future",
    "nextCycle": false,
    "cash": 515671,
    "cashText": "₺5.156,71",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-17",
    "phase": "future",
    "nextCycle": false,
    "cash": 477338,
    "cashText": "₺4.773,38",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-18",
    "phase": "future",
    "nextCycle": false,
    "cash": 439005,
    "cashText": "₺4.390,05",
    "actualNet": null,
    "actual": [],
    "planned": [
     {
      "id": "loan-to-friend",
      "kind": "receivable",
      "certain": false,
      "direction": "in",
      "amount": "+₺2.500,00"
     }
    ],
    "markers": [
     "receivable"
    ]
   },
   {
    "date": "2026-12-19",
    "phase": "future",
    "nextCycle": false,
    "cash": 400672,
    "cashText": "₺4.006,72",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-20",
    "phase": "future",
    "nextCycle": false,
    "cash": 162339,
    "cashText": "₺1.623,39",
    "actualNet": null,
    "actual": [],
    "planned": [
     {
      "id": "motorcycle",
      "kind": "savings",
      "certain": true,
      "direction": "out",
      "amount": "−₺2.000,00"
     }
    ],
    "markers": [
     "savings"
    ]
   },
   {
    "date": "2026-12-21",
    "phase": "future",
    "nextCycle": false,
    "cash": 124006,
    "cashText": "₺1.240,06",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-22",
    "phase": "future",
    "nextCycle": true,
    "cash": 3085673,
    "cashText": "₺30.856,73",
    "actualNet": null,
    "actual": [],
    "planned": [
     {
      "id": "payday",
      "kind": "payday",
      "certain": true,
      "direction": "in",
      "amount": "+₺30.000,00"
     }
    ],
    "markers": [
     "payday"
    ]
   },
   {
    "date": "2026-12-23",
    "phase": "future",
    "nextCycle": true,
    "cash": 3047340,
    "cashText": "₺30.473,40",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-24",
    "phase": "future",
    "nextCycle": true,
    "cash": 3009007,
    "cashText": "₺30.090,07",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-25",
    "phase": "future",
    "nextCycle": true,
    "cash": 2970674,
    "cashText": "₺29.706,74",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-26",
    "phase": "future",
    "nextCycle": true,
    "cash": 2932341,
    "cashText": "₺29.323,41",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-27",
    "phase": "future",
    "nextCycle": true,
    "cash": 2894008,
    "cashText": "₺28.940,08",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-28",
    "phase": "future",
    "nextCycle": true,
    "cash": 2855675,
    "cashText": "₺28.556,75",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-29",
    "phase": "future",
    "nextCycle": true,
    "cash": 2817342,
    "cashText": "₺28.173,42",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-30",
    "phase": "future",
    "nextCycle": true,
    "cash": 2779009,
    "cashText": "₺27.790,09",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   },
   {
    "date": "2026-12-31",
    "phase": "future",
    "nextCycle": true,
    "cash": 2740676,
    "cashText": "₺27.406,76",
    "actualNet": null,
    "actual": [],
    "planned": [],
    "markers": []
   }
  ]
 },
 "debts": {
  "totals": {
   "receivable": {
    "minor": 330000,
    "text": "₺3.300"
   },
   "payable": {
    "minor": 300000,
    "text": "₺3.000"
   },
   "overdueReceivable": {
    "minor": 80000,
    "text": "₺800"
   }
  },
  "fromGroups": {
   "minor": 628416,
   "text": "₺6.284,16"
  },
  "items": [
   {
    "id": "friend-loan",
    "direction": "lent",
    "principal": {
     "minor": 250000,
     "text": "₺2.500"
    },
    "outstanding": {
     "minor": 250000,
     "text": "₺2.500"
    },
    "paid": {
     "minor": 0,
     "text": "₺0"
    },
    "status": "open",
    "dueOn": "2026-12-18",
    "overdueDays": 0,
    "nextDue": {
     "dueOn": "2026-12-18",
     "amount": {
      "minor": 250000,
      "text": "₺2.500"
     }
    },
    "installments": null
   },
   {
    "id": "colleague-loan",
    "direction": "lent",
    "principal": {
     "minor": 120000,
     "text": "₺1.200"
    },
    "outstanding": {
     "minor": 80000,
     "text": "₺800"
    },
    "paid": {
     "minor": 40000,
     "text": "₺400"
    },
    "status": "overdue",
    "dueOn": "2026-11-30",
    "overdueDays": 3,
    "nextDue": {
     "dueOn": "2026-11-30",
     "amount": {
      "minor": 80000,
      "text": "₺800"
     }
    },
    "installments": null
   },
   {
    "id": "family-loan",
    "direction": "borrowed",
    "principal": {
     "minor": 300000,
     "text": "₺3.000"
    },
    "outstanding": {
     "minor": 300000,
     "text": "₺3.000"
    },
    "paid": {
     "minor": 0,
     "text": "₺0"
    },
    "status": "open",
    "dueOn": "2027-01-15",
    "overdueDays": 0,
    "nextDue": {
     "dueOn": "2027-01-15",
     "amount": {
      "minor": 100000,
      "text": "₺1.000"
     }
    },
    "installments": 3
   }
  ]
 },
 "onboarding": {
  "payday": 22,
  "plain": {
   "start": "2026-11-22",
   "end": "2026-12-22",
   "lengthDays": 30
  },
  "previousBusinessDay": {
   "start": "2026-11-20",
   "end": "2026-12-22",
   "lengthDays": 32
  }
 }
};
