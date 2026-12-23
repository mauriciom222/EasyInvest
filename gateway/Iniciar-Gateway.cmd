@echo off
cd /d "%~dp0"
if not exist node_modules\mysql2\package.json (
  call npm ci || (pause & exit /b 1)
)
call npm start
pause
