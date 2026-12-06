import argparse, datetime, json, pathlib, time, urllib.request
ROOT = pathlib.Path("data")
BASE = "https://api.jolpi.ca/ergast/f1/"
def pages(path, table, key):
    result, offset = [], 0
    while True:
        time.sleep(0.6)
        req = urllib.request.Request(BASE + path + ".json?limit=100&offset=" + str(offset), headers={"User-Agent": "F1-Analytics-Pagelkopf5/1.0", "Accept": "application/json"})
        with urllib.request.urlopen(req, timeout=45) as response:
            m = json.load(response)["MRData"]
        result.extend(m[table][key])
        offset += int(m["limit"])
        if offset >= int(m["total"]): return result

def sync(year):
    y = str(year)
    results = pages(y+"/results", "RaceTable", "Races")
    races = pages(y+"/races", "RaceTable", "Races")
    standings = {}
    for rnd in sorted({int(r["round"]) for r in results}):
        standings[str(rnd)] = pages(y+"/"+str(rnd)+"/driverstandings", "StandingsTable", "StandingsLists")
    latest = standings[str(max(map(int, standings)))] if standings else []
    if not results or not latest: raise ValueError("No completed standings")
    if any(not v for v in standings.values()): raise ValueError("Incomplete standings")
    target = ROOT / (y+".json")
    if target.exists():
        previous = json.loads(target.read_text())
        if len(standings) < len(previous["standings"]): raise ValueError("Refusing incomplete replacement")
    data = {"year":year,"updatedAt":datetime.datetime.now(datetime.timezone.utc).isoformat(),"results":results,"races":races,"standings":standings,"latest":latest}
    ROOT.mkdir(exist_ok=True)
    tmp = target.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, separators=(",",":")), encoding="utf-8")
    tmp.replace(target)
    print("Saved", year, flush=True)

if __name__ == "__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--years", nargs="*", type=int)
    p.add_argument("--batch", type=int, default=4)
    args=p.parse_args()
    current=datetime.date.today().year
    years=args.years or [current]+[y for y in range(current-1,1949,-1) if not (ROOT/(str(y)+".json")).exists()][:args.batch]
    failed=False
    for y in years:
        try: sync(y)
        except Exception as e:
            print("Failed",y,repr(e),flush=True)
            failed=True
            break
    if failed: raise SystemExit(1)
