@echo off
cd /d "%~dp0"
set "HOST=127.0.0.1"
set "PORT=8080"
echo Open http://127.0.0.1:8080/forum.html in your browser. Keep this window open while playing.
node server.mjs
if errorlevel 1 pause
