import os
import re
from flask import Flask, jsonify, send_from_directory, abort, make_response, request

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

app = Flask(
    __name__,
    static_folder=BASE_DIR,
    static_url_path=""
)

ALLOWED_STATIC_FILES = {
    "index.html",
    "admin.html",
    "app.js",
    "aramky-core.js",
    "aramky-i18n.js",
    "aramky-studio.js",
    "main.js",
    "sw.js",
    "icon.png",
    "favicon.ico",
    "splash-aramky.png",
    "diamond-hero.jpg",
    "manifest.json",
    "sitemap.xml",
    "robots.txt",
    "privacy.html",
    "capacitor.config.json",
}

SAFE_SHOWCASE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{4,128}$")
SAFE_SHOWCASE_MODE_RE = re.compile(r"^(mark|3d)$", re.IGNORECASE)


def _apply_security_headers(resp):
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "SAMEORIGIN"
    return resp


@app.after_request
def add_default_headers(response):
    return _apply_security_headers(response)


def _serve_html_file(filename):
    filepath = os.path.join(BASE_DIR, filename)
    if not os.path.isfile(filepath):
        abort(404)
    with open(filepath, "r", encoding="utf-8") as f:
        html_content = f.read()
    resp = make_response(html_content, 200)
    resp.headers["Content-Type"] = "text/html; charset=utf-8"
    resp.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
    resp.headers["Pragma"] = "no-cache"
    return resp


def _read_supabase_env():
    supabase_url = (
        os.environ.get("SUPABASE_URL", "").strip()
        or os.environ.get("ARAMKY_SUPABASE_URL", "").strip()
    )
    supabase_key = (
        os.environ.get("SUPABASE_KEY", "").strip()
        or os.environ.get("SUPABASE_ANON_KEY", "").strip()
        or os.environ.get("ARAMKY_SUPABASE_ANON_KEY", "").strip()
    )
    supabase_table = (
        os.environ.get("SUPABASE_TABLE", "").strip()
        or os.environ.get("ARAMKY_SUPABASE_TABLE", "").strip()
        or "aramky_stores_data"
    )
    render_api_base = (
        os.environ.get("RENDER_API_BASE", "").strip()
        or os.environ.get("ARAMKY_RENDER_URL", "").strip()
    )

    missing = []
    if not supabase_url:
        missing.append("SUPABASE_URL")
    if not supabase_key:
        missing.append("SUPABASE_KEY")

    return {
        "configured": len(missing) == 0,
        "missing": missing,
        "supabaseUrl": supabase_url,
        "supabaseKey": supabase_key,
        "supabaseAnonKey": supabase_key,
        "supabaseTable": supabase_table,
        "renderApiBase": render_api_base,
    }


@app.route("/")
def home():
    index_path = os.path.join(BASE_DIR, "index.html")
    if os.path.isfile(index_path):
        return _serve_html_file("index.html")
    return "ARAMKY Gold OS Online", 200, {"Content-Type": "text/plain; charset=utf-8"}


@app.route("/admin")
@app.route("/admin/")
@app.route("/admin.html")
def admin_page():
    return _serve_html_file("admin.html")


@app.route("/privacy")
@app.route("/privacy.html")
def privacy_page():
    return _serve_html_file("privacy.html")


@app.route("/.well-known/assetlinks.json")
def assetlinks_file():
    wk_dir = os.path.join(BASE_DIR, ".well-known")
    if not os.path.isfile(os.path.join(wk_dir, "assetlinks.json")):
        abort(404)
    return send_from_directory(wk_dir, "assetlinks.json", mimetype="application/json")


@app.route("/favicon.ico")
def favicon():
    ico_path = os.path.join(BASE_DIR, "favicon.ico")
    if os.path.isfile(ico_path):
        return send_from_directory(BASE_DIR, "favicon.ico")
    png_path = os.path.join(BASE_DIR, "icon.png")
    if os.path.isfile(png_path):
        return send_from_directory(BASE_DIR, "icon.png", mimetype="image/png")
    abort(404)


@app.route("/ARAMKY/<showcase_id>")
@app.route("/aramky/<showcase_id>")
def aramky_showcase_route(showcase_id):
    clean_id = (showcase_id or "").strip()
    if not SAFE_SHOWCASE_ID_RE.match(clean_id):
        return _serve_html_file("index.html")
    return _serve_html_file("index.html")


@app.route("/ARAMKY/<mode>/<showcase_id>")
@app.route("/aramky/<mode>/<showcase_id>")
def aramky_showcase_mode_route(mode, showcase_id):
    clean_mode = (mode or "").strip()
    clean_id = (showcase_id or "").strip()
    if not SAFE_SHOWCASE_MODE_RE.match(clean_mode) or not SAFE_SHOWCASE_ID_RE.match(clean_id):
        return _serve_html_file("index.html")
    return _serve_html_file("index.html")


@app.route("/api/showcase/ARAMKY/<showcase_id>", methods=["GET"])
def api_aramky_showcase_meta(showcase_id):
    clean_id = (showcase_id or "").strip()
    if not SAFE_SHOWCASE_ID_RE.match(clean_id):
        return jsonify({"ok": False, "error": "invalid_showcase_id"}), 400
    env = _read_supabase_env()
    return jsonify({
        "ok": True,
        "brand": "ARAMKY",
        "showcaseId": clean_id,
        "cloudReady": env["configured"],
    }), 200


@app.route("/sw.js")
def service_worker():
    sw_path = os.path.join(BASE_DIR, "sw.js")
    if not os.path.isfile(sw_path):
        abort(404)
    resp = make_response(send_from_directory(BASE_DIR, "sw.js", mimetype="application/javascript"))
    resp.headers["Service-Worker-Allowed"] = "/"
    resp.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
    return resp


@app.route("/api/cloud-config", methods=["GET"])
@app.route("/api/supabase-config", methods=["GET"])
@app.route("/api/config", methods=["GET"])
def api_supabase_config():
    env = _read_supabase_env()
    resp = make_response(jsonify({
        "ok": env["configured"],
        "configured": env["configured"],
        "missing": env["missing"],
        "supabaseUrl": env["supabaseUrl"],
        "supabaseKey": env["supabaseKey"],
        "supabaseAnonKey": env["supabaseAnonKey"],
        "supabaseTable": env["supabaseTable"],
        "renderApiBase": env["renderApiBase"],
    }), 200)
    resp.headers["Cache-Control"] = "no-store"
    return resp


@app.route("/api/health", methods=["GET"])
@app.route("/health", methods=["GET"])
@app.route("/healthz", methods=["GET"])
def api_health():
    env = _read_supabase_env()
    resp = make_response(jsonify({
        "status": "ok",
        "supabaseConfigured": env["configured"],
        "missingEnv": env["missing"],
    }), 200)
    resp.headers["Cache-Control"] = "no-store"
    return resp


@app.route("/<path:filename>")
def serve_static_asset(filename):
    clean_name = os.path.basename(filename)
    if clean_name in ALLOWED_STATIC_FILES:
        filepath = os.path.join(BASE_DIR, clean_name)
        if os.path.isfile(filepath):
            resp = make_response(send_from_directory(BASE_DIR, clean_name))
            if clean_name.endswith(".js") or clean_name.endswith(".json"):
                resp.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
                resp.headers["Pragma"] = "no-cache"
            return resp
    if not filename.startswith("api/") and "." not in clean_name:
        return _serve_html_file("index.html")
    abort(404)


@app.errorhandler(404)
def spa_fallback(_err):
    req_path = (request.path or "").strip()
    if req_path.startswith("/api/"):
        return jsonify({"ok": False, "error": "not_found"}), 404
    if os.path.isfile(os.path.join(BASE_DIR, "index.html")):
        return _serve_html_file("index.html")
    return "Not Found", 404



# ===== مؤشر إنكيمور العالمي للذهب والفضة (Cron Endpoint) =====
@app.route("/cron/update-metal-prices", methods=["GET", "POST"])
def enkimor_update_metal_prices():
    import urllib.request, json as _json
    from datetime import datetime, timezone
    sb_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    sb_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    api_key = os.environ.get("METAL_API_KEY", "")
    fx_rate = float(os.environ.get("DEFAULT_FX_RATE_IQD", "1500"))
    gold_oz, silver_oz = 2650.0, 31.5
    try:
        if api_key:
            with urllib.request.urlopen(f"https://api.metalpriceapi.com/v1/latest?api_key={api_key}&base=USD&currencies=XAU,XAG", timeout=12) as resp:
                rates = _json.loads(resp.read().decode("utf-8")).get("rates", {})
                if rates.get("XAU"): gold_oz = round(1.0 / float(rates["XAU"]), 2)
                if rates.get("XAG"): silver_oz = round(1.0 / float(rates["XAG"]), 2)
    except Exception:
        pass
    gold_tbl = {f"{k}K": {"gram_iqd": round(((gold_oz / 31.1035) * (k / 24.0)) * fx_rate), "mithqal_iqd": round(((gold_oz / 31.1035) * (k / 24.0)) * fx_rate) * 5} for k in [24,22,21,20,18,17,16,14,12,10,8]}
    silver_tbl = {str(p): {"gram_iqd": round(((silver_oz / 31.1035) * (p / 1000.0)) * fx_rate), "mithqal_iqd": round(((silver_oz / 31.1035) * (p / 1000.0)) * fx_rate) * 5} for p in [999,950,925,900,800]}
    saved = False
    if sb_url and sb_key:
        try:
            body = _json.dumps({
                "id": 1, "gold_oz_usd": gold_oz, "silver_oz_usd": silver_oz, "fx_rate_iqd": fx_rate,
                "gold_karats_json": gold_tbl, "silver_purities_json": silver_tbl,
                "updated_at": datetime.now(timezone.utc).isoformat()
            }).encode("utf-8")
            req = urllib.request.Request(
                f"{sb_url}/rest/v1/global_metal_prices", data=body, method="POST",
                headers={"apikey": sb_key, "Authorization": f"Bearer {sb_key}", "Content-Type": "application/json", "Prefer": "resolution=merge-duplicates"}
            )
            with urllib.request.urlopen(req, timeout=10):
                saved = True
        except Exception:
            pass
    return jsonify({"ok": True, "saved": saved, "gold_oz_usd": gold_oz, "silver_oz_usd": silver_oz, "fx_rate_iqd": fx_rate, "gold": gold_tbl, "silver": silver_tbl})

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 10000))
    env = _read_supabase_env()
    if not env["configured"]:
        print(f"[ENKIMOR WARN] متغيرات البيئة ناقصة في Render: {', '.join(env['missing'])} — سيعمل الخادم بالوضع الآمن دون توقف.")
    app.run(host="0.0.0.0", port=port, debug=False, use_reloader=False)
