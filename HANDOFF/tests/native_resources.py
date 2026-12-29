from pathlib import Path
import json,plistlib
p=Path('native/ios/App/App')
assert (p/'public/geom.bin').read_bytes()==Path('geom.bin').read_bytes()
assert (p/'public/index.html').read_bytes()==Path('index.html').read_bytes()
assert plistlib.loads((p/'PrivacyInfo.xcprivacy').read_bytes())['NSPrivacyTracking'] is False
assert 'PrivacyInfo.xcprivacy' in Path('native/ios/App/App.xcodeproj/project.pbxproj').read_text()
data=json.loads((p/'Assets.xcassets/AppIcon.appiconset/Contents.json').read_text())
for r in data['images']:
    if 'filename' in r:
        png=(p/'Assets.xcassets/AppIcon.appiconset'/r['filename']).read_bytes()
        assert int.from_bytes(png[16:20],'big')==1024
print("Native resources checked")
