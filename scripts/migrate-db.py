"""Copy the cloud Supabase project into the self-hosted one on this server.

Run on the server: python3 -I scripts/migrate-db.py
Safe to run again: rows and files are upserted. It never writes to the source.
"""
import json
import os
import time
import urllib.error
import urllib.parse
import urllib.request

HOME = os.path.expanduser("~")
NEW_URL = "http://172.17.0.1:8100"
SITE = "https://yarnit.store"
# Parents before children, for foreign keys.
TABLES = ["accounts", "products", "collections", "pages", "menus", "orders",
          "app_keys", "estimate_history", "reviews"]


def read_env(path):
    with open(path) as f:
        pairs = (l.strip().split("=", 1) for l in f if "=" in l and not l.startswith("#"))
        return {k: v.strip("\"'") for k, v in pairs}


app = read_env(f"{HOME}/yarn_it/.env.local.cloud")
OLD = (app["NEXT_PUBLIC_SUPABASE_URL"].rstrip("/"), app["SUPABASE_SERVICE_ROLE_KEY"])
NEW = (NEW_URL, read_env(f"{HOME}/supabase/.env")["SERVICE_ROLE_KEY"])


def call(side, path, data=None, method=None, headers=None):
    url, key = side
    request = urllib.request.Request(
        url + path, data=data, method=method,
        headers={"apikey": key, "Authorization": f"Bearer {key}", **(headers or {})})
    # The server's name lookups fail now and then, so try a few times.
    for attempt in range(8):
        try:
            with urllib.request.urlopen(request, timeout=120) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            raise SystemExit(f"{method or 'GET'} {path}: {error.code} {error.read()[:300]}")
        except OSError:
            if attempt == 7:
                raise
            time.sleep(3)


def post_json(side, path, body, headers=None):
    return call(side, path, json.dumps(body).encode(),
                headers={"Content-Type": "application/json", **(headers or {})})


def rows(side, table):
    found = []
    while True:
        page = json.loads(call(side, f"/rest/v1/{table}?select=*&limit=500&offset={len(found)}"))
        found += page
        if len(page) < 500:
            return found


def files(bucket, prefix=""):
    items = json.loads(post_json(OLD, f"/storage/v1/object/list/{bucket}",
                                 {"prefix": prefix, "limit": 1000}))
    for item in items:
        if item["id"] is None:
            yield from files(bucket, f"{prefix}{item['name']}/")
        else:
            yield prefix + item["name"], (item.get("metadata") or {}).get("mimetype")


def main():
    existing = {b["id"] for b in json.loads(call(NEW, "/storage/v1/bucket"))}
    for bucket in json.loads(call(OLD, "/storage/v1/bucket")):
        name = bucket["id"]
        if name not in existing:
            post_json(NEW, "/storage/v1/bucket",
                      {"id": name, "name": name, "public": bucket["public"]})
        count = 0
        for path, mimetype in files(name):
            quoted = urllib.parse.quote(path)
            body = call(OLD, f"/storage/v1/object/{name}/{quoted}")
            call(NEW, f"/storage/v1/object/{name}/{quoted}", body,
                 headers={"Content-Type": mimetype or "application/octet-stream",
                          "x-upsert": "true"})
            count += 1
        print(f"bucket {name}: {count} files")

    for table in TABLES:
        data = rows(OLD, table)
        if data:
            text = json.dumps(data).replace(OLD[0], SITE)
            call(NEW, f"/rest/v1/{table}", text.encode(), headers={
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates"})
        copied = len(rows(NEW, table))
        print(f"{table}: {len(data)} -> {copied}")
        assert copied >= len(data), f"{table} is short"


main()
