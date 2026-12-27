@echo off
setlocal
title DataSteps local lesson
cd /d "%~dp0out" || exit /b 1
echo Leave this window open while you use DataSteps.
echo Close the window when you finish the lesson.
python.exe -I -u -c "import http.server as h,webbrowser as w; s=h.ThreadingHTTPServer(('127.0.0.1',51748),h.SimpleHTTPRequestHandler); url='http://127.0.0.1:51748/'; print(url); w.open(url); s.serve_forever()"
if errorlevel 1 pause

