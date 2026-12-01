# 스크립트 파일 버전 올리기: 브라우저가 예전 js 파일을 계속 쓰지 않도록, 모든 모듈 주소 뒤의 ?v= 숫자를 한꺼번에 올린다.
# 모든 파일이 같은 번호를 써야 한다 (번호가 섞이면 같은 모듈이 두 번 불러와진다). 사용법: py tools/bump-js.py
import io, re, glob
files = glob.glob("js/*.js") + ["index.html"]
cur = 0
for f in files:
    for m in re.findall(r'\.js\?v=(\d+)', io.open(f, encoding="utf-8").read()): cur = max(cur, int(m))
new = cur + 1
for f in files:
    s = io.open(f, encoding="utf-8").read()
    t = re.sub(r'(from "\./[a-z]+\.js)(\?v=\d+)?"', lambda m: f'{m.group(1)}?v={new}"', s)
    t = re.sub(r'(src="js/app\.js)(\?v=\d+)?"', lambda m: f'{m.group(1)}?v={new}"', t)
    if t != s: io.open(f, "w", encoding="utf-8", newline="").write(t)
print("js version", new)
