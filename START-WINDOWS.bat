@echo off
cd /d "%~dp0"
node -e "process.exit(Number(process.versions.node.split('.')[0])>=24 ? 0 : 1)" || goto missing
if not exist node_modules\@napi-rs\canvas\package.json (
 call npm ci --no-audit --no-fund
 if errorlevel 1 goto failed
)
echo Open http://127.0.0.1:3000
call npm start
goto failed
:missing
echo Please install Node.js 24 from https://nodejs.org/
:failed
pause
