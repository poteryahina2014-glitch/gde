import http.server, threading, subprocess, sys, os, shutil, io, tempfile
docs, sp, w = sys.argv[1], sys.argv[2], sys.argv[3]
d = os.path.join(tempfile.mkdtemp(dir=sp), "site")
shutil.copytree(docs, d)
f = os.path.join(d, "test-mock.html")
s = io.open(f, encoding="utf-8").read()
s = s.replace('<script src="app.js"></script>', '<script src="version.js"></script><script src="app.js"></script><script>' + io.open(os.path.join(sp, "t.js"), encoding="utf-8").read() + '</script>')
io.open(f, "w", encoding="utf-8").write(s)
got = threading.Event()
res = []
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=d, **k)
    def do_POST(s):
        res.append(s.rfile.read(int(s.headers["Content-Length"])).decode())
        s.send_response(200); s.end_headers(); got.set()
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
threading.Thread(target=srv.serve_forever, daemon=True).start()
p = subprocess.Popen([r"C:\Program Files\Google\Chrome\Application\chrome.exe", "--headless=new", "--disable-gpu", "--no-first-run",
    "--user-data-dir=" + tempfile.mkdtemp(dir=sp), "--window-size=" + w, "http://127.0.0.1:%d/test-mock.html" % srv.server_port],
    stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
got.wait(80)
p.terminate()
L = (res[0] if res else "FAIL нет ответа").split("\n")
print("\n".join(l for l in L if not l.startswith("OK")))
print("ok:", sum(l.startswith("OK") for l in L), "fail:", sum(l.startswith("FAIL") for l in L))
