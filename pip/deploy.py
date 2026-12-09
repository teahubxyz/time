"""Deploy pip as the Worker `time-pip` at pip.<TIME_VENTURE_DOMAIN> (default yolopreneur.lol) and pip.moe, then wait for /api/health.

    CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... python3 pip/deploy.py

Reuses .github/time/cloudflare.py. Idempotent: the script is replaced in place and the custom domains re-attached. No model key
is bound: visitors bring their own (x-llm-key per request). pip.moe arrives in Cloudflare through Porkbun's "Connect to
Cloudflare"; until its zone is active the deploy only warns, and HOME (the canonical address in link previews and share links)
stays on the venture subdomain. Porkbun's parking records, which the connector copies over and which block a Worker domain,
are cleared first.
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import time
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / ".github" / "time"))
import cloudflare as cf  # noqa: E402

NAME = "time-pip"
OWN = "pip.moe"
MODULES = ["worker.js", "assets.js"]
PARKING = ("porkbun.com", "207.207.210.")   # what Porkbun's parked page points at


def healthy(url: str, tries: int = 30) -> bool:   # a new custom domain can take a few minutes for its certificate
    for _ in range(tries):
        try:
            req = urllib.request.Request(url + "api/health", headers={"User-Agent": "pip-deploy (+https://pip.moe)", "Cache-Control": "no-cache"})
            with urllib.request.urlopen(req, timeout=10) as r:
                if json.load(r).get("ok") is True:
                    return True
        except Exception:  # noqa: BLE001  not up yet (DNS, cert, cold start): keep polling
            pass
        time.sleep(10)
    return False


def own_zone() -> dict | None:
    zones = cf.cf("GET", f"/zones?name={OWN}") or []
    return zones[0] if zones and zones[0].get("status") == "active" else None


def clear_parking(zone_id: str) -> list[str]:
    """Delete the parked-page records Porkbun leaves on the apex and www (and its wildcard); nothing else."""
    gone = []
    for rec in cf.cf("GET", f"/zones/{zone_id}/dns_records?per_page=100") or []:
        if rec.get("name") in (OWN, "www." + OWN, "*." + OWN) and any(p in str(rec.get("content", "")) for p in PARKING):
            cf.cf("DELETE", f"/zones/{zone_id}/dns_records/{rec['id']}")
            gone.append(f"{rec['type']} {rec['name']}")
    return gone


def deploy() -> dict:
    if not cf.enabled():
        sys.exit("CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID are needed")
    os.environ.setdefault("TIME_VENTURE_DOMAIN", "yolopreneur.lol")
    venture = cf.host("pip")
    zone = None
    try:
        zone = own_zone()
    except Exception as e:  # noqa: BLE001  the venture address still works; say why
        print(f"warning: could not look up {OWN}: {e}", file=sys.stderr)
    home = f"https://{OWN}" if zone else f"https://{venture}"
    code = {m: (HERE / "src" / m).read_bytes() for m in MODULES}
    rev = hashlib.sha256(b"".join(code[m] for m in MODULES) + home.encode()).hexdigest()[:12]
    bindings = [{"type": "plain_text", "name": "REV", "text": rev}, {"type": "plain_text", "name": "HOME", "text": home}]
    meta = {"main_module": "worker.js", "compatibility_date": cf.COMPAT, "bindings": bindings, "observability": {"enabled": False}}
    data, ctype = cf.multipart([("metadata", "application/json", json.dumps(meta).encode())]
                               + [(m, "application/javascript+module", code[m]) for m in MODULES])
    cf.cf("PUT", f"{cf.account()}/workers/scripts/{NAME}", data=data, ctype=ctype)
    out = {"url": cf.attach(NAME, venture), "worker": NAME, "rev": rev, "home": home, "also": []}
    if zone:
        try:
            out["cleared"] = clear_parking(zone["id"])
        except Exception as e:  # noqa: BLE001
            print(f"warning: could not clear parking records on {OWN}: {e}", file=sys.stderr)
        for host in (OWN, "www." + OWN):
            try:
                out["also"].append(cf.attach(NAME, host))
            except Exception as e:  # noqa: BLE001
                print(f"warning: could not attach {host}: {e}", file=sys.stderr)
    else:
        print(f"note: {OWN} isn't an active Cloudflare zone yet; serving at {venture} only", file=sys.stderr)
    return out


if __name__ == "__main__":
    out = deploy()
    print(json.dumps(out, indent=1))
    sys.exit(0 if healthy(out["url"]) else "deployed, but /api/health never answered ok")
