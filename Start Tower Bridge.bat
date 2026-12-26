@echo off
cd /d "%~dp0"
rem Plays a built copy in app\play, which only this file rebuilds, so nothing reloads the page while you play.
rem The old live-editing server reloads on every file change: say so instead of opening it.
curl -s http://localhost:5173/ | findstr /c:"/@vite/client" >nul && (echo The old live-reloading server is still running. Close its window, then start this again. & pause & exit /b)
rem Already running: just open it.
curl -s http://localhost:5173/ | findstr /c:"<title>Tower Bridge</title>" >nul && (start "" http://localhost:5173/ & exit /b)
if not exist node_modules call npm install
echo Keep this window open while you play. Close it to stop.
call npm run play -- --open
pause
