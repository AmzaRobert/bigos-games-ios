# Adaugă o versiune nouă în source.json:  python3 update_source.py 1.2.0 4 "Ce s-a schimbat"
import json, sys, os, datetime
v, build, notes = sys.argv[1], sys.argv[2], sys.argv[3]
RAW = 'https://raw.githubusercontent.com/AmzaRobert/bigos-games-ios/main/'
ipa = f'ipa/BIGOS-GAMES-HUB-{v}.ipa'
src = json.load(open('source.json')) if os.path.exists('source.json') else {
  "name": "BIGOS GAMES", "identifier": "ro.bigos.source", "subtitle": "Jocurile BIGOS",
  "description": "Sursa oficială BIGOS GAMES HUB pentru SideStore.", "iconURL": RAW + "icon.png",
  "website": "https://github.com/AmzaRobert/bigos-games-ios", "tintColor": "#F7CF1F",
  "apps": [{"name": "BIGOS GAMES HUB", "bundleIdentifier": "ro.bigos.gameshub", "developerName": "BIGOS",
    "subtitle": "Platforma de jocuri BIGOS", "localizedDescription": "Jocurile BIGOS într-o singură aplicație. Primul joc: X și 0 – Burger vs Mozza.",
    "iconURL": RAW + "icon.png", "tintColor": "#F7CF1F", "category": "games", "screenshots": [],
    "versions": [], "appPermissions": {"entitlements": [], "privacy": {}}}], "news": []}
app = src["apps"][0]
app["versions"] = [x for x in app["versions"] if x["version"] != v]
app["versions"].insert(0, {"version": v, "buildVersion": build, "date": datetime.date.today().isoformat(),
  "localizedDescription": notes, "downloadURL": RAW + ipa, "size": os.path.getsize(ipa), "minOSVersion": "15.0"})
json.dump(src, open('source.json', 'w'), ensure_ascii=False, indent=2)
print('source.json ->', v)
