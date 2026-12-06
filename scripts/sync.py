"""Convert F1DB (CC BY 4.0) release into dashboard-compatible JSON."""
import argparse
import collections
import datetime
import io
import json
import pathlib
import urllib.request
import zipfile

ROOT = pathlib.Path("data")
RELEASE = "https://api.github.com/repos/f1db/f1db/releases/latest"

def download(url):
    req = urllib.request.Request(url, headers={"User-Agent": "f1-analytics", "Accept": "application/vnd.github+json" if url.startswith("https://api.github.com/") else "application/octet-stream"})
    with urllib.request.urlopen(req, timeout=180) as response:
        return response.read()

def read_zip(raw):
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        names = {pathlib.PurePosixPath(n).name: n for n in archive.namelist()}
        def table(name):
            return json.loads(archive.read(names["f1db-" + name + ".json"]))
        return {n: table(n) for n in ("drivers", "constructors", "grands-prix", "races", "races-race-results", "races-driver-standings")}

def convert(tables, version, published):
    drivers = {d["id"]: {"driverId": d["id"], "givenName": d["firstName"], "familyName": d["lastName"]} for d in tables["drivers"]}
    teams = {t["id"]: {"constructorId": t["id"].replace("-", "_"), "name": t["name"]} for t in tables["constructors"]}
    grands = {g["id"]: g["name"] for g in tables["grands-prix"]}
    results = collections.defaultdict(list)
    standings = collections.defaultdict(list)
    for r in tables["races-race-results"]:
        results[r["raceId"]].append(r)
    for s in tables["races-driver-standings"]:
        standings[s["raceId"]].append(s)
    by_year = collections.defaultdict(list)
    for r in tables["races"]:
        by_year[r["year"]].append(r)
    output = {}
    for year, races in sorted(by_year.items()):
        history = collections.defaultdict(list)
        wins = collections.Counter()
        calendar, completed, snapshots = [], [], {}
        for race in sorted(races, key=lambda r: r["round"]):
            rid = race["id"]
            gp = grands[race["grandPrixId"]]
            info = {"round": str(race["round"]), "raceName": gp if "Grand Prix" in gp else gp + " Grand Prix", "date": race["date"]}
            calendar.append(info)
            if not results[rid]:
                continue
            entries = []
            winners = set()
            for r in sorted(results[rid], key=lambda r: r["positionDisplayOrder"]):
                did, tid = r["driverId"], r["constructorId"]
                team = teams[tid]
                if not history[did] or history[did][-1] != team:
                    history[did].append(team)
                if r.get("positionNumber") == 1:
                    winners.add(did)
                entries.append({"Driver": drivers[did], "Constructor": team})
            wins.update(winners)
            completed.append(dict(info, Results=entries))
            rows = []
            for s in sorted(standings[rid], key=lambda s: s["positionDisplayOrder"]):
                did = s["driverId"]
                rows.append({"Driver": drivers[did], "Constructors": list(history[did]), "position": str(s.get("positionNumber") or s["positionDisplayOrder"]), "points": str(s.get("points") or 0), "wins": str(wins[did])})
            if rows:
                snapshots[info["round"]] = [{"round": info["round"], "DriverStandings": rows}]
        if snapshots:
            latest = snapshots[max(snapshots, key=int)]
            output[year] = {"year": year, "source": "F1DB", "version": version, "updatedAt": published, "results": completed, "races": calendar, "standings": snapshots, "latest": latest}
    return output

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--years", nargs="*", type=int)
    p.add_argument("--zip", type=pathlib.Path)
    args = p.parse_args()
    release = json.loads(download(RELEASE)) if not args.zip else {"tag_name": "local", "published_at": datetime.datetime.now(datetime.timezone.utc).isoformat()}
    version = release["tag_name"]
    manifest = ROOT / "index.json"
    previous = json.loads(manifest.read_text()) if manifest.exists() else {}
    if not args.years and not args.zip and previous.get("version") == version and all((ROOT / (str(y)+".json")).exists() for y in previous.get("years", [])) and previous.get("years"):
        print("Already synchronized", version)
        return
    raw = args.zip.read_bytes() if args.zip else download(next(a["browser_download_url"] for a in release["assets"] if a["name"] == "f1db-json-splitted.zip"))
    data = convert(read_zip(raw), version, release["published_at"])
    if not data or min(data) != 1950 or len(data) < 70:
        raise ValueError("Incomplete F1DB historical dataset")
    if any(y not in data for y in (args.years or [])):
        raise ValueError("Requested season not present in release")
    if not set(previous.get("years", [])).issubset(data):
        raise ValueError("Refusing to remove previously available seasons")
    for year, season in data.items():
        if not season["latest"][0]["DriverStandings"]:
            raise ValueError("Empty standings: " + str(year))
    ROOT.mkdir(exist_ok=True)
    for year, season in data.items():
        target = ROOT / (str(year)+".json")
        tmp = target.with_suffix(".tmp")
        tmp.write_text(json.dumps(season, ensure_ascii=False, separators=(",",":")), encoding="utf-8")
        tmp.replace(target)
    manifest.write_text(json.dumps({"source":"F1DB", "version":version,"updatedAt":release["published_at"],"years":sorted(data, reverse=True)}), encoding="utf-8")
    print("Saved", len(data), "seasons from", version)

if __name__ == "__main__":
    main()
