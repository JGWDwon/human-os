"""Exercise a signed update on an empty, disposable GitHub Android emulator."""
import os
from pathlib import Path
import re
from subprocess import check_output
import time
import xml.etree.ElementTree as ET

package = 'kr.humanos.study.orbit36'
version = os.environ['VERSION']
if os.environ.get('GITHUB_ACTIONS') != 'true' or os.environ.get('ANDROID_SERIAL') != 'emulator-5554':
    raise SystemExit("Run only in the Android CI job.")

def adb(*args):
    return check_output(['adb', *args], timeout=40, text=True).strip()

def shell(*args):
    return adb('shell', *args)

assert "1" in (shell("getprop", "ro.boot.qemu"), shell("getprop", "ro.kernel.qemu"))
assert package not in shell("pm", "list", "packages", package)
out = Path('tablet-evidence')
out.mkdir()

def element(label):
    for attempt in range(5):
        time.sleep(1)
        shell('rm', '-f', '/data/local/tmp/study.xml')
        shell('uiautomator', 'dump', '/data/local/tmp/study.xml')
        if not shell('ls', '/data/local/tmp').count('study.xml'):
            continue
        try:
            nodes = ET.fromstring(shell('cat', '/data/local/tmp/study.xml')).iter('node')
            for node in nodes:
                if node.get('package') == package and label in (node.get('text'), node.get('content-desc'),node.get('class')):
                    return node.attrib
        except ET.ParseError:
            continue
    print(shell("dumpsys", "window", "displays").split("mCurrentFocus=")[-1][:100], flush=True)
    raise ValueError("Missing control " + label)

def tap(label):
    a,b,c,d = map(int,re.findall(r'\d+',element(label)['bounds']))
    assert c > a and d > b
    shell('input', 'tap', str((a+c)//2), str((b+d)//2))

def install(number):
    print('Installing', number, flush=True)
    assert 'Success' in adb('install', '-r', 'dist/HumanOS-'+number+'.apk')
    assert 'versionName='+number in shell('dumpsys','package',package)
    text = shell('am','start','-W','-n',package+'/.Study')
    assert 'Status: ok' in text, text
    element('공부방')

install('1.8.1')
tap('android.widget.EditText')
time.sleep(1)
shell('input','text','humanos182')
element('humanos182')
shell('am','force-stop',package)
install(version)
element('humanos182')
print('Draft preserved through 1.8.1 -> '+version, flush=True)
for tab,heading,filename in (
    ('복습','에빙하우스 복습','review'), ('교재','내 교재','books'),
    ('리포트','성장 리포트','report'), ('회복지원','자동 감지 기준','recovery'),
    ('설정','전체 백업','backup'), ('공부방','humanos182','home')):
    tap(tab)
    element(heading)
    png=check_output(['adb','exec-out','screencap','-p'],timeout=20)
    assert png.startswith(b'\x89PNG') and len(png)>8000
    (out/(filename+'.png')).write_bytes(png)
    print('Verified',filename,flush=True)
# Prevent a regression in wrap-content rows. At mdpi these pixel values
# are also device-independent pixels. Verify both paths of a real dialog.
def check_height(label, minimum):
    a, b, c, d = map(int, re.findall(r'\d+', element(label)['bounds']))
    print('Target', label, 'height', d-b, flush=True)
    assert d-b>=minimum and c-a>=48

check_height('android.widget.EditText',48)
check_height('수면 기록',48)
tap('저장')
tap('일기 보기')
element('일기 저장')
tap('닫기')
tap('수면 기록')
element('수면 저장')
tap('취소')
print('Diary save and sleep controls available', flush=True)
# On this empty emulator use a sick day, so there are no quota/time limits.
shell('settings','put','global','animator_duration_scale','1')
tap('설정')
tap('휴가 관리')
tap('오늘 병가 · 한도 제외')
tap('등록')
element('오늘은 푹 쉬어요')
check_height('집중 타이머 열기',48)
frames=[]
for i in range(3):
    time.sleep(.54)
    target=out/('leave-'+str(i)+'.png')
    target.write_bytes(check_output(['adb','exec-out','screencap','-p'],timeout=20))
    frames.append(str(target))
print(check_output(['java','-Djava.awt.headless=true','native/tests/CheckMotion.java',*frames],text=True,timeout=30),flush=True)
shell('settings','put','global','animator_duration_scale','0')
tap('집중 타이머 열기')
tap('휴가 화면으로')
element('오늘은 푹 쉬어요')
tap('집중 타이머 열기')
element('휴가 화면으로')
print('Verified vacation timer requires an explicit start',flush=True)
tap('복습·자습')
tap('복습 시작')
check_height('취소',48)
check_height('자습 시작',48)
(out/'confirm.png').write_bytes(check_output(['adb','exec-out','screencap','-p'],timeout=20))
tap('취소')
tap('복습 시작')
tap('자습 시작')
element('집중 종료')
print('Confirmed cancel and self-study paths', flush=True)
shell('am','force-stop',package)
shell('am','start','-W','-n',package+'/.Study')
element('집중 종료')
print('Active timer restored after force-stop',flush=True)
assert ('Process: '+package+',') not in shell('logcat','-d','-b','crash')
