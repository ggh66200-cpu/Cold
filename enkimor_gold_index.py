"""
مؤشر إنكيمور العالمي للذهب والفضة — Backend (Python / Flask + Supabase)
--------------------------------------------------------------------
1) SQL لإنشاء جدول الأسعار في Supabase:

CREATE TABLE IF NOT EXISTS public.global_metal_prices (
    id INTEGER PRIMARY KEY DEFAULT 1,
    gold_oz_usd NUMERIC NOT NULL,
    silver_oz_usd NUMERIC NOT NULL,
    fx_rate_iqd NUMERIC NOT NULL DEFAULT 1500,
    gold_karats_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    silver_purities_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

2) متغيرات البيئة المطلوبة في Render:
   SUPABASE_URL=...
   SUPABASE_SERVICE_ROLE_KEY=...
   METAL_API_KEY=...   (مفتاح API البورصة العالمية)
"""

import os
import requests
from datetime import datetime, timezone
from flask import Flask, jsonify

app = Flask(__name__)

SUPABASE_URL = os.environ.get("SUPABASE_URL", "")
SUPABASE_KEY = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
METAL_API_KEY = os.environ.get("METAL_API_KEY", "")

GOLD_KARATS = [24, 22, 21, 20, 18, 17, 16, 14, 12, 10, 8]
SILVER_PURITIES = [999, 950, 925, 900, 800]
GRAMS_PER_OZ = 31.1035


def get_fx_rate_from_supabase() -> float:
    """يقرأ سعر الصرف اليدوي المخزّن في Supabase (الافتراضي 1500 د.ع)."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        return 1500.0
    try:
        r = requests.get(
            f"{SUPABASE_URL}/rest/v1/global_metal_prices?id=eq.1&select=fx_rate_iqd",
            headers={"apikey": SUPABASE_KEY, "Authorization": f"Bearer {SUPABASE_KEY}"},
            timeout=10,
        )
        rows = r.json()
        if rows and rows[0].get("fx_rate_iqd"):
            return float(rows[0]["fx_rate_iqd"])
    except Exception:
        pass
    return 1500.0


def fetch_spot_prices_usd():
    """يسحب سعر الأونصة العالمي للذهب والفضة من API البورصة (طلب واحد فقط للكل)."""
    # مثال مع MetalpriceAPI — غيّر الرابط حسب مزوّدك
    url = f"https://api.metalpriceapi.com/v1/latest?api_key={METAL_API_KEY}&base=USD&currencies=XAU,XAG"
    r = requests.get(url, timeout=15)
    data = r.json()
    rates = data.get("rates", {})
    gold_oz = 1.0 / float(rates["XAU"]) if rates.get("XAU") else 2650.0
    silver_oz = 1.0 / float(rates["XAG"]) if rates.get("XAG") else 31.5
    return round(gold_oz, 2), round(silver_oz, 2)


def calculate_local_prices(gold_oz_usd: float, silver_oz_usd: float, fx_rate: float):
    gold_table = {}
    for k in GOLD_KARATS:
        gram_iqd = round(((gold_oz_usd / GRAMS_PER_OZ) * (k / 24.0)) * fx_rate)
        gold_table[f"{k}K"] = {"gram_iqd": gram_iqd, "mithqal_iqd": gram_iqd * 5}

    silver_table = {}
    for p in SILVER_PURITIES:
        gram_iqd = round(((silver_oz_usd / GRAMS_PER_OZ) * (p / 1000.0)) * fx_rate)
        silver_table[str(p)] = {"gram_iqd": gram_iqd, "mithqal_iqd": gram_iqd * 5}

    return gold_table, silver_table


def save_prices_to_supabase(gold_oz: float, silver_oz: float, fx_rate: float, gold_tbl: dict, silver_tbl: dict):
    payload = {
        "id": 1,
        "gold_oz_usd": gold_oz,
        "silver_oz_usd": silver_oz,
        "fx_rate_iqd": fx_rate,
        "gold_karats_json": gold_tbl,
        "silver_purities_json": silver_tbl,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    requests.post(
        f"{SUPABASE_URL}/rest/v1/global_metal_prices",
        json=payload,
        headers={
            "apikey": SUPABASE_KEY,
            "Authorization": f"Bearer {SUPABASE_KEY}",
            "Prefer": "resolution=merge-duplicates",
        },
        timeout=10,
    )


@app.route("/cron/update-metal-prices", methods=["GET", "POST"])
def update_metal_prices():
    """استدعِ هذا الرابط كل 5 دقائق عبر Render Cron Job أو UptimeRobot."""
    fx_rate = get_fx_rate_from_supabase()
    gold_oz, silver_oz = fetch_spot_prices_usd()
    gold_tbl, silver_tbl = calculate_local_prices(gold_oz, silver_oz, fx_rate)
    if SUPABASE_URL and SUPABASE_KEY:
        save_prices_to_supabase(gold_oz, silver_oz, fx_rate, gold_tbl, silver_tbl)
    return jsonify({
        "ok": True,
        "gold_oz_usd": gold_oz,
        "silver_oz_usd": silver_oz,
        "fx_rate_iqd": fx_rate,
        "gold": gold_tbl,
        "silver": silver_tbl,
    })


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))
